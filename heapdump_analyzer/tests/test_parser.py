import io
import json
import os
import sys
import tempfile

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from heapdump.parser import HprofParser
from heapdump.reporter import write_json, write_csv, write_text
from tests.hprof_builder import build_minimal_hprof


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture()
def hprof_file(tmp_path):
    """Write a minimal HPROF to disk and return the path."""
    p = tmp_path / "test.hprof"
    p.write_bytes(build_minimal_hprof())
    return str(p)


@pytest.fixture()
def analysis(hprof_file):
    return HprofParser(hprof_file).parse()


# ---------------------------------------------------------------------------
# Parser smoke tests
# ---------------------------------------------------------------------------

class TestParserBasics:
    def test_header_version(self, analysis):
        assert "1.0.2" in analysis.header_version

    def test_identifier_size(self, analysis):
        assert analysis.identifier_size == 4

    def test_timestamp(self, analysis):
        assert analysis.timestamp_ms == 1_700_000_000_000

    def test_total_classes(self, analysis):
        # java/lang/Object + java/lang/String
        assert analysis.total_classes == 2

    def test_total_instances(self, analysis):
        # Two String instances
        assert analysis.total_instances == 2

    def test_instance_class_name(self, analysis):
        names = {s.class_name for s in analysis.class_stats}
        assert "java.lang.String" in names

    def test_parse_duration_positive(self, analysis):
        assert analysis.parse_duration_s >= 0


class TestHeapSummary:
    def test_heap_summary_present(self, analysis):
        assert analysis.heap_summary is not None

    def test_live_instances(self, analysis):
        assert analysis.heap_summary.total_live_instances == 42

    def test_live_bytes(self, analysis):
        assert analysis.heap_summary.total_live_bytes == 2048

    def test_alloc_bytes(self, analysis):
        assert analysis.heap_summary.total_bytes_allocated == 65536

    def test_no_heap_summary(self, tmp_path):
        p = tmp_path / "no_summary.hprof"
        p.write_bytes(build_minimal_hprof(include_heap_summary=False))
        result = HprofParser(str(p)).parse()
        assert result.heap_summary is None


class TestInstanceStats:
    def test_string_instance_count(self, analysis):
        stat = next((s for s in analysis.class_stats if s.class_name == "java.lang.String"), None)
        assert stat is not None
        assert stat.instance_count == 2

    def test_total_instance_bytes_positive(self, analysis):
        assert analysis.total_instance_bytes > 0

    def test_avg_size_computed(self, analysis):
        stat = next((s for s in analysis.class_stats if s.class_name == "java.lang.String"), None)
        assert stat.avg_size_bytes > 0


class TestArrayStats:
    def test_primitive_array_present(self, analysis):
        assert len(analysis.primitive_array_stats) == 1
        s = analysis.primitive_array_stats[0]
        assert s.element_type == "byte"
        assert s.array_count == 1
        assert s.total_elements == 10

    def test_object_array_present(self, analysis):
        assert len(analysis.object_array_stats) == 1
        s = analysis.object_array_stats[0]
        assert s.instance_count == 1

    def test_total_arrays(self, analysis):
        assert analysis.total_arrays == 2   # 1 prim + 1 obj


class TestGcRoots:
    def test_sticky_class_roots(self, analysis):
        assert analysis.gc_root_counts.get("Sticky Class", 0) == 2

    def test_jni_global_roots(self, analysis):
        assert analysis.gc_root_counts.get("JNI Global", 0) == 1


class TestTopObjects:
    def test_top_objects_non_empty(self, analysis):
        assert len(analysis.top_objects_by_size) > 0

    def test_top_objects_sorted_descending(self, analysis):
        sizes = [o.size_bytes for o in analysis.top_objects_by_size]
        assert sizes == sorted(sizes, reverse=True)


# ---------------------------------------------------------------------------
# Reporter tests
# ---------------------------------------------------------------------------

class TestJsonReporter:
    def test_output_is_valid_json(self, analysis):
        buf = io.StringIO()
        write_json(analysis, buf)
        data = json.loads(buf.getvalue())
        assert "meta" in data
        assert "totals" in data

    def test_meta_fields(self, analysis):
        buf = io.StringIO()
        write_json(analysis, buf)
        data = json.loads(buf.getvalue())
        assert data["meta"]["identifier_size_bytes"] == 4
        assert data["meta"]["jvm_bits"] == 32

    def test_heap_summary_present(self, analysis):
        buf = io.StringIO()
        write_json(analysis, buf)
        data = json.loads(buf.getvalue())
        assert data["heap_summary"]["total_live_instances"] == 42

    def test_top_classes_by_memory(self, analysis):
        buf = io.StringIO()
        write_json(analysis, buf)
        data = json.loads(buf.getvalue())
        classes = [c["class"] for c in data["top_classes_by_memory"]]
        assert "java.lang.String" in classes

    def test_gc_roots_in_output(self, analysis):
        buf = io.StringIO()
        write_json(analysis, buf)
        data = json.loads(buf.getvalue())
        assert data["gc_root_counts"]["Sticky Class"] == 2


class TestCsvReporter:
    def test_output_non_empty(self, analysis):
        buf = io.StringIO()
        write_csv(analysis, buf)
        assert len(buf.getvalue()) > 0

    def test_contains_class_name(self, analysis):
        buf = io.StringIO()
        write_csv(analysis, buf)
        assert "java.lang.String" in buf.getvalue()

    def test_header_row_present(self, analysis):
        buf = io.StringIO()
        write_csv(analysis, buf)
        assert "section" in buf.getvalue()


class TestTextReporter:
    def test_output_non_empty(self, analysis):
        buf = io.StringIO()
        write_text(analysis, buf)
        assert len(buf.getvalue()) > 0

    def test_contains_class_name(self, analysis):
        buf = io.StringIO()
        write_text(analysis, buf)
        assert "java.lang.String" in buf.getvalue()

    def test_contains_heap_summary(self, analysis):
        buf = io.StringIO()
        write_text(analysis, buf)
        assert "Heap Summary" in buf.getvalue()

    def test_contains_gc_roots(self, analysis):
        buf = io.StringIO()
        write_text(analysis, buf)
        assert "GC Root" in buf.getvalue()


# ---------------------------------------------------------------------------
# Error handling
# ---------------------------------------------------------------------------

class TestErrors:
    def test_missing_file(self, tmp_path):
        with pytest.raises(FileNotFoundError):
            HprofParser(str(tmp_path / "nonexistent.hprof")).parse()

    def test_invalid_id_size(self, tmp_path):
        import struct
        p = tmp_path / "bad.hprof"
        p.write_bytes(b"JAVA PROFILE 1.0.2\x00" + struct.pack(">I", 3) + struct.pack(">Q", 0))
        with pytest.raises(ValueError, match="identifier size"):
            HprofParser(str(p)).parse()
