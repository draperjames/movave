# Build, installation and pairing

## Reproduce the bench build

Requires Git, Docker, a C compiler, Node 22, Python 3 and the matching
JieLi tools.

```sh
scripts/prepare-sources.sh
scripts/build-schwung.sh
scripts/simulate.sh
```

The ARM64 archive is `upstream/schwung/schwung.tar.gz`. The build uses
Schwung's Docker build and Go 1.26. Schwung pins Ableton Link as a submodule.

For the firmware, obtain the JieLi 2.5.3 Windows installer from the
[Open SDK build section](https://github.com/m-vave/smk37_open/tree/b2d6bcbcd724adb13bcf85e44cfa16bb2c8153a8#build).
Extract it with `innoextract`. The extraction's `C/JL/pi32` directory must
contain `bin/clang.exe`. Its SHA-256 starts with `d4bc97cf421c1ccc`.
The build verifies all 22 toolchain files.

The validated route uses the existing JieLi Linux PI32v2 clang 4.0.1
toolkit from the local Shrub workspace
(`~/Developer/shrub/jieli/toolchain`, distribution
`jieli-linux-toolchains-20260730.1`). PowerShell 7.5.4 runs the official
SDK runtime, symbol and memory checks and the SDK packer. The wrapper
adapts process and path dispatch and keeps required SDK functions linked.
It pads the application to preserve the upstream Open V01 VM boundary.
The original Windows binaries and SDK hashes are still checked. The
Wine attempt stalled on this Mac.

With the extracted tools in `artifacts/jieli-exact/C/JL/pi32`, run:

```sh
docker build --platform linux/amd64 -t movave-smk-sdk -f scripts/firmware.Dockerfile .
docker run --rm --platform linux/amd64 \
  -v "$PWD:/work" -v "$HOME/Developer/shrub/jieli:/jieli:ro" movave-smk-sdk \
  python3 /work/scripts/build-firmware.py \
  /work/upstream/smk37_open /work/artifacts/jieli-exact/C/JL/pi32 \
  --pwsh /opt/pwsh/pwsh --linux-pi32 /jieli/toolchain/pi32v2/bin
scripts/verify-package.py upstream/smk37_open/build/elite/generated/SMK37_ELITE_OPEN.fwsc \
  upstream/smk37_open/build/elite/package-report.json
```

Use `--model pro` only for a Pro package and pass the same model to the
verifier. See [RECOVERY.md](RECOVERY.md) before deployment.

The offline Elite workbench embeds the verified beta and stock V16 images.
Open `SMK37-Elite-Schwung-Workbench.html` in desktop Chrome or Edge. Keep
`SMK37-Schwung-corresponding-source.zip` beside it for the source download.
The public M-VAVE workbench serves the vendor release. The local beta uses
the separately built installer.

To reproduce the local workbench, use the same Docker image, the committed
firmware source tree that matches the built package, and WASI SDK 27. The
validated x86-64 Linux archive SHA-256 is
`b7d4d944c88503e4f21d84af07ac293e3440b1b6210bfd7fe78e0afd92c23bc2`.
Extract it to `artifacts/wasi27/wasi-sdk-27.0-x86_64-linux`, then run:

```sh
docker run --rm --platform linux/amd64 -v "$PWD:/work" movave-smk-sdk \
  python3 /work/scripts/build-workbench.py /work/upstream/smk37_open \
  /work/artifacts/wasi27/wasi-sdk-27.0-x86_64-linux /work/artifacts/beta
node scripts/verify-workbench.mjs artifacts/beta/SMK37-Elite-Schwung-Workbench.html
```

## On approved target hardware

1. Verify the physical Elite model, current firmware and backup receipts.
   Match the official stock recovery package to the physical model.
2. Use the local Elite workbench and its Open updater.
   Keep the keyboard on USB for update and recovery. Confirm the running
   identity and LCD before attaching Move.
3. Use Schwung's documented `scripts/install.sh local` from the approved
   build after backing up its configuration. In Global Settings → Surfaces,
   choose SMK37. Assign four distinct receive channels in Slot Settings,
   commonly channels 1 through 4.
4. Use a USB MIDI cable from SMK37 to Move USB-A. The LCD should show USB
   and the selected slot. Turn one parameter from each end and verify
   the other end reflects it. Verify single-jack enumeration on a desktop.
5. For wireless testing, remove the cable and pair a single-jack BLE MIDI
   central adapter in Move USB-A with the Elite peripheral. The LCD
   should show BLE. Run the same tests, then power-cycle the keyboard and
   check reconnect. Use the selected adapter's documented pairing reset
   if it reconnects to an old device.

The standard Open SDK handles the keyboard's BLE peripheral connection.
This beta has no Move scan UI. An adapter or host may need to forget
an older pairing. Keep the keyboard's saved identity and pairing backup.
