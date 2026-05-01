"""
HPROF binary format parser.

Supports HPROF 1.0.1 and 1.0.2 (both 32-bit and 64-bit identifier sizes).
Streams through the file in a single pass; does not load all objects into
memory — only string/class tables and running aggregates are kept.
"""

import heapq
import struct
import time
from collections import defaultdict
from typing import BinaryIO, Dict, List, Optional, Tuple

from .models import (
    ArrayStats,
    ClassInfo,
    ClassStats,
    HeapAnalysis,
    HeapSummary,
    LargeObject,
)

# ---------------------------------------------------------------------------
# Top-level record tags
# ---------------------------------------------------------------------------
TAG_UTF8 = 0x01
TAG_LOAD_CLASS = 0x02
TAG_UNLOAD_CLASS = 0x03
TAG_STACK_FRAME = 0x04
TAG_STACK_TRACE = 0x05
TAG_ALLOC_SITES = 0x06
TAG_HEAP_SUMMARY = 0x07
TAG_START_THREAD = 0x0A
TAG_END_THREAD = 0x0B
TAG_HEAP_DUMP = 0x0C
TAG_HEAP_DUMP_SEGMENT = 0x1C
TAG_HEAP_DUMP_END = 0x0D
TAG_CPU_SAMPLES = 0x0E
TAG_CONTROL_SETTINGS = 0x0F

# ---------------------------------------------------------------------------
# Heap-dump sub-record tags
# ---------------------------------------------------------------------------
SUB_ROOT_UNKNOWN = 0xFF
SUB_ROOT_JNI_GLOBAL = 0x01
SUB_ROOT_JNI_LOCAL = 0x02
SUB_ROOT_JAVA_FRAME = 0x03
SUB_ROOT_NATIVE_STACK = 0x04
SUB_ROOT_STICKY_CLASS = 0x05
SUB_ROOT_THREAD_BLOCK = 0x06
SUB_ROOT_MONITOR_USED = 0x07
SUB_ROOT_THREAD_OBJ = 0x08
SUB_CLASS_DUMP = 0x20
SUB_INSTANCE_DUMP = 0x21
SUB_OBJECT_ARRAY_DUMP = 0x22
SUB_PRIMITIVE_ARRAY_DUMP = 0x23

# ---------------------------------------------------------------------------
# Primitive type metadata
# ---------------------------------------------------------------------------
PRIMITIVE_TYPE_NAMES: Dict[int, str] = {
    2: "Object",
    4: "boolean",
    5: "char",
    6: "float",
    7: "double",
    8: "byte",
    9: "short",
    10: "int",
    11: "long",
}

# None means "use identifier_size" (object reference)
PRIMITIVE_TYPE_SIZES: Dict[int, Optional[int]] = {
    2: None,
    4: 1,
    5: 2,
    6: 4,
    7: 8,
    8: 1,
    9: 2,
    10: 4,
    11: 8,
}


