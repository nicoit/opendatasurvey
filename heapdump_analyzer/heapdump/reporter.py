"""
Output formatters: JSON, CSV, and human-readable text.
"""

import csv
import json
import sys
from datetime import datetime, timezone
from typing import IO

from .analyzer import top_arrays_by_memory, top_by_count, top_by_memory
from .models import ArrayStats, ClassStats, HeapAnalysis


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _human(n: int) -> str:
    """Convert byte count to a human-readable string."""
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if abs(n) < 1024:
            return f"{n:.1f} {unit}"
        n /= 1024
    return f"{n:.1f} PB"


def _utc_iso(ms: int) -> str:
    dt = datetime.fromtimestamp(ms / 1000, tz=timezone.utc)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


# ---------------------------------------------------------------------------
# JSON
# ---------------------------------------------------------------------------

def _to_dict(analysis: HeapAnalysis, top_n: int) -> dict:
    total_heap = analysis.total_instance_bytes + analysis.total_array_bytes

    return {
        "meta": {
            "hprof_version": analysis.header_version,
            "identifier_size_bytes": analysis.identifier_size,
            "jvm_bits": 64 if analysis.identifier_size == 8 else 32,
            "timestamp_ms": analysis.timestamp_ms,
            "timestamp_utc": _utc_iso(analysis.timestamp_ms) if analysis.timestamp_ms else None,
            "parse_duration_s": analysis.parse_duration_s,
        },
        "heap_summary": (
            {
                "total_live_bytes": analysis.heap_summary.total_live_bytes,
                "total_live_bytes_human": _human(analysis.heap_summary.total_live_bytes),
                "total_live_instances": analysis.heap_summary.total_live_instances,
                "total_bytes_allocated": analysis.heap_summary.total_bytes_allocated,
                "total_instances_allocated": analysis.heap_summary.total_instances_allocated,
            }
            if analysis.heap_summary
            else None
        ),
        "totals": {
            "classes": analysis.total_classes,
            "instances": analysis.total_instances,
            "instance_bytes": analysis.total_instance_bytes,
            "instance_bytes_human": _human(analysis.total_instance_bytes),
            "arrays": analysis.total_arrays,
            "array_bytes": analysis.total_array_bytes,
            "array_bytes_human": _human(analysis.total_array_bytes),
            "total_heap_bytes": total_heap,
            "total_heap_human": _human(total_heap),
        },
        "top_classes_by_memory": [
            {
                "class": s.class_name,
                "instances": s.instance_count,
                "total_bytes": s.total_size_bytes,
                "total_human": _human(s.total_size_bytes),
                "avg_bytes": round(s.avg_size_bytes, 1),
                "heap_pct": round(s.total_size_bytes / total_heap * 100, 2) if total_heap else 0,
            }
            for s in top_by_memory(analysis, top_n)
        ],
        "top_classes_by_count": [
            {
                "class": s.class_name,
                "instances": s.instance_count,
                "total_bytes": s.total_size_bytes,
                "total_human": _human(s.total_size_bytes),
                "avg_bytes": round(s.avg_size_bytes, 1),
            }
            for s in top_by_count(analysis, top_n)
        ],
        "primitive_array_stats": [
            {
                "element_type": s.element_type,
                "array_count": s.array_count,
                "total_elements": s.total_elements,
                "total_bytes": s.total_size_bytes,
                "total_human": _human(s.total_size_bytes),
            }
            for s in sorted(
                analysis.primitive_array_stats,
                key=lambda x: x.total_size_bytes,
                reverse=True,
            )
        ],
        "top_object_arrays": [
            {
                "element_class": s.class_name,
                "array_count": s.instance_count,
                "total_bytes": s.total_size_bytes,
                "total_human": _human(s.total_size_bytes),
            }
            for s in sorted(
                analysis.object_array_stats,
                key=lambda x: x.total_size_bytes,
                reverse=True,
            )[:top_n]
        ],
        "gc_root_counts": dict(
            sorted(analysis.gc_root_counts.items(), key=lambda x: -x[1])
        ),
        "top_objects_by_size": [
            {
                "object_id": hex(o.object_id),
                "class": o.class_name,
                "size_bytes": o.size_bytes,
                "size_human": _human(o.size_bytes),
            }
            for o in analysis.top_objects_by_size[:top_n]
        ],
    }


