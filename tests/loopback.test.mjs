/* SPDX-License-Identifier: MIT */
import assert from "node:assert/strict";
import test from "node:test";
import { SMK_OP as O, smkMessage } from "../upstream/schwung/src/shared/smk37_protocol.mjs";
import { createSmk37Simulator, SMK37_BUTTON as B, SMK37_PORT } from "./simulators/smk37.mjs";
import { connectSimulators, createSchwungMoveSimulator } from "./simulators/schwung-move.mjs";

test("SMK37 firmware and Schwung surface loopback", async (t) => {
    const keyboard = createSmk37Simulator();
    const tone = {
        "synth:preset_name": "Test patch",
        "synth:cutoff": 440,
        "synth:drive": 0.5,
        "synth:ui_hierarchy": { levels: {
            root: { label: "Tone", knobs: ["cutoff"], params: [{ level: "output", label: "Output" }] },
            output: { label: "Output", knobs: ["drive"], params: [{ key: "drive" }] },
        } },
        "synth:chain_params": [
            { key: "cutoff", name: "Cutoff", type: "int", min: 0, max: 1000, step: 1, unit: "Hz" },
            { key: "drive", name: "Drive", type: "float", min: 0, max: 1, step: 0.01 },
        ],
    };
    const move = createSchwungMoveSimulator({ fixture: {
        slots: [{ synth: "fmsynth", midiFx: ["chord"], fx: ["freeverb"] },
            { synth: "drums" }, { synth: "samples" }, { synth: "vial" }],
        slotParams: [
            { ...tone, "slot:volume": 0.5 },
            { ...tone, "slot:volume": 0.8 },
            tone,
            tone,
        ],
        modules: { synth: [{ id: "fm", name: "FM" }, { id: "sampler", name: "Sampler" }] },
        presets: { synth: [{ index: 0, indexKey: "preset", name: "Warm" },
            { index: 1, indexKey: "preset", name: "Bright" }] },
    } });
    const link = connectSimulators(keyboard, move);
    t.after(async () => { link.close(); await keyboard.close(); });
    const { event, tapPad: pad, tapButton: button } = keyboard;
    const { performance: perf, mixer, choices, transport: presses, losses, parameters } = move.history;
    const cycle = (count) => link.advance(count * 16);
    async function assertNotes(fn, expected) {
        const n = perf.length;
        await fn();
        assert.deepEqual(perf.slice(n), expected);
    }

    await keyboard.arm();
    move.surface.setEnabled(true);
    await cycle(65);
    assert.equal(move.surface.present, true);
    assert.equal(keyboard.panel.transport, 1);
    assert.equal(keyboard.panel.channel, 1);
    assert.equal(keyboard.panel.lcd[0], "fmsynth");
    assert.equal(keyboard.panel.lcd[1], "Test patch");
    assert.match(keyboard.panel.lcd[3], /440 Hz/);
    await event("encoder", 0, 3);
    await cycle(20);
    assert.equal(move.getParam(0, "synth:cutoff"), "455");
    assert.match(keyboard.panel.lcd[3], /455 Hz/);
    await button(B.PARA);
    await cycle(20);
    assert.equal(keyboard.panel.page, 1);
    await event("button", B.SHIFT, 1);
    await button(B.PARA);
    await event("button", B.SHIFT, 0);
    await cycle(20);
    assert.equal(keyboard.panel.page, 0);
    await button(B.PARA);
    await cycle(20);
    assert.equal(keyboard.panel.page, 1);

    /* SEQ PLAY and SEQ REC press Move's transport; play state returns. */
    assert.equal(keyboard.panel.flags, 0);
    await button(B.SEQ_PLAY);
    await cycle(20);
    assert.deepEqual(presses, ["play"]);
    assert.equal(keyboard.panel.flags, 1);
    await button(B.SEQ_RECORD);
    await cycle(10);
    assert.deepEqual(presses, ["play", "record"]);
    await button(B.SEQ_PLAY);
    await cycle(20);
    assert.equal(keyboard.panel.flags, 0);

    /* Octave shift. A note held across a change releases its own pitch. */
    await assertNotes(async () => {
        await button(B.OCTAVE_UP);
        assert.equal(keyboard.panel.octave, 1);
        await event("key", 0, 100);
        await button(B.OCTAVE_DOWN);
        await button(B.OCTAVE_DOWN);
        assert.equal(keyboard.panel.octave, -1);
        await event("key", 0, 0);
        await event("key", 0, 90);
        await event("key", 0, 0);
        for (let i = 0; i < 4; ++i) { await button(B.OCTAVE_DOWN); }
        assert.equal(keyboard.panel.octave, -3);
        await event("button", B.SHIFT, 1);
        await button(B.OCTAVE_UP);
        await event("button", B.SHIFT, 0);
        assert.equal(keyboard.panel.octave, 0);
    }, [[1, 0x90, 60, 100], [1, 0x80, 60, 0], [1, 0x90, 36, 90], [1, 0x80, 36, 0]]);
    assert.match(keyboard.panel.lcd[3], /Drive/);
    move.state.navigation = "custom";
    await cycle(20);
    assert.equal(keyboard.panel.lcd[2], "Custom\x1fNo pages");
    move.state.navigation = "knobs";
    await cycle(20);
    await assertNotes(async () => {
        await event("key", 0, 111);
        await pad(1);
        await cycle(20);
        assert.equal(keyboard.panel.channel, 2);
        await event("key", 0, 0);
    }, [[1, 0x90, 48, 111], [1, 0x80, 48, 0]]);
    assert.equal(keyboard.panel.lcd[0], "drums");
    await pad(7);
    await cycle(20);
    await assertNotes(async () => {
        await event("pad", 0, 90);
        await event("pressure", 0, 65);
        await event("pad", 0, 0);
    }, [[1, 0x91, 36, 90], [1, 0xa1, 36, 65], [1, 0x81, 36, 0]]);
    await event("button", B.SHIFT, 1);
    await pad(5);
    await event("button", B.SHIFT, 0);
    await cycle(20);
    assert.equal(keyboard.panel.mode, 1);
    await pad(9);
    await cycle(20);
    assert.ok(mixer.some((entry) => entry[1] === "slot:muted"));
    const changesBefore = mixer.length;
    await event("fader", 0, 0);
    await cycle(10);
    assert.equal(mixer.length, changesBefore);
    await event("fader", 0, 40);
    await cycle(10);
    assert.equal(mixer.at(-1)[1], "slot:volume");
    await pad(6);
    await cycle(20);
    assert.equal(keyboard.panel.mode, 2);
    await event("encoder", 0, 1);
    await cycle(15);
    assert.equal(keyboard.panel.lcd[3], "Sampler");
    await pad(8);
    await cycle(20);
    assert.deepEqual(choices, [[1, "synth", { id: "sampler", name: "Sampler" }]]);
    await pad(4);
    await cycle(20);

    /* Hold Patch: the project overview, in any mode. */
    const rgb = (r, g, b) => (r << 16) | (g << 8) | b;
    await pad(7);
    await cycle(20);
    assert.equal(keyboard.panel.mode, 3);
    assert.deepEqual(keyboard.panel.pads, Array(16).fill(rgb(1, 10, 1)), "drum pads take the slot colour");
    await event("button", B.PATCH, 1);
    await cycle(40);
    assert.equal(keyboard.panel.flags & 2, 2);
    assert.equal(keyboard.panel.lcd[0], "Project");
    assert.equal(keyboard.panel.lcd[3], "1 fmsynth\x1fTest patch");
    assert.equal(keyboard.panel.lcd[4], "\x1e2 drums\x1fTest patch");
    assert.equal(keyboard.panel.lcd[8], "Chain\x1fNo effects");
    assert.deepEqual(keyboard.panel.pads.slice(0, 4), [rgb(1, 3, 13), rgb(6, 48, 6), rgb(10, 8, 0), rgb(13, 4, 0)]);
    assert.deepEqual(keyboard.panel.pads.slice(4), Array(12).fill(0));
    await assertNotes(() => pad(0), []);
    await cycle(40);
    assert.equal(keyboard.panel.slot, 0);
    assert.equal(keyboard.panel.lcd[3], "\x1e1 fmsynth\x1fTest patch");
    assert.equal(keyboard.panel.lcd[8], "Chain\x1f1 MIDI, 1 FX");
    await event("encoder", 0, 2);
    await cycle(40);
    assert.equal(keyboard.panel.slot, 1);
    await event("button", B.PATCH, 0);
    await cycle(40);
    assert.equal(keyboard.panel.flags & 2, 0);
    assert.equal(keyboard.panel.mode, 3, "choosing a slot is not a tap");
    await event("button", B.PATCH, 1);
    await link.advance(500);
    await event("button", B.PATCH, 0);
    await cycle(20);
    assert.equal(keyboard.panel.mode, 3, "a long hold is not a tap");
    await button(B.PATCH);
    await cycle(40);
    assert.equal(keyboard.panel.mode, 0, "a tap returns to Instrument");
    assert.equal(keyboard.panel.pads[1], rgb(6, 48, 6));
    assert.equal(keyboard.panel.pads[4], rgb(40, 40, 40));
    move.state.setId = "bravo";
    move.state.slots[1].synth = "samples";
    move.state.slotParams[1]["synth:cutoff"] = 700;
    await cycle(20);
    assert.match(keyboard.panel.lcd[3], /700 Hz/);
    assert.equal(keyboard.panel.lcd[0], "samples");

    await event("key", 1, 101);
    await keyboard.setOutputBlocked(true);
    await event("key", 1, 0);
    await keyboard.setOutputBlocked(false);
    await assertNotes(() => cycle(3), [[1, 0x81, 49, 0]]);
    await event("key", 2, 99);
    await link.setPort(null);
    move.output.blocked = true;
    await cycle(180);
    assert.equal(move.surface.present, false);
    assert.ok(losses[0].includes(2));
    assert.equal(keyboard.panel.transport, 0);

    move.output.blocked = false;
    let droppedText = false;
    move.output.drop = ({ op, payload }) => {
        if (op !== O.TEXT || payload[1] !== 0 || droppedText) return false;
        droppedText = true;
        return true;
    };
    await link.setPort(SMK37_PORT.BLE);
    await cycle(70);
    assert.equal(move.surface.present, true);
    assert.equal(keyboard.panel.transport, 2);
    assert.ok(droppedText);
    assert.equal(keyboard.panel.lcd[0], "", "the first module name frame was lost");
    await cycle(150);
    assert.equal(keyboard.panel.lcd[0], "samples", "periodic feedback recovers the lost frame");
    await assertNotes(async () => { await event("key", 3, 90); await event("key", 3, 0); },
        [[2, 0x91, 51, 90], [2, 0x81, 51, 0]]);

    const beforeMalformed = parameters.length;
    let session;
    move.output.drop = (message) => { session = message.session; return false; };
    await cycle(65);
    const malformed = smkMessage(O.TURN, session, [0, 69]);
    malformed[malformed.length - 2] ^= 7;
    move.receiveMidi(SMK37_PORT.BLE, malformed);
    const fragmented = smkMessage(O.TURN, session, [0, 69]);
    move.surface.feedMidi([...fragmented.slice(0, 2), 0xf8]);
    move.surface.feedMidi(fragmented.slice(2, 5));
    move.elapse(150);
    for (let i = 5; i < fragmented.length; i += 3) {
        move.surface.feedMidi(fragmented.slice(i, i + 3));
    }
    await cycle(10);
    assert.equal(parameters.length, beforeMalformed);

    move.surface.feedMidi([...fragmented.slice(0, 2), 0xf8]);
    for (let i = 2; i < fragmented.length; i += 3) {
        move.surface.feedMidi(fragmented.slice(i, i + 3));
    }
    await cycle(20);
    assert.ok(Number(move.getParam(1, "synth:cutoff")) > 700, "the same frame works without a timeout");
});
