# Draft Schwung contribution

## Add an external SMK37 control surface

This adds SMK37 to the Global Settings surface selector. It reuses the
shared focus, page, Custom layout and mixer code. The driver sends semantic
LCD state over the atomic USB-MIDI path and claims only its private SysEx
family. Standard MIDI follows existing slot routing. E16 and EC4 retain
their existing settings and MIDI ownership. The keyboard's Seq Play and
Seq Record press Move's Play and Record buttons through
`move_midi_inject_to_move` on cable 0, as the shim does for track taps.
Play state comes back from `host_get_move_info()`.

The patch adds wire-format and ownership tests and updates the settings
contract, help and API docs. The integration project carries the keyboard
firmware and a C / JavaScript simulator. Physical tests, adapter tests
and installed-catalog coverage remain open. Developed with OpenAI Codex.

Based on Schwung `878f8a643bf05db39b4969ed5a2cbe2841967b8b`.
See [TEST_REPORT.md](TEST_REPORT.md) for validation.
