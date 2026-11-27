#!/usr/bin/env python3
"""Check package identity, file CRCs, and the SDK's Open V01 layout report."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "upstream/RemoteFM1/tools"))
import fm1_install as reader


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path)
    parser.add_argument("report", type=Path)
    parser.add_argument("--model", choices=("elite", "pro"), default="elite")
    parser.add_argument("--sha256")
    args = parser.parse_args()
    raw = args.package.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    if args.sha256 and digest != args.sha256:
        raise SystemExit("Package SHA-256 mismatch")
    product = reader.product_of(raw)
    expected = f"SMK-37 {args.model.capitalize()}_8000003"
    if product != expected:
        raise SystemExit(f"Package targets {product!r}, expected {expected!r}")
    image = reader.logical_image(raw)
    damage = reader.package_damage(image)
    if damage:
        raise SystemExit(f"Package integrity failed: {damage}")
    if reader.flash_size(image) != 471040:
        raise SystemExit("Package flash image size changed")
    report = json.loads(args.report.read_text())
    expected_layout = {
        "fits": True, "VM_START_ADDR": 471040, "VM_END_ADDR": 503808,
        "BTIF_RESERVED_START": 503808, "BTIF_RESERVED_END": 507904,
        "USER_RESERVED_START": 507904, "USER_RESERVED_END": 1044480,
    }
    for key, value in expected_layout.items():
        if report.get(key) != value:
            raise SystemExit(f"Unexpected {key}: {report.get(key)!r}")
    print(f"{product}\n{digest}  {args.package}")


if __name__ == "__main__":
    main()