def write_json(analysis: HeapAnalysis, out: IO[str], top_n: int = 20) -> None:
    json.dump(_to_dict(analysis, top_n), out, indent=2)
    out.write("\n")


# ---------------------------------------------------------------------------
# CSV
# ---------------------------------------------------------------------------

def write_csv(analysis: HeapAnalysis, out: IO[str], top_n: int = 20) -> None:
    w = csv.writer(out)

    # --- totals ---
    total_heap = analysis.total_instance_bytes + analysis.total_array_bytes
    w.writerow(["section", "key", "value"])
    w.writerow(["meta", "hprof_version", analysis.header_version])
    w.writerow(["meta", "identifier_size_bytes", analysis.identifier_size])
    w.writerow(["meta", "parse_duration_s", analysis.parse_duration_s])
    w.writerow(["totals", "classes", analysis.total_classes])
    w.writerow(["totals", "instances", analysis.total_instances])
    w.writerow(["totals", "instance_bytes", analysis.total_instance_bytes])
    w.writerow(["totals", "arrays", analysis.total_arrays])
    w.writerow(["totals", "array_bytes", analysis.total_array_bytes])
    w.writerow(["totals", "total_heap_bytes", total_heap])
    w.writerow([])

    # --- top classes by memory ---
    w.writerow(["top_classes_by_memory", "class", "instances", "total_bytes", "avg_bytes", "heap_pct"])
    for s in top_by_memory(analysis, top_n):
        pct = round(s.total_size_bytes / total_heap * 100, 2) if total_heap else 0
        w.writerow(
            ["top_classes_by_memory", s.class_name, s.instance_count,
             s.total_size_bytes, f"{s.avg_size_bytes:.1f}", pct]
        )
    w.writerow([])

    # --- top classes by count ---
    w.writerow(["top_classes_by_count", "class", "instances", "total_bytes", "avg_bytes"])
    for s in top_by_count(analysis, top_n):
        w.writerow(
            ["top_classes_by_count", s.class_name, s.instance_count,
             s.total_size_bytes, f"{s.avg_size_bytes:.1f}"]
        )
    w.writerow([])

    # --- primitive arrays ---
    w.writerow(["primitive_arrays", "element_type", "array_count", "total_elements", "total_bytes"])
    for s in sorted(analysis.primitive_array_stats, key=lambda x: x.total_size_bytes, reverse=True):
        w.writerow(
            ["primitive_arrays", s.element_type, s.array_count, s.total_elements, s.total_size_bytes]
        )
    w.writerow([])

    # --- gc roots ---
    w.writerow(["gc_roots", "root_type", "count"])
    for root_type, count in sorted(analysis.gc_root_counts.items(), key=lambda x: -x[1]):
        w.writerow(["gc_roots", root_type, count])
    w.writerow([])

    # --- top objects ---
    w.writerow(["top_objects", "object_id", "class", "size_bytes"])
    for o in analysis.top_objects_by_size[:top_n]:
        w.writerow(["top_objects", hex(o.object_id), o.class_name, o.size_bytes])


# ---------------------------------------------------------------------------
# Human-readable text
# ---------------------------------------------------------------------------

