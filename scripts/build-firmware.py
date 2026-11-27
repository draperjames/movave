#!/usr/bin/env python3
"""Run the pinned SMK37 Open SDK checks and packer using PowerShell and Wine.

The Windows SDK payload and toolchain hashes are still checked upstream.
The temporary PowerShell copy changes path handling and executable dispatch.
An explicitly requested Linux toolchain is an alternate, separately reported
compiler route. Its resulting image runs the same SDK checks and packer.
"""
import argparse
import os
from pathlib import Path
import subprocess
import tempfile


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"Expected one pinned SDK anchor: {old}")
    return source.replace(old, new, 1)


def portable_source(original, linux, controller):
    edits = (
        ("$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))\n$sdk = $PSScriptRoot",
         "$root = $PSScriptRoot\n$sdk = Join-Path $root 'sdk'"),
        ("try { & $program @arguments; $result = $LASTEXITCODE }",
         "try { Invoke-Vendor $program @arguments; $result = $LASTEXITCODE }"),
        ("$symbols = & (Join-Path $bin 'llvm-nm.exe')", "$symbols = Invoke-Vendor (Join-Path $bin 'llvm-nm.exe')"),
        ("$full.StartsWith($sdk + '\\',", "$full.StartsWith($sdk + '/',"),
        ("[IO.Path]::GetFullPath((Join-Path $root 'app/synth'))+'\\'",
         "[IO.Path]::GetFullPath((Join-Path $root 'app/synth'))+'/'"),
        ("$root + '\\build\\'", "$root + '/build/'"),
    )
    script = original
    for old, new in edits:
        if old != new:
            script = replace_once(script, old, new)
    if controller:
        script = replace_once(script, "    Write-Text (Join-Path $build 'compile_commands.json')", r"""
    # The stock check requires these real SDK entry points even in a peripheral-only app.
    $link += @('--undefined=fm1_ble_scan','--undefined=fm1_ble_connect','--undefined=fm1_ble_disconnect',
               '--undefined=fm1_ble_get_status','--undefined=fm1_ble_get_device',
               '--undefined=fm1_bluetooth_get_status')
    Write-Text (Join-Path $build 'compile_commands.json')""")
        script = replace_once(script, "            Add-Type -Path (Join-Path $sdk 'Package.cs')", r"""
            # Preserve the Open V01 VM start after removing the standalone screen.
            # 453892 raw application bytes put the SDK's rounded image end at 471040.
            if ($image.Length -gt 453892) { throw 'Firmware exceeds the Open V01 layout budget.' }
            $pad = [byte[]]::new(453892 - $image.Length)
            [Array]::Fill[byte]($pad, [byte]255)
            $image.Write($pad, 0, $pad.Length)
            Add-Type -Path (Join-Path $sdk 'Package.cs')""")
    if linux:
        dispatch = r"""
function Invoke-Vendor($program, [Parameter(ValueFromRemainingArguments)] [string[]]$params) {
    $vendor = $env:MOVAVE_LINUX_PI32
    $names = @{'clang.exe'='clang'; 'pi32v2-ld.exe'='ld'; 'llvm-nm.exe'='nm'; 'llvm-objcopy.exe'='objcopy'}
    $tool = Join-Path $vendor $names[[IO.Path]::GetFileName($program)]
    $args2 = @($params | ForEach-Object {
        if ($_ -eq (Join-Path $bin 'LLVMgold.dll')) { Join-Path $vendor 'LLVMgold.so' }
        else { $_ }
    })
    & $tool @args2
}
"""
    else:
        dispatch = r"""
function Invoke-Vendor($program, [Parameter(ValueFromRemainingArguments)] [string[]]$params) {
    $args2 = @($params | ForEach-Object {
        if ($_ -match '^(-I)?(/.*)$') { $Matches[1] + 'Z:' + $Matches[2].Replace('/','\') }
        else { $_ }
    })
    & $env:MOVAVE_WINE $program @args2
}
"""
    return replace_once(script, "function Run(", dispatch + "\nfunction Run(")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("toolchain", type=Path, help="manifest-matching Windows PI32 root")
    parser.add_argument("--model", choices=("elite", "pro"), default="elite")
    parser.add_argument("--pwsh", default="pwsh")
    parser.add_argument("--wine", default="wine")
    parser.add_argument("--linux-pi32", type=Path, help="alternate Linux PI32 bin directory")
    args = parser.parse_args()
    source = args.source.resolve()
    toolchain = args.toolchain.resolve()
    vendor_script = (source / "sdk/Build.ps1").read_text()
    script = portable_source(vendor_script, bool(args.linux_pi32), (source / "app/schwung_remote.c").exists())
    env = dict(os.environ, MOVAVE_WINE=args.wine)
    if args.linux_pi32:
        env["MOVAVE_LINUX_PI32"] = str(args.linux_pi32.resolve())
        print(f"Alternate Linux PI32 compiler: {env['MOVAVE_LINUX_PI32']}", flush=True)
    else:
        print("Manifest-verified Windows PI32 compiler via Wine", flush=True)
    with tempfile.NamedTemporaryFile(mode="w", dir=source, prefix=".movave-build-",
                                     suffix=".ps1", encoding="utf-8") as temp:
        temp.write(script)
        temp.flush()
        subprocess.run([args.pwsh, "-NoProfile", "-File", temp.name, "-Model", args.model,
                        "-Toolchain", str(toolchain), "-FirmwareOnly"], env=env, check=True)


if __name__ == "__main__":
    main()
