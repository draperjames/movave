#!/usr/bin/env python3
"""Build a local updater from the official workbench and exact beta sources."""
import argparse
import base64
import hashlib
import html
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def payload(file):
    data = file.read_bytes()
    return {"bytes": len(data), "sha256": sha(data), "data": base64.b64encode(data).decode("ascii")}


def simulator(source, wasi, out, version):
    paths = sorted(path for directory in ("app", "web", "third_party/synth")
                   for path in (source / directory).rglob("*")
                   if path.suffix in (".c", ".h", ".inc") and not path.is_relative_to(source / "app/board"))
    wasm = out / "simulator.wasm"
    command = [str(wasi / "bin/clang"), "--sysroot=" + str(wasi / "share/wasi-sysroot"),
               "-std=c11", "-O2", "-fwrapv", "-fno-fast-math", "-ffp-contract=off",
               "-DFM1_HOST_TEST", "-DFM1_OPEN_WEB", "-Wall", "-Wextra", "-Werror",
               "-Wno-unused-function", "-Wno-array-parameter", "-mexec-model=reactor"]
    for name in ("web/engine", "web/synth", "third_party/synth", "sdk/include", "app/synth", "app"):
        command.extend(("-I", str(source / name)))
    command.extend(str(path) for path in paths if path.suffix == ".c")
    command.extend(("-Wl,--strip-all", "-Wl,-z,stack-size=131072", "-Wl,--initial-memory=4194304",
                    "-Wl,--max-memory=33554432", "-o", str(wasm)))
    subprocess.run(command, check=True)
    paths += sorted((source / "sdk/include").glob("*.h"))
    paths += [Path(__file__).resolve()]
    source_hash = sha("\n".join(path.name + ":" + sha(path.read_bytes()) for path in paths).encode())
    return {"schema": 1, "release_version": version, "sample_bank": "synthesized-demo",
            "source_sha256": source_hash, **payload(wasm)}


def source_archive(source, package, destination):
    # Refuse to claim the Git archive is the firmware source if the APP tree is dirty.
    if subprocess.check_output(["git", "-C", str(source), "status", "--porcelain", "--", "app", "sdk"]):
        raise SystemExit("Commit the exact APP tree before creating a corresponding source archive")
    tree = subprocess.check_output(["git", "-C", str(source), "archive", "--format=zip",
                                    "--prefix=smk37_open/", "HEAD"])
    with zipfile.ZipFile(io.BytesIO(tree)) as original, zipfile.ZipFile(destination, "w", zipfile.ZIP_DEFLATED) as archive:
        for entry in original.infolist():
            archive.writestr(entry, original.read(entry))
        for path in (ROOT / "INSTALL.md", ROOT / "RECOVERY.md", ROOT / "PROTOCOL.md",
                     ROOT / "scripts/build-firmware.py", ROOT / "scripts/build-workbench.py",
                     ROOT / "scripts/firmware.Dockerfile"):
            archive.write(path, Path("movave") / path.relative_to(ROOT))
        archive.writestr("FIRMWARE-SHA256.txt", f"{package['sha256']}  {package['product']}.fwsc\n")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("source", type=Path)
    ap.add_argument("wasi", type=Path, help="WASI SDK 27 root for this host")
    ap.add_argument("output", type=Path)
    ap.add_argument("--pwsh", default="/opt/pwsh/pwsh")
    ap.add_argument("--model", choices=("elite", "pro"), default="elite")
    args = ap.parse_args()
    source = args.source.resolve()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    build = source / "build" / args.model
    identity = json.loads((build / "build-identity.json").read_text())
    if identity["profile"] != args.model or identity["release_version"] != "V03":
        raise SystemExit("Build the matching V03 controller firmware first")
    sdk = source / "sdk"
    identity_command = r"""
$root = $env:MOVAVE_APP_ROOT
function Hash($file) { (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() }
$parts = @($env:MOVAVE_APP_MODEL, (Hash (Join-Path $root 'sdk/manifest.json')))
foreach ($file in Get-ChildItem -LiteralPath (Join-Path $root 'app') -Recurse -File | Sort-Object FullName) {
    $parts += $file.FullName.Substring($root.Length + 1).Replace('\','/') + ':' + (Hash $file.FullName)
}
[Convert]::ToHexString([System.Security.Cryptography.SHA256]::HashData(
    [Text.Encoding]::UTF8.GetBytes($parts -join "`n"))).ToLowerInvariant()
"""
    actual_identity = subprocess.check_output(
        [args.pwsh, "-NoProfile", "-Command", identity_command], text=True,
        env=dict(os.environ, MOVAVE_APP_ROOT=str(source), MOVAVE_APP_MODEL=args.model)).strip()
    if actual_identity != identity["build_id"]:
        raise SystemExit("The current APP source does not match the packaged firmware")
    model = args.model.capitalize()
    family = 9 if model == "Elite" else 8
    loader_hash = sha((sdk / "tools/pack/ota.bin").read_bytes())
    stock_bytes = payload(sdk / f"firmware/SMK37-{model}-V16.fwsc")
    vendor = {"schema": 1, "loader_sha256": loader_hash, "model": args.model, "family": family}
    stock = {**vendor, **stock_bytes, "kind": "stock", "product": f"SMK-37 {model}_016",
             "profile": f"SMK37 {model} V16", "release_version": "V16", "build_id": stock_bytes["sha256"]}
    package = {**vendor, "product": f"SMK-37 {model}_8000003", "profile": args.model,
               "release_version": "V03", "build_id": identity["build_id"], "hardware_validated": False,
               **payload(build / f"generated/SMK37_{args.model.upper()}_OPEN.fwsc"), "stock": stock}
    source_name = "SMK37-Schwung-corresponding-source.zip"
    source_archive(source, package, output / source_name)
    with tempfile.TemporaryDirectory() as temp:
        simulated = simulator(source, args.wasi.resolve(), Path(temp), package["release_version"])
    web = (sdk / "Update.html.in").read_text()
    notices = "\n\n".join((source / name).read_text() for name in ("THIRD_PARTY.md", "LICENSE.md"))
    replacements = {
        "FM1_SOURCE_URL": source_name,
        "FM1_PAYLOAD": "const FM1_PACKAGE = " + json.dumps(package, separators=(",", ":")) + ";",
        "FM1_SIMULATOR": "const FM1_SIMULATOR = " + json.dumps(simulated, separators=(",", ":")) + ";",
        "FM1_I18N": (sdk / "I18n.js").read_text(),
        "FM1_SCRIPT": (sdk / "WebUpdate.js").read_text(),
        "FM1_SIM_SCRIPT": (sdk / "Simulator.js").read_text(),
        "FM1_SAMPLE_SCRIPT": (sdk / "Samples.js").read_text(),
        "FM1_NOTICES": html.escape("SMK37 Schwung controller beta. " + source_name + "\n\n" + notices),
    }
    for token, value in replacements.items():
        needle = f"/*{token}*/"
        if needle not in web:
            raise SystemExit(f"Missing workbench template marker {needle}")
        web = web.replace(needle, value)
    file = output / f"SMK37-{model}-Schwung-Workbench.html"
    file.write_text(web)
    print(f"{sha(file.read_bytes())}  {file}")


if __name__ == "__main__":
    main()
