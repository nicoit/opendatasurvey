"""
Higher-level queries over a HeapAnalysis result.
All functions return new lists; the HeapAnalysis itself is never mutated.
"""

from typing import List, Optional

from .models import ArrayStats, ClassStats, HeapAnalysis


def top_by_memory(analysis: HeapAnalysis, n: int = 20) -> List[ClassStats]:
    return sorted(analysis.class_stats, key=lambda s: s.total_size_bytes, reverse=True)[:n]


def top_by_count(analysis: HeapAnalysis, n: int = 20) -> List[ClassStats]:
    return sorted(analysis.class_stats, key=lambda s: s.instance_count, reverse=True)[:n]


def top_arrays_by_memory(analysis: HeapAnalysis, n: int = 20) -> List:
    """Combine primitive and object array stats and return the top n by bytes."""
    combined: list = list(analysis.primitive_array_stats) + list(analysis.object_array_stats)
    return sorted(combined, key=lambda s: s.total_size_bytes, reverse=True)[:n]


def string_stats(analysis: HeapAnalysis) -> Optional[ClassStats]:
    for s in analysis.class_stats:
        if s.class_name in ("java.lang.String", "java/lang/String"):
            return s
    return None


def retention_pressure(analysis: HeapAnalysis, threshold_pct: float = 1.0) -> List[ClassStats]:
    """Return classes whose memory share exceeds threshold_pct of total heap."""
    total = analysis.total_instance_bytes + analysis.total_array_bytes
    if total == 0:
        return []
    return [
        s for s in analysis.class_stats
        if (s.total_size_bytes / total) * 100 >= threshold_pct
    ]
