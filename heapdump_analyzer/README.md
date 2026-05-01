# Java Heap Dump Analyzer

A Python script that parses Java HPROF heap dumps and outputs useful metrics and performance data in a machine-consumable format.

## Features

- Parses HPROF 1.0.1 and 1.0.2 binary files (both 32-bit and 64-bit JVMs)
- Streams through the file in a single pass — works on multi-GB dumps without loading everything into memory
- Outputs in **JSON**, **CSV**, or **human-readable text**
- Reports:
  - Top classes by memory usage and by instance count
  - Primitive and object array statistics
  - GC root breakdown by type
  - Top N largest individual objects
  - Heap summary (live vs. allocated bytes/instances)

## Requirements

- Python 3.9+
- No third-party runtime dependencies (stdlib only)
- `pytest` for running tests

## Installation

```bash
pip install -r requirements.txt
```

## Usage

```bash
python analyze.py <path/to/heap.hprof> [options]
```

### Options

| Flag | Default | Description |
|------|---------|-------------|
| `--format`, `-f` | `json` | Output format: `json`, `csv`, or `text` |
| `--top`, `-n` | `20` | Number of top entries per category |
| `--output`, `-o` | stdout | Write output to a file |

### Examples

```bash
# JSON to stdout (default)
python analyze.py heap.hprof

# Human-readable report, top 30 classes
python analyze.py heap.hprof --format text --top 30

# CSV report written to a file
python analyze.py heap.hprof --format csv --output report.csv

# JSON to file
python analyze.py heap.hprof --format json --output report.json
```

## Output

### JSON

```json
{
  "meta": {
    "hprof_version": "JAVA PROFILE 1.0.2",
    "identifier_size_bytes": 8,
    "jvm_bits": 64,
    "timestamp_utc": "2024-01-15T10:30:00Z",
    "parse_duration_s": 4.271
  },
  "totals": {
    "classes": 4821,
    "instances": 2134567,
    "instance_bytes": 512000000,
    "arrays": 198432,
    "array_bytes": 128000000,
    "total_heap_bytes": 640000000
  },
  "top_classes_by_memory": [ ... ],
  "top_classes_by_count":  [ ... ],
  "primitive_array_stats":  [ ... ],
  "top_object_arrays":      [ ... ],
  "gc_root_counts":         { ... },
  "top_objects_by_size":    [ ... ]
}
```

### Text (excerpt)

```
Java Heap Dump Analyzer
======================================================================
  HPROF Version   : JAVA PROFILE 1.0.2
  Identifier Size : 8 bytes  (64-bit JVM)
  Captured At     : 2024-01-15T10:30:00Z
  Parse Duration  : 4.271s

======================================================================
  Top 20 Classes by Memory Usage
======================================================================
  Class                                                          Instances        Total         Avg   Heap%
  --------------------------------------------------------------  ----------  ----------  ----------  ------
  byte[]                                                           1,234,567    312.5 MB      259 B    48.8%
  java.lang.String                                                   987,654     75.4 MB       80 B    11.8%
  ...
```

## How it works

The HPROF binary format is parsed in a single forward pass:

1. **Header** — version string, identifier size, timestamp
2. **UTF-8 string table** — maps IDs to class name strings
3. **Class load records** — maps class serial numbers to object IDs and names
4. **Heap dump records** — iterates over instance dumps, object/primitive arrays, and GC roots, accumulating statistics without storing individual objects (except for the top-N tracker which uses a min-heap)

## Running tests

```bash
cd heapdump_analyzer
pytest -v
```

Tests use a synthetic HPROF builder (`tests/hprof_builder.py`) that generates structurally valid in-memory HPROF files, so no real heap dump is required.

## Generating a real heap dump

```bash
# From a running JVM (replace <pid> with the process ID)
jmap -dump:format=b,file=heap.hprof <pid>

# Or via JVM flags at startup
java -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp/heap.hprof ...
```
