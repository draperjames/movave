/* SPDX-License-Identifier: MIT */
import assert from "node:assert/strict";
import test from "node:test";
import { SMK_OP, parseSmkBody } from "../upstream/schwung/src/shared/smk37_protocol.mjs";
import { createSmk37Simulator, SMK37_BUTTON, SMK37_PORT } from "./simulators/smk37.mjs";
import { connectSimulators, createSchwungMoveSimulator } from "./simulators/schwung-move.mjs";

test("the simulators can step independently and exchange MIDI explicitly", async (t) => {
    const keyboard = createSmk37Simulator();
    t.after(() => keyboard.close());
    const move = createSchwungMoveSimulator();
    await keyboard.arm();
    move.surface.setEnabled(true);

    move.output.blocked = true;
    move.tick(16);
    assert.deepEqual(move.drainMidi(), []);
    move.output.blocked = false;
    move.tick(16);
    const [probe] = move.drainMidi();
    assert.equal(parseSmkBody(probe.slice(1, -1)).op, SMK_OP.PROBE);
    assert.equal(move.surface.present, false);

    await keyboard.receiveMidi(SMK37_PORT.USB, probe);
    const { midi: [[port, ...hello]] } = await keyboard.tick(16);
    assert.equal(port, SMK37_PORT.USB);
    assert.equal(parseSmkBody(hello.slice(1, -1)).op, SMK_OP.HELLO);
    move.receiveMidi(port, hello);
    assert.equal(move.surface.present, true);
    assert.equal(keyboard.panel.transport, SMK37_PORT.USB);
});

test("an effect selection reaches a fixture and its new name reaches the panel", async (t) => {
    const keyboard = createSmk37Simulator();
    t.after(() => keyboard.close());
    const fixture = {
        slots: [{ synth: "fmsynth", fx: ["freeverb"] }],
        modules: { fx1: [{ id: "delay", name: "Delay" }, { id: "chorus", name: "Chorus" }] },
    };
    const move = createSchwungMoveSimulator({ fixture, io: {
        choose(slot, component, item) {
            assert.equal(component, "fx1");
            move.state.slots[slot].fx[0] = item.id;
            return "Load requested";
        },
    } });
    const link = connectSimulators(keyboard, move);
    t.after(() => link.close());
    await keyboard.arm();
    move.surface.setEnabled(true);
    await link.advance(500);

    await keyboard.tapPad(6);
    await keyboard.tapButton(SMK37_BUTTON.GLOBE);
    await link.advance(320);
    assert.equal(keyboard.panel.lcd[3], "Delay");
    await keyboard.event("encoder", 0, -1);
    await link.advance(320);
    assert.equal(keyboard.panel.lcd[3], "Chorus");
    await keyboard.tapPad(8);
    await link.advance(320);
    await keyboard.tapPad(4);
    await link.advance(320);
    assert.deepEqual(move.history.choices, [[0, "fx1", { id: "chorus", name: "Chorus" }]]);
    assert.equal(keyboard.panel.lcd[0], "chorus");
    assert.deepEqual(fixture.slots[0].fx, ["freeverb"]);
});
