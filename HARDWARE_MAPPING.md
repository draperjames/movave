# SMK37 Elite controls

The IDs come from the Open SDK's panel scanner and dispatch table. Button
names and direction are source-reviewed. A physical check on the target
Elite remains part of acceptance. The same firmware builds for Pro with its
corresponding model scanner.

| Control | Behaviour |
| --- | --- |
| 37 keys | Notes 48–84 with velocity on the selected slot's receive channel, shifted by the octave |
| Encoders 1–8 | Relative turns on the eight cells of the active page |
| Faders 1–4 | Slot 1–4 levels in every mode, with pickup across the 0–2 linear range |
| Pitch wheel | Pitch bend, centred at 8192 |
| Modulation wheel | CC1 |
| Sustain pedal | CC64 |
| Shift + Fader Bank | Pause or resume controller output |
| Patch/Home button | Tap: Instrument mode. Hold: project overview |
| Pad/Step button | Toggle Drum mode |
| Globe button | Next component, previous with Shift |
| Octave − / Octave + | Shift the keys one octave, ±3. Shift + either returns to centre. Its LED shows the direction |
| Para button | Next page, previous with Shift |
| Seq Play button | Move Play/Stop. Lit while Move plays |
| Seq Record button | Move Record |
| Pads 1–4 | Select slots 1–4 |
| Pads 5–8 | Instrument, Mixer, Browser and Drums |
| Pads 9–16 | Click cells 1–8 in Instrument mode. In Mixer, 9–12 mute and 13–16 solo |

Holding Patch shows the four slots with their modules and presets,
the selected slot's effect count, and lights pads 1–4 in slot colours.
Pads 1–4 or encoder 1 choose a slot, Drum mode included. Releasing
Patch returns to the previous mode.

Pads are lit by Schwung. Slots use blue, green, yellow and orange,
bright when selected, dim otherwise and grey when empty. Mode pads 5–8
show the current mode. Pads 9–16 show available cells, mutes in red
and solos in yellow. In Drum mode every pad takes the slot colour.
Pad colour order needs a physical check.

A held key releases the note it started, even after an octave change.
The LCD header shows PLAY while Move plays and the octave when it is not
centred. In Browser mode pads 9–16 confirm the highlighted choice.

In Drum mode the pads send notes 36–51 with velocity and polyphonic pressure.
Shift gives the pads back to navigation. Releasing a pad held before
changing modes still sends its original note-off.

In Mixer mode encoders 1–4 control levels and Shift gives them pan.
Encoders 5–8 control send A and Shift gives them send B. In Browser mode
a turn moves the cursor and pads 9–16 confirm. Hold Shift for module
presets. Globe moves among chain positions, including available add
positions. Move handles confirmation for modules that require it.

To assign encoders, set **Surface Nav → Custom** for SMK37 and edit
**Surface Layout** in Schwung's Master FX Settings. The layout is stored per
set and can address parameters from multiple slots and configured master
effects. Map and Knobs show the eight module controls on this panel.
Button IDs 4, 5, 13, 16 and 17 are Octave −, Octave +, Para,
Seq Play and Seq Record in the Open SDK's FM-1 map and the port guide.
They need a physical check. The beta's physical button map is fixed. Waveform and canvas editors
remain on Move.