def write_text(analysis: HeapAnalysis, out: IO[str], top_n: int = 20) -> None:
    def line(s: str = "") -> None:
        out.write(s + "\n")

    def section(title: str) -> None:
        line()
        line(f"{'=' * 70}")
        line(f"  {title}")
        line(f"{'=' * 70}")

    def table_row(cols, widths, sep="  ") -> str:
        return sep.join(str(c).ljust(w) if i < len(widths) - 1 else str(c).rjust(w)
                        for i, (c, w) in enumerate(zip(cols, widths)))

    total_heap = analysis.total_instance_bytes + analysis.total_array_bytes

    # --- Header ---
    line("Java Heap Dump Analyzer")
    line("=" * 70)
    line(f"  HPROF Version   : {analysis.header_version}")
    line(f"  Identifier Size : {analysis.identifier_size} bytes  "
         f"({'64' if analysis.identifier_size == 8 else '32'}-bit JVM)")
    if analysis.timestamp_ms:
        line(f"  Captured At     : {_utc_iso(analysis.timestamp_ms)}")
    line(f"  Parse Duration  : {analysis.parse_duration_s:.3f}s")

    # --- Heap Summary record ---
    if analysis.heap_summary:
        section("Heap Summary  (from HPROF record)")
        s = analysis.heap_summary
        line(f"  Live Bytes          : {_human(s.total_live_bytes):>12}  ({s.total_live_bytes:,})")
        line(f"  Live Instances      : {s.total_live_instances:>12,}")
        line(f"  Allocated Bytes     : {_human(s.total_bytes_allocated):>12}  ({s.total_bytes_allocated:,})")
        line(f"  Allocated Instances : {s.total_instances_allocated:>12,}")

    # --- Totals ---
    section("Totals  (computed from heap dump records)")
    line(f"  Loaded Classes   : {analysis.total_classes:>12,}")
    line(f"  Object Instances : {analysis.total_instances:>12,}  ({_human(analysis.total_instance_bytes)})")
    line(f"  Arrays           : {analysis.total_arrays:>12,}  ({_human(analysis.total_array_bytes)})")
    line(f"  Total Heap       : {_human(total_heap):>12}  ({total_heap:,} bytes)")

    # --- Top classes by memory ---
    section(f"Top {top_n} Classes by Memory Usage")
    W = [62, 10, 12, 10, 8]
    line("  " + table_row(["Class", "Instances", "Total", "Avg", "Heap%"], W))
    line("  " + table_row(["-" * w for w in W], W))
    for s in top_by_memory(analysis, top_n):
        pct = f"{s.total_size_bytes / total_heap * 100:.1f}%" if total_heap else "n/a"
        line("  " + table_row(
            [s.class_name, f"{s.instance_count:,}", _human(s.total_size_bytes),
             _human(int(s.avg_size_bytes)), pct],
            W,
        ))

    # --- Top classes by count ---
    section(f"Top {top_n} Classes by Instance Count")
    line("  " + table_row(["Class", "Instances", "Total", "Avg", "Heap%"], W))
    line("  " + table_row(["-" * w for w in W], W))
    for s in top_by_count(analysis, top_n):
        pct = f"{s.total_size_bytes / total_heap * 100:.1f}%" if total_heap else "n/a"
        line("  " + table_row(
            [s.class_name, f"{s.instance_count:,}", _human(s.total_size_bytes),
             _human(int(s.avg_size_bytes)), pct],
            W,
        ))

    # --- Primitive arrays ---
    if analysis.primitive_array_stats:
        section("Primitive Array Statistics")
        AW = [12, 12, 18, 12]
        line("  " + table_row(["Type", "Arrays", "Elements", "Total"], AW))
        line("  " + table_row(["-" * w for w in AW], AW))
        for s in sorted(analysis.primitive_array_stats, key=lambda x: x.total_size_bytes, reverse=True):
            line("  " + table_row(
                [s.element_type + "[]", f"{s.array_count:,}",
                 f"{s.total_elements:,}", _human(s.total_size_bytes)],
                AW,
            ))

    # --- GC roots ---
    if analysis.gc_root_counts:
        section("GC Root Counts")
        for root_type, count in sorted(analysis.gc_root_counts.items(), key=lambda x: -x[1]):
            line(f"  {root_type:<28} : {count:>8,}")

    # --- Top objects ---
    if analysis.top_objects_by_size:
        section(f"Top {top_n} Largest Individual Objects")
        OW = [20, 50, 12]
        line("  " + table_row(["Object ID", "Class", "Size"], OW))
        line("  " + table_row(["-" * w for w in OW], OW))
        for o in analysis.top_objects_by_size[:top_n]:
            line("  " + table_row(
                [hex(o.object_id), o.class_name, _human(o.size_bytes)],
                OW,
            ))

    line()