class HprofParser:
    def __init__(self, filepath: str, top_n: int = 20) -> None:
        self.filepath = filepath
        self.top_n = top_n
        self.id_size = 4

        self._strings: Dict[int, str] = {}
        self._classes: Dict[int, ClassInfo] = {}        # object_id -> ClassInfo
        self._class_by_serial: Dict[int, ClassInfo] = {}

        self._instance_counts: Dict[int, int] = defaultdict(int)
        self._instance_bytes: Dict[int, int] = defaultdict(int)
        self._prim_array_stats: Dict[int, ArrayStats] = {}
        self._obj_array_counts: Dict[int, int] = defaultdict(int)
        self._obj_array_bytes: Dict[int, int] = defaultdict(int)
        self._gc_root_counts: Dict[str, int] = defaultdict(int)

        # min-heap of (size, object_id, class_name) for top-N tracking
        self._top_heap: List[Tuple[int, int, str]] = []

        self._heap_summary: Optional[HeapSummary] = None
        self._header_version = ""
        self._timestamp = 0

    # ------------------------------------------------------------------
    # Primitive read helpers
    # ------------------------------------------------------------------

    def _read_id(self, f: BinaryIO) -> int:
        raw = f.read(self.id_size)
        if len(raw) < self.id_size:
            raise EOFError("Unexpected end of file reading object ID")
        fmt = ">I" if self.id_size == 4 else ">Q"
        return struct.unpack(fmt, raw)[0]

    def _skip_id(self, f: BinaryIO) -> None:
        f.read(self.id_size)

    def _read_u1(self, f: BinaryIO) -> int:
        return struct.unpack("B", f.read(1))[0]

    def _read_u2(self, f: BinaryIO) -> int:
        return struct.unpack(">H", f.read(2))[0]

    def _read_u4(self, f: BinaryIO) -> int:
        return struct.unpack(">I", f.read(4))[0]

    def _read_u8(self, f: BinaryIO) -> int:
        return struct.unpack(">Q", f.read(8))[0]

    def _type_size(self, t: int) -> int:
        sz = PRIMITIVE_TYPE_SIZES.get(t)
        return self.id_size if sz is None else sz

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _class_name(self, class_obj_id: int) -> str:
        info = self._classes.get(class_obj_id)
        if info:
            return info.name.replace("/", ".")
        return f"<unknown@{class_obj_id:#x}>"

    def _track_top(self, object_id: int, class_name: str, size: int) -> None:
        if len(self._top_heap) < self.top_n:
            heapq.heappush(self._top_heap, (size, object_id, class_name))
        elif size > self._top_heap[0][0]:
            heapq.heapreplace(self._top_heap, (size, object_id, class_name))

    # ------------------------------------------------------------------
    # Heap-dump sub-record parsers
    # ------------------------------------------------------------------

    def _parse_heap_body(self, f: BinaryIO, length: int) -> None:
        end = f.tell() + length
        while f.tell() < end:
            sub = self._read_u1(f)

            if sub == SUB_ROOT_UNKNOWN:
                self._skip_id(f)
                self._gc_root_counts["Unknown"] += 1

            elif sub == SUB_ROOT_JNI_GLOBAL:
                self._skip_id(f)   # object_id
                self._skip_id(f)   # jni_global_ref_id
                self._gc_root_counts["JNI Global"] += 1

            elif sub == SUB_ROOT_JNI_LOCAL:
                self._skip_id(f)
                f.read(8)          # thread_serial + frame_number
                self._gc_root_counts["JNI Local"] += 1

            elif sub == SUB_ROOT_JAVA_FRAME:
                self._skip_id(f)
                f.read(8)
                self._gc_root_counts["Java Frame"] += 1

            elif sub == SUB_ROOT_NATIVE_STACK:
                self._skip_id(f)
                f.read(4)
                self._gc_root_counts["Native Stack"] += 1

            elif sub == SUB_ROOT_STICKY_CLASS:
                self._skip_id(f)
                self._gc_root_counts["Sticky Class"] += 1

            elif sub == SUB_ROOT_THREAD_BLOCK:
                self._skip_id(f)
                f.read(4)
                self._gc_root_counts["Thread Block"] += 1

            elif sub == SUB_ROOT_MONITOR_USED:
                self._skip_id(f)
                self._gc_root_counts["Monitor Used"] += 1

            elif sub == SUB_ROOT_THREAD_OBJ:
                self._skip_id(f)
                f.read(8)
                self._gc_root_counts["Thread Object"] += 1

            elif sub == SUB_CLASS_DUMP:
                self._parse_class_dump(f)

            elif sub == SUB_INSTANCE_DUMP:
                self._parse_instance_dump(f)

            elif sub == SUB_OBJECT_ARRAY_DUMP:
                self._parse_object_array_dump(f)

            elif sub == SUB_PRIMITIVE_ARRAY_DUMP:
                self._parse_primitive_array_dump(f)

            else:
                raise ValueError(
                    f"Unknown heap sub-tag 0x{sub:02x} at file offset {f.tell() - 1:#x}"
                )

    def _parse_class_dump(self, f: BinaryIO) -> None:
        class_obj_id = self._read_id(f)
        f.read(4)               # stack_trace_serial
        super_obj_id = self._read_id(f)
        self._skip_id(f)        # class_loader_obj_id
        self._skip_id(f)        # signers_obj_id
        self._skip_id(f)        # protection_domain_obj_id
        self._skip_id(f)        # reserved1
        self._skip_id(f)        # reserved2
        instance_size = self._read_u4(f)

        # constant pool
        cp_count = self._read_u2(f)
        for _ in range(cp_count):
            f.read(2)           # cp_index (u2)
            t = self._read_u1(f)
            f.read(self._type_size(t))

        # static fields
        for _ in range(self._read_u2(f)):
            self._skip_id(f)    # name_id
            t = self._read_u1(f)
            f.read(self._type_size(t))

        # instance field descriptors (name + type only, no values)
        for _ in range(self._read_u2(f)):
            self._skip_id(f)
            f.read(1)

        if class_obj_id in self._classes:
            self._classes[class_obj_id].instance_size = instance_size
            self._classes[class_obj_id].super_object_id = super_obj_id

    def _parse_instance_dump(self, f: BinaryIO) -> None:
        object_id = self._read_id(f)
        f.read(4)               # stack_trace_serial
        class_obj_id = self._read_id(f)
        num_bytes = self._read_u4(f)
        f.read(num_bytes)

        # Object header overhead: object_id + class_id + serial + length field
        overhead = self.id_size * 2 + 8
        total = num_bytes + overhead
        self._instance_counts[class_obj_id] += 1
        self._instance_bytes[class_obj_id] += total
        self._track_top(object_id, self._class_name(class_obj_id), total)

    def _parse_object_array_dump(self, f: BinaryIO) -> None:
        object_id = self._read_id(f)
        f.read(4)               # stack_trace_serial
        num_elements = self._read_u4(f)
        elem_class_id = self._read_id(f)
        f.read(num_elements * self.id_size)

        overhead = self.id_size * 2 + 8
        total = num_elements * self.id_size + overhead
        self._obj_array_counts[elem_class_id] += 1
        self._obj_array_bytes[elem_class_id] += total
        self._track_top(object_id, f"[L{self._class_name(elem_class_id)};", total)

    def _parse_primitive_array_dump(self, f: BinaryIO) -> None:
        object_id = self._read_id(f)
        f.read(4)               # stack_trace_serial
        num_elements = self._read_u4(f)
        elem_type = self._read_u1(f)
        elem_size = self._type_size(elem_type)
        f.read(num_elements * elem_size)

        overhead = self.id_size + 4 + 4 + 1
        total = num_elements * elem_size + overhead
        type_name = PRIMITIVE_TYPE_NAMES.get(elem_type, f"type{elem_type}")

        if elem_type not in self._prim_array_stats:
            self._prim_array_stats[elem_type] = ArrayStats(element_type=type_name)
        s = self._prim_array_stats[elem_type]
        s.array_count += 1
        s.total_elements += num_elements
        s.total_size_bytes += total
        self._track_top(object_id, f"{type_name}[]", total)

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def parse(self) -> HeapAnalysis:
        t0 = time.time()

        with open(self.filepath, "rb") as f:
            # --- Header ---
            hdr = b""
            while True:
                b = f.read(1)
                if not b or b == b"\x00":
                    break
                hdr += b
            self._header_version = hdr.decode("ascii", errors="replace")
            self.id_size = self._read_u4(f)
            self._timestamp = self._read_u8(f)

            if self.id_size not in (4, 8):
                raise ValueError(f"Unsupported identifier size: {self.id_size}")

            # --- Records ---
            while True:
                tag_raw = f.read(1)
                if not tag_raw:
                    break
                tag = struct.unpack("B", tag_raw)[0]
                f.read(4)                       # time_offset (ms since start)
                length = self._read_u4(f)

                if tag == TAG_UTF8:
                    sid = self._read_id(f)
                    self._strings[sid] = f.read(length - self.id_size).decode(
                        "utf-8", errors="replace"
                    )

                elif tag == TAG_LOAD_CLASS:
                    serial = self._read_u4(f)
                    obj_id = self._read_id(f)
                    f.read(4)                   # stack_trace_serial
                    name_id = self._read_id(f)
                    name = self._strings.get(name_id, f"<id:{name_id:#x}>")
                    info = ClassInfo(serial=serial, object_id=obj_id, name=name)
                    self._classes[obj_id] = info
                    self._class_by_serial[serial] = info

                elif tag == TAG_HEAP_SUMMARY:
                    self._heap_summary = HeapSummary(
                        total_live_bytes=self._read_u4(f),
                        total_live_instances=self._read_u4(f),
                        total_bytes_allocated=self._read_u8(f),
                        total_instances_allocated=self._read_u8(f),
                    )

                elif tag in (TAG_HEAP_DUMP, TAG_HEAP_DUMP_SEGMENT):
                    self._parse_heap_body(f, length)

                elif tag == TAG_HEAP_DUMP_END:
                    pass    # no body

                else:
                    f.read(length)  # skip unknown / unneeded records

        return self._build_analysis(time.time() - t0)

    def _build_analysis(self, duration: float) -> HeapAnalysis:
        class_stats = [
            ClassStats(
                class_name=self._class_name(cid),
                instance_count=count,
                total_size_bytes=self._instance_bytes[cid],
            )
            for cid, count in self._instance_counts.items()
        ]

        obj_array_stats = [
            ClassStats(
                class_name=f"[L{self._class_name(cid)};",
                instance_count=count,
                total_size_bytes=self._obj_array_bytes[cid],
            )
            for cid, count in self._obj_array_counts.items()
        ]

        top_objects = [
            LargeObject(object_id=oid, class_name=cname, size_bytes=size)
            for size, oid, cname in sorted(self._top_heap, reverse=True)
        ]

        total_instance_bytes = sum(self._instance_bytes.values())
        total_array_bytes = sum(
            s.total_size_bytes for s in self._prim_array_stats.values()
        ) + sum(self._obj_array_bytes.values())

        return HeapAnalysis(
            header_version=self._header_version,
            identifier_size=self.id_size,
            timestamp_ms=self._timestamp,
            parse_duration_s=round(duration, 3),
            heap_summary=self._heap_summary,
            total_instances=sum(self._instance_counts.values()),
            total_instance_bytes=total_instance_bytes,
            total_arrays=(
                sum(s.array_count for s in self._prim_array_stats.values())
                + sum(self._obj_array_counts.values())
            ),
            total_array_bytes=total_array_bytes,
            total_classes=len(self._classes),
            class_stats=class_stats,
            primitive_array_stats=list(self._prim_array_stats.values()),
            object_array_stats=obj_array_stats,
            gc_root_counts=dict(self._gc_root_counts),
            top_objects_by_size=top_objects,
        )
