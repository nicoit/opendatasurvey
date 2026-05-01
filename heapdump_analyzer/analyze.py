#!/usr/bin/env python3
"""
analyze.py — Java heap dump (HPROF) analyzer

Usage:
    python analyze.py heap.hprof [--format json|csv|text] [--top N] [--output FILE]
"""

import argparse
import sys

from heapdump.parser import HprofParser
from heapdump.reporter import write_csv, write_json, write_text


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="analyze.py",
        description="Analyze a Java HPROF heap dump and output performance metrics.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python analyze.py heap.hprof
  python analyze.py heap.hprof --format text --top 30
  python analyze.py heap.hprof --format csv --output report.csv
  python analyze.py heap.hprof --format json --output report.json
        """,
    )
    p.add_argument("heapdump", help="Path to the .hprof file")
    p.add_argument(
        "--format", "-f",
        choices=["json", "csv", "text"],
        default="json",
        help="Output format (default: json)",
    )
    p.add_argument(
        "--top", "-n",
        type=int,
        default=20,
        metavar="N",
        help="Number of top entries per category (default: 20)",
    )
    p.add_argument(
        "--output", "-o",
        metavar="FILE",
        help="Write output to FILE instead of stdout",
    )
    return p


def main() -> None:
    args = build_parser().parse_args()

    try:
        print(f"Parsing {args.heapdump} ...", file=sys.stderr)
        analysis = HprofParser(args.heapdump, top_n=args.top).parse()
        print(
            f"Done in {analysis.parse_duration_s:.3f}s  |  "
            f"{analysis.total_classes:,} classes  |  "
            f"{analysis.total_instances:,} instances  |  "
            f"{analysis.total_arrays:,} arrays",
            file=sys.stderr,
        )
    except FileNotFoundError:
        print(f"Error: file not found: {args.heapdump}", file=sys.stderr)
        sys.exit(1)
    except (ValueError, EOFError) as exc:
        print(f"Error parsing heap dump: {exc}", file=sys.stderr)
        sys.exit(1)

    out = open(args.output, "w", encoding="utf-8") if args.output else sys.stdout
    try:
        if args.format == "json":
            write_json(analysis, out, top_n=args.top)
        elif args.format == "csv":
            write_csv(analysis, out, top_n=args.top)
        else:
            write_text(analysis, out, top_n=args.top)
    finally:
        if args.output:
            out.close()
            print(f"Output written to {args.output}", file=sys.stderr)


if __name__ == "__main__":
    main()
