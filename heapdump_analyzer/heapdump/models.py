from dataclasses import dataclass, field
from typing import Dict, List, Optional


@dataclass
class HeapSummary:
    total_live_bytes: int = 0
    total_live_instances: int = 0
    total_bytes_allocated: int = 0
    total_instances_allocated: int = 0


@dataclass
class ClassInfo:
    serial: int
    object_id: int
    name: str
    super_object_id: int = 0
    instance_size: int = 0


@dataclass
class ClassStats:
    class_name: str
    instance_count: int = 0
    total_size_bytes: int = 0

    @property
    def avg_size_bytes(self) -> float:
        if self.instance_count == 0:
            return 0.0
        return self.total_size_bytes / self.instance_count


@dataclass
class ArrayStats:
    element_type: str
    array_count: int = 0
    total_elements: int = 0
    total_size_bytes: int = 0


@dataclass
class LargeObject:
    object_id: int
    class_name: str
    size_bytes: int


@dataclass
class HeapAnalysis:
    header_version: str = ""
    identifier_size: int = 0
    timestamp_ms: int = 0
    parse_duration_s: float = 0.0

    heap_summary: Optional[HeapSummary] = None

    total_instances: int = 0
    total_instance_bytes: int = 0
    total_arrays: int = 0
    total_array_bytes: int = 0
    total_classes: int = 0

    class_stats: List[ClassStats] = field(default_factory=list)
    primitive_array_stats: List[ArrayStats] = field(default_factory=list)
    object_array_stats: List[ClassStats] = field(default_factory=list)
    gc_root_counts: Dict[str, int] = field(default_factory=dict)
    top_objects_by_size: List[LargeObject] = field(default_factory=list)
