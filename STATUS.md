# Beta status

**November 26, 2026. Bench beta 2 (in progress).** Beta 2 adds Move
transport from Seq Play and Seq Record, play-state feedback and a local
octave shift, a hold-Patch project overview and Schwung-driven pad
colours. Page navigation moves to Para. STATE gains a flags field,
so Beta 1 firmware and the Beta 2 driver do not interoperate.

**Bench beta 1.** Source compiled for SMK37 Elite,
SMK37 Pro and Ableton Move ARM64. Protocol and both endpoint implementations
passed device-free simulation. Physical validation remains open.

| Deliverable | State |
| --- | --- |
| SMK37 Elite firmware | Beta 2: Open V03 `SMK-37 Elite_8000003`, identical on two PI32v2 builds, in `artifacts/beta2/`. Beta 1: V02 `SMK-37 Elite_8000002` |
| Schwung ARM64 | Bench build with the native SMK37 external surface. Based on upstream `878f8a6` |
| Device-free simulator | Actual firmware C core and Schwung JS surface with simulated MIDI ports and a virtual LCD model |
| Offline updater | Beta 1 workbench built. The Beta 2 workbench needs the firmware tree committed first, because its source archive is built from Git |
| Wireless | Keyboard-side BLE MIDI peripheral implemented with the official SDK. Single-jack USB adapter is the first physical validation route |
| Native Bluetooth | Unknown on the target. Read-only SSH did not connect |
| Upstream changes | Local Schwung branch `movave/smk37-surface` and draft contribution. Firmware branch `movave/schwung-remote` |
| Beads | Homebrew Beads 1.3.2, local Dolt database and Codex hooks initialized |

The beta covers four-slot control, module and indexed preset browsing,
dynamic parameter pages, per-set Custom controls, mixer operations and
keyboard and drum performance. Master FX parameters can be assigned
via Custom. Direct master/send module browsing, arbitrary panel
remapping, named catalogs for modules that expose only preset indices,
and clip and scene actions remain open. Play and Record are presses
of Move's own buttons, not a separate transport.
Per-pad/voice controls use the Schwung page controller's exposed metadata.
Real module-specific behaviour remains to be verified.

**Build verification**

- `scripts/prepare-sources.sh` reconstructs the pinned upstream source and patches.
- `scripts/simulate.sh` runs the controller and protocol loopback.
- `scripts/build-schwung.sh` builds and packages the ARM64 host.
- [INSTALL.md](INSTALL.md) provides paired SDK build and packaging commands.
- [TEST_REPORT.md](TEST_REPORT.md) records upstream-equivalent test failures
  and the hardware measurement plan.

No device was flashed or deployed. Deployment and publishing remain subject
to the approvals in the project brief.
