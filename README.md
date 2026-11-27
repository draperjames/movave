# SMK37 Schwung surface

This project pairs a dedicated M-VAVE SMK-37 Elite controller firmware with an
external surface driver in Schwung on Ableton Move. Beta 1 is a bench build.
The keyboard and Move endpoints have been compiled and tested together in a
device-free loopback. Physical installation and transport validation are open.

| Document | Contents |
| --- | --- |
| [STATUS.md](STATUS.md) | Build state, verification commands and open work |
| [ROADMAP.md](ROADMAP.md) | Milestones and acceptance criteria |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Firmware, Schwung driver and transport boundaries |
| [PROTOCOL.md](PROTOCOL.md) | Version 1 wire contract |
| [HARDWARE_MAPPING.md](HARDWARE_MAPPING.md) | Scanner inputs, default modes and assignments |
| [BLUETOOTH_FEASIBILITY.md](BLUETOOTH_FEASIBILITY.md) | SSH evidence, direct BLE and adapter paths |
| [INSTALL.md](INSTALL.md) | Build, install and pairing procedure |
| [RECOVERY.md](RECOVERY.md) | Backup and rollback procedure |
| [TEST_REPORT.md](TEST_REPORT.md) | Results and measurement procedure |
| [UPSTREAM_PR.md](UPSTREAM_PR.md) | Local Schwung contribution draft |

The root Git repo tracks patches, documentation and the integration test
harness. It reconstructs the patched source trees from [sources.tsv](sources.tsv).

```sh
scripts/prepare-sources.sh
scripts/simulate.sh
```

The local builds are in the ignored `artifacts/beta/` directory.

Issue tracking is initialized with Beads. Run `bd ready` for open work or
`bd prime` for agent workflow. The Dolt database lives in the local workspace.
