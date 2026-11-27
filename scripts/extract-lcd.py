#!/usr/bin/env python3
"""Copy the controller-mode LCD painter out of the firmware's screen.c.

The excerpt holds the colour table, font, band painter, text(), decimal()
and draw_remote() exactly as the firmware compiles them, so a host build
can draw the same pixels. Each anchor must occur once or the copy stops.
"""
import argparse
from pathlib import Path


def between(source, start, end, include_end=False):
    if source.count(start) != 1:
        raise SystemExit(f"screen.c anchor not found exactly once: {start!r}")
    at = source.index(start)
    stop = source.find(end, at + len(start))
    if stop < 0:
        raise SystemExit(f"screen.c end anchor not found: {end!r}")
    return source[at:stop + (len(end) if include_end else 0)]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("screen", type=Path, help="app/screen.c")
    ap.add_argument("output", type=Path)
    args = ap.parse_args()
    source = args.screen.read_text()
    parts = [
        between(source, "enum {\n    BACK = 0x0000,", "/* Eight tracks stay visible on HOME"),
        between(source, "static __attribute__((noinline)) void decimal(", "/* Share numeric painting"),
        between(source, "static struct schwung_remote_view remote_frame;", "\n}\n", include_end=True),
    ]
    args.output.write_text(f"/* Generated from {args.screen.name} by scripts/extract-lcd.py. */\n"
                           + "\n".join(parts))


if __name__ == "__main__":
    main()
