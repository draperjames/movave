# Beta 1 test report

Bench verification completed on November 26, 2026. Pure host and firmware
checks do not replace a test on Move and an Elite.

| Check | Result |
| --- | --- |
| Open V01 Elite baseline | PI32v2 compile, SDK runtime and memory checks, and package creation passed |
| V02 Elite beta | PI32v2 build and packer passed twice. Package bytes were identical |
| V02 Pro secondary build | PI32v2 build and package checks passed. Physical Pro operation is open |
| Package inspection | Independent reader validated product, file structure and checksums. Open V01 VM, BTIF and user reservation boundaries retained |
| Schwung ARM64 | Baseline and feature compiled using the documented Docker path. The feature archive includes the driver and ARM64 Manager |
| Schwung Manager | Go 1.26.11 vet, build and tests passed |
| Schwung host C suite | `make -C tests/host test` passed on both trees |
| Schwung host shell tests | 503 passed on the beta. Two failed identically on the pinned baseline |
| Schwung shadow, store and build tests | 43 passed and 30 failed on both trees with identical failure lists |
| Native C / JS loopback | Passed under C address and undefined behaviour sanitizers. USB and BLE port selection and protocol handling use emulated endpoints |
| Beta 2 V03 Elite | PI32v2 build and packer passed twice with identical bytes. Package check passed for `SMK-37 Elite_8000003` |
| Beta 2 loopback | Passed under sanitizers with Para paging, Seq Play/Record transport presses, play-state flags, octave limits and reset, and a key held across an octave change |
| Beta 2 overview | Loopback covers the Patch hold overview, slot choice from Drum mode with no notes sent, encoder stepping, tap versus hold, list rows and pad colour frames |
| Beta 2 Schwung | 28 surface host tests passed on macOS. The full host and shadow runners gave the same 32 failures with and without the change |
| Hardware | No authorized installation, live USB or BLE test, or performance measurement occurred |

The two host-shell failures are `test_chain_lfo_polarity_hooks.sh` and
`test_mfx_lfo_polarity_hooks.sh`. Both fail in the baseline on their
ripgrep escape sequence under Linux. Test failures are retained in the logs.
The comparison uses the full failing test paths and includes the broader
shadow, store and build runners.

The loopback covers handshakes, fragmented SysEx, bad checksums, timed-out
fragments, feedback fields, periodic restatement after a dropped field,
relative turns, fader pickup, module/preset state, browser selection, mixer
writes, performance keys, drum pressure, original-channel release,
backpressured note-off retry and virtual link reconnection. Tests drive stub
catalogs and parameter channels. An installed instrument could not be
exercised. The SDK owns BLE MIDI timestamp encoding and decoding. The
loopback switches simulated SDK MIDI ports and does not model radio packets.

## Reproduce

```sh
scripts/prepare-sources.sh
scripts/simulate.sh
bash upstream/schwung/tests/host/test_smk37_surface.sh
scripts/build-schwung.sh
```

The full suite ran in the Linux builder with Git, Node 22 and ripgrep.
Run from each Schwung checkout:

```sh
make -C tests/host test
failed=0
for test in tests/{host,shadow,store,build}/*.sh; do
    bash "$test" || { printf 'FAIL %s\n' "$test"; failed=1; }
done
exit "$failed"
```

In `schwung-manager`, run `go vet ./...`, `go build ./...` and
`go test ./...`. Firmware build and package commands are in [INSTALL.md](INSTALL.md).
Local logs use the `artifacts/beta-*.log` and
`artifacts/baseline-regression-node22.log` paths.

## Bench measurement on hardware

Capture simultaneous source and destination MIDI timestamps for at least 1,000
note-ons and note-offs over direct USB and over the selected wireless adapter.
Record median and p95 latency, jitter and counts of unmatched events.
Repeat during fast encoder movements and full LCD state restatement. Measure
reconnect time from a forced link break to the next valid HELLO and confirm
notes and sustain clear after disconnect. Record Move CPU utilization and
audio underruns with surface feedback off and on.

Check that Seq Play and Seq Record start, stop and record on Move from
each Schwung screen, and that the Play LED follows Move's own button.
Confirm the five Beta 2 button IDs match their printed names.

Then exercise three different installed synth architectures, a drum module,
MIDI FX and audio FX. Repeat the test after adding a new compatible module
to confirm its metadata is sufficient. Target median wireless latency under
10 ms, p95 under 20 ms and reconnect within 5 s in normal conditions.
These are acceptance targets. Bench timing remains unmeasured.
