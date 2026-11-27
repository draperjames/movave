# SMK37 and Schwung Move feature tests

Run `scripts/prepare-sources.sh` to prepare the pinned firmware and Schwung
sources. With a C compiler and Node.js 22, run `scripts/simulate.sh` from
the repository root. It compiles the native firmware test process with
AddressSanitizer and UBSan, then runs the `tests/*.test.mjs` suites. Pass a
file such as `scripts/simulate.sh tests/simulators.test.mjs` to run one suite.

## Write a test

Save this example as a `tests/*.test.mjs` file. It drives the Patch button
and a pad through the firmware and checks the display returned by Schwung.

```js
import assert from "node:assert/strict";
import test from "node:test";
import { createSmk37Simulator, SMK37_BUTTON } from "./simulators/smk37.mjs";
import { connectSimulators, createSchwungMoveSimulator } from "./simulators/schwung-move.mjs";

test("holding Patch lets me select the second instrument", async (t) => {
    const keyboard = createSmk37Simulator();
    t.after(() => keyboard.close());
    const move = createSchwungMoveSimulator({ fixture: {
        slots: [{ synth: "fmsynth" }, { synth: "samples" }],
    } });
    const link = connectSimulators(keyboard, move);
    t.after(() => link.close());

    await keyboard.arm();
    move.surface.setEnabled(true);
    await link.advance(500);

    await keyboard.button(SMK37_BUTTON.PATCH, true);
    await link.advance(320);
    assert.equal(keyboard.panel.lcd[0], "Project");

    await keyboard.tapPad(1);
    await link.advance(320);
    assert.equal(keyboard.panel.slot, 1);
    assert.deepEqual(move.history.performance, []);
    await keyboard.button(SMK37_BUTTON.PATCH, false);
});
```

## Simulator API

- **SMK37** runs the Elite firmware's C remote-control core. Use
  `button(id, down)`, `tapButton(id)`, `tapPad(id, velocity)`, or
  `event(type, id, value)` for keys, pads, pad pressure, encoders, faders
  and pedal. IDs are zero-based. Use `keyboard.panel` for the latest
  semantic LCD rows, packed RGB pad colours, slot, page, channel and flags.
  A firmware command returns its MIDI as `[port, ...bytes]` entries.
- **Schwung Move** runs the real SMK37 surface driver and Schwung's
  parameter-page controller. Set `fixture.slots` with synth IDs and
  `midiFx`/`fx` arrays. Set `fixture.slotParams` to an array of per-slot
  dictionaries using Schwung's parameter keys, including
  `synth:ui_hierarchy` and `synth:chain_params` for knob pages.
  Supply `fixture.modules` and `fixture.presets` keyed by component
  (`synth`, `midi_fx1`, `fx1`, and so on). Read or change the fixture
  through `move.state`, `getParam(slot, key)` and
  `setParam(slot, key, value)`. `move.history` records parameter and mixer
  writes, catalog choices, transport presses, link losses, and performance
  MIDI. By default, choosing a module records the request. Supply
  `io.choose(slot, component, item)` to apply or reject it in the fixture,
  as in [the effect replacement test](simulators.test.mjs).
- **Link and time** use `await link.advance(milliseconds)` to step both
  endpoints in 16 ms ticks. The link starts on USB. Use
  `await link.setPort(null)` to disconnect or `SMK37_PORT.BLE` to reconnect
  on the virtual BLE port. `move.output.blocked` and
  `keyboard.setOutputBlocked(true)` simulate backpressure.
  `move.output.drop = ({ op, payload }) => …` accepts and discards selected
  outgoing frames. For independent tests, step each endpoint with
  `tick(ms)` and exchange bytes with `move.drainMidi()` and each
  endpoint's `receiveMidi(port, bytes)`. Use
  `move.surface.feedMidi(bytes)` for raw incoming fragments.

The simulation covers the surface protocol and the control logic at both
ends. The keyboard model starts at the remote-core event boundary and
reports semantic display state. The Move model uses fixtures for native
host calls, module loading and DSP. Physical scanning, LCD rendering, audio,
and USB/BLE timing still require the devices.
