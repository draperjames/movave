# movave

movave turns an M-VAVE SMK-37 Elite keyboard into a dedicated controller for
[Schwung](https://github.com/charlesvestal/schwung) on Ableton Move. Custom
keyboard firmware talks to an SMK37 surface driver in Schwung, so the
keyboard's screen, encoders, faders and pads follow the instruments and
effects in your Move set.

> **Status: bench beta 2.** Both ends are built and tested together in a
> device-free simulator. Nothing has been flashed to or tested on real
> hardware yet. See [STATUS.md](STATUS.md) before you install anything.

## Preview

| Project overview (hold Patch) | Instrument |
| --- | --- |
| <img src="docs/previews/overview.png" width="360" alt="SMK37 LCD showing the project overview with four slots and pads 1-4 lit in slot colours"> | <img src="docs/previews/instrument.png" width="360" alt="SMK37 LCD showing eight OB-Xd filter and envelope parameters"> |

| Mixer | Drums | Browser |
| --- | --- | --- |
| <img src="docs/previews/mixer.png" width="240" alt="SMK37 LCD showing slot levels, pan, solo, mute and sends"> | <img src="docs/previews/drums.png" width="240" alt="SMK37 LCD showing drum kit parameters with all pads lit as drums"> | <img src="docs/previews/browser.png" width="240" alt="SMK37 LCD showing the module browser on Surge XT, 3 of 7"> |

The screens are drawn by the firmware's own LCD code compiled on a computer.
The SMK37 firmware core and the Schwung surface driver run together on a
demo set. The 16 pads appear below each screen, pads 1–8 on the top row.
Pad colours approximate the LEDs. Run `scripts/render-previews.sh` to
regenerate them.

## How to use

**Set up.** In Schwung, open **Global Settings → Surfaces → Surface** and
choose **SMK37**. Give the four slots different MIDI receive channels in Slot
Settings, for example 1–4. Connect the keyboard to Move's USB-A port with a
USB-MIDI cable. The keyboard's header changes from `WAITING` to `USB`.

**Choose an instrument.** Hold **Patch** to see every slot with its module
and preset. Press pads 1–4 or turn encoder 1 to choose one, then release
Patch. The keys play the selected slot. A short tap on Patch returns to
Instrument mode.

**Play.** **Octave −/+** shift the keys by up to three octaves. Shift plus
either button returns to the middle octave. The pitch and mod wheels and the
sustain pedal follow the selected slot. **Seq Play** starts and stops Move.
**Seq Record** presses Move's Record button.

**Shape the sound.** Pads 5–8 switch between **Instrument**, **Mixer**,
**Browser** and **Drums**.

- **Instrument:** encoders 1–8 edit the current page. **Para** moves to the
  next page and Shift + Para to the previous one. **Globe** steps through
  the chain's MIDI effects, synth and audio effects.
- **Mixer:** encoders 1–4 set slot levels, or pan with Shift held. Encoders
  5–8 set send A, or send B with Shift held. Pads 9–12 mute and pads 13–16
  solo. Faders 1–4 always set the four slot levels.
- **Browser:** turn an encoder to pick a module and press pads 9–16 to load
  it. Hold Shift to browse presets instead. Globe also reaches the empty
  "add" positions in the chain.
- **Drums:** the pads play drums with velocity and pressure. Hold Shift to
  get the navigation pads back.

**Shift + Fader Bank** pauses or resumes the controller. The full map is in
[HARDWARE_MAPPING.md](HARDWARE_MAPPING.md).

## Installation

### Requirements

- macOS or Linux with Git, a C compiler and Node.js 22
- Docker, for the firmware and Schwung ARM64 builds
- The JieLi PI32 toolchain from the SMK37 Open SDK, for firmware builds only.
  [INSTALL.md](INSTALL.md) explains how to obtain it.

### Build and test

```sh
git clone https://github.com/draperjames/movave.git
cd movave
scripts/prepare-sources.sh    # fetch pinned upstream sources and apply patches/
scripts/simulate.sh           # run the keyboard and Schwung simulators
scripts/render-previews.sh    # optional: regenerate the README previews
```

`prepare-sources.sh` checks out Schwung, the SMK37 Open SDK and reference
projects into `upstream/` at the revisions in [sources.tsv](sources.tsv),
then applies the patches in `patches/`. To build the firmware package,
updater page and Schwung ARM64 package, follow [INSTALL.md](INSTALL.md).
Local builds go to the ignored `artifacts/` directory.

### Install on hardware

Hardware installation is untested. Back up first, following
[RECOVERY.md](RECOVERY.md).

1. Flash the keyboard from the offline updater page over USB. Keep the stock
   V16 recovery package for your model.
2. Install the patched Schwung on Move with Schwung's `scripts/install.sh local`.
3. Select the SMK37 surface and connect the keyboard as in
   [How to use](#how-to-use).

The firmware and the Schwung driver must come from the same build. Beta 1
firmware (V02) does not work with the Beta 2 driver.

## Documentation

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
| [tests/README.md](tests/README.md) | Write feature tests with the SMK37 and Schwung Move simulators |
| [UPSTREAM_PR.md](UPSTREAM_PR.md) | Local Schwung contribution draft |

Issues are tracked with [Beads](https://github.com/gastownhall/beads). Run
`bd ready` for open work or `bd prime` for the agent workflow. The issue
database syncs through this repository's `refs/dolt/data`.
