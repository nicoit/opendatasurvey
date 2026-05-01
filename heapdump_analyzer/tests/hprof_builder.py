"""
Minimal in-memory HPROF file builder for use in tests.
Produces syntactically valid HPROF 1.0.2 files with 4-byte identifiers.
"""

import struct
import io
from typing import List, Tuple


ID_SIZE = 4
HEADER = b"JAVA PROFILE 1.0.2\x00"


def _u1(v: int) -> bytes:
    return struct.pack("B", v)

def _u2(v: int) -> bytes:
    return struct.pack(">H", v)

def _u4(v: int) -> bytes:
    return struct.pack(">I", v)

def _u8(v: int) -> bytes:
    return struct.pack(">Q", v)

def _id(v: int) -> bytes:
    return _u4(v)


def _record(tag: int, body: bytes) -> bytes:
    return _u1(tag) + _u4(0) + _u4(len(body)) + body


def utf8_record(str_id: int, text: str) -> bytes:
    encoded = text.encode("utf-8")
    return _record(0x01, _id(str_id) + encoded)


def load_class_record(serial: int, obj_id: int, name_id: int) -> bytes:
    body = _u4(serial) + _id(obj_id) + _u4(0) + _id(name_id)
    return _record(0x02, body)


def heap_summary_record(live_bytes: int, live_instances: int,
                        alloc_bytes: int, alloc_instances: int) -> bytes:
    body = _u4(live_bytes) + _u4(live_instances) + _u8(alloc_bytes) + _u8(alloc_instances)
    return _record(0x07, body)


def _class_dump_sub(class_obj_id: int, super_id: int, instance_size: int) -> bytes:
    """Minimal class dump sub-record (no fields, no constant pool)."""
    return (
        _u1(0x20)          # SUB_CLASS_DUMP
        + _id(class_obj_id)
        + _u4(0)           # stack_trace_serial
        + _id(super_id)    # super_object_id
        + _id(0)           # class_loader
        + _id(0)           # signers
        + _id(0)           # protection_domain
        + _id(0)           # reserved1
        + _id(0)           # reserved2
        + _u4(instance_size)
        + _u2(0)           # constant pool count
        + _u2(0)           # static field count
        + _u2(0)           # instance field count
    )


def _instance_sub(obj_id: int, class_obj_id: int, field_bytes: bytes) -> bytes:
    return (
        _u1(0x21)
        + _id(obj_id)
        + _u4(0)            # stack_trace_serial
        + _id(class_obj_id)
        + _u4(len(field_bytes))
        + field_bytes
    )


def _primitive_array_sub(obj_id: int, num_elements: int, elem_type: int, data: bytes) -> bytes:
    return (
        _u1(0x23)
        + _id(obj_id)
        + _u4(0)            # stack_trace_serial
        + _u4(num_elements)
        + _u1(elem_type)
        + data
    )


def _object_array_sub(obj_id: int, elem_class_id: int, elements: List[int]) -> bytes:
    refs = b"".join(_id(e) for e in elements)
    return (
        _u1(0x22)
        + _id(obj_id)
        + _u4(0)
        + _u4(len(elements))
        + _id(elem_class_id)
        + refs
    )


def _gc_root_sticky_class(obj_id: int) -> bytes:
    return _u1(0x05) + _id(obj_id)


def _gc_root_jni_global(obj_id: int, ref_id: int) -> bytes:
    return _u1(0x01) + _id(obj_id) + _id(ref_id)


def heap_dump_record(sub_records: List[bytes]) -> bytes:
    body = b"".join(sub_records)
    return _record(0x0C, body)


# ---------------------------------------------------------------------------
# Convenience: build a complete minimal HPROF file as bytes
# ---------------------------------------------------------------------------

def build_minimal_hprof(
    timestamp_ms: int = 1_700_000_000_000,
    include_heap_summary: bool = True,
) -> bytes:
    """
    Returns bytes of a minimal but structurally valid HPROF file containing:
      - Two classes (java/lang/Object, java/lang/String)
      - Two String instances (24 bytes of field data each)
      - One byte[] primitive array (10 elements)
      - One String[] object array (2 elements)
      - GC roots for both classes
    """
    buf = io.BytesIO()

    # File header
    buf.write(HEADER)
    buf.write(_u4(ID_SIZE))
    buf.write(_u8(timestamp_ms))

    # String table
    buf.write(utf8_record(1, "java/lang/Object"))
    buf.write(utf8_record(2, "java/lang/String"))

    # Class load records  (object_ids 100, 101)
    buf.write(load_class_record(serial=1, obj_id=100, name_id=1))
    buf.write(load_class_record(serial=2, obj_id=101, name_id=2))

    if include_heap_summary:
        buf.write(heap_summary_record(
            live_bytes=2048,
            live_instances=42,
            alloc_bytes=65536,
            alloc_instances=1000,
        ))

    # Heap dump
    subs: List[bytes] = []

    # GC roots
    subs.append(_gc_root_sticky_class(100))
    subs.append(_gc_root_sticky_class(101))
    subs.append(_gc_root_jni_global(200, 999))

    # Class dumps
    subs.append(_class_dump_sub(class_obj_id=100, super_id=0, instance_size=0))
    subs.append(_class_dump_sub(class_obj_id=101, super_id=100, instance_size=24))

    # Two String instances (obj_id 200, 201) — 24 bytes field data each
    subs.append(_instance_sub(200, 101, b"\x00" * 24))
    subs.append(_instance_sub(201, 101, b"\x00" * 24))

    # byte[] primitive array: 10 bytes  (elem_type=8)
    subs.append(_primitive_array_sub(300, num_elements=10, elem_type=8, data=b"\xAB" * 10))

    # String[] object array: 2 refs
    subs.append(_object_array_sub(400, elem_class_id=101, elements=[200, 201]))

    buf.write(heap_dump_record(subs))

    return buf.getvalue()
