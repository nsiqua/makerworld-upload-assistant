"""Zero-dependency bundler for MakerWorld Upload Assistant v4."""

from __future__ import annotations

import argparse
import os
import re
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent
OUTPUT_NAME = "makerworld-upload-assistant.user.js"
HEADER_NAME = "00_header.js"
MODULE_RE = re.compile(r"^(0[1-9]|[1-9][0-9])_.*\.js$")


def list_module_files(src_dir: Path) -> list[Path]:
    """Return sorted source module paths from 01_*.js through 99_*.js."""
    if not src_dir.is_dir():
        raise FileNotFoundError(f"Source directory not found: {src_dir}")
    return sorted(p for p in src_dir.iterdir() if p.is_file() and MODULE_RE.match(p.name))


def build_bundle(root: Path = REPO_ROOT) -> str:
    """Compile src/00_header.js and sorted src/01_*.js..99_*.js into one userscript."""
    src_dir = Path(root) / "src"
    header_path = src_dir / HEADER_NAME
    if not header_path.is_file():
        raise FileNotFoundError(f"Header file not found: {header_path}")
    header = header_path.read_text(encoding="utf-8")
    if not header.endswith("\n"):
        header += "\n"
    modules = list_module_files(src_dir)
    body_parts = [p.read_text(encoding="utf-8").rstrip("\n") for p in modules]
    body = "\n\n".join(body_parts)
    return f'{header}\n(() => {{\n"use strict";\n{body}\n}})();\n'


def _write_atomic(target: Path, content: str) -> None:
    """Write content atomically via a temporary sibling file and os.replace."""
    fd, tmp_name = tempfile.mkstemp(dir=target.parent, prefix=f".{target.name}.", suffix=".tmp")
    tmp_path = Path(tmp_name)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(content)
        os.replace(tmp_path, target)
    except Exception:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        raise


def _parse_args(argv: list[str] | None) -> argparse.Namespace:
    """Parse CLI flags for build.py."""
    parser = argparse.ArgumentParser(description="Build makerworld-upload-assistant.user.js.")
    parser.add_argument(
        "--check",
        action="store_true",
        help="Exit 0 iff compiled output matches existing bundle file.",
    )
    parser.add_argument(
        "--root",
        default=str(REPO_ROOT),
        help="Repository root containing src/ (defaults to script directory).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """CLI entrypoint supporting --check and default atomic write."""
    args = _parse_args(argv)
    root = Path(args.root).resolve()
    target = root / OUTPUT_NAME
    compiled = build_bundle(root)
    if args.check:
        if not target.is_file():
            print(f"Missing bundle: {target}", file=sys.stderr)
            return 1
        existing = target.read_bytes()
        if existing != compiled.encode("utf-8"):
            print(f"Out of date: {target} does not match src/", file=sys.stderr)
            return 1
        print(f"OK: {target} matches compiled src/")
        return 0
    _write_atomic(target, compiled)
    print(f"Wrote {target} ({len(compiled.splitlines())} lines)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
