# Backup and rollback

## Before either deployment

Record the physical keyboard model, firmware and flash configuration.
Export keyboard programs, samples and projects from the matching editor.
Obtain a dated read-only copy of accessible device-specific flash with
model-appropriate SMK37 tooling. Verify it with an independent read and
record hashes. Check that factory key and pad calibration, trim, Bluetooth
identity and calibration are represented in the backup. Keep it private.

The pinned SDK contains the official stock Elite V16 recovery package at
`sdk/firmware/SMK37-Elite-V16.fwsc`. Its SHA-256 is
`b2ee38abfef3ae922e4eecdb8a551e14345300ae6f270265feacd33b6ef99cb6`.
The Pro package is separate. A loader name alone cannot confirm the
physical model. Use the official model-specific updater for migration
between stock V16 and Open firmware.

Back up Move Sets and samples using the stock Move transfer workflow.
Save `/data/UserData/schwung`, the previously installed Schwung release
and its configuration. Verify the Sets open and the samples are present.

## Rollback

Use the Elite workbench **Restore factory V16** procedure over USB. Keep
power connected until the workbench verifies resources and prompts for a
restart. Confirm stock identity, keys, pads, Bluetooth and USB MIDI.
Restore user programs and samples from the matching export format as needed.
Raw restoration requires the target unit's verified backup and exact
layout. RemoteFM1 documents that damaged stock BTIF can leave Bluetooth
Audio functional while BLE MIDI fails. The stock updater preserves BTIF,
so reinstalling stock alone cannot repair that fault.
[RemoteFM1 SMK37 recovery notes](https://github.com/Quixotic7/RemoteFM1/blob/63df39568324fef96760a1fb6213693185892214/docs/SMK37.md)

Use Move's boot picker to start **Stock Move** if the modified Schwung
session fails. Use the documented Schwung installer to restore the
previous tested release and configuration. To remove Schwung, follow
its upstream uninstall procedure. Use Ableton's documented recovery
mode if the normal rollback fails. Verify the restored Sets and samples.
[Schwung manual](https://schwung.dev/manual.html)
