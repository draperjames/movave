/* SPDX-License-Identifier: MIT */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { createSmk37Surface } from "../upstream/schwung/src/shared/smk37_surface.mjs";
import { SMK_OP as O, parseSmkBody, smkMessage } from "../upstream/schwung/src/shared/smk37_protocol.mjs";

const input = { button: 0, key: 1, pressure: 2, pad: 3, encoder: 4, pedal: 6, fader: 7 };
const child = spawn(process.argv[2], [], { stdio: ["pipe", "pipe", "inherit"] });
const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
let ms = 100;
let lcd;
let source = 1;
let setId = "alpha";
let blocked = false;
let droppedText = false;
let dropNoise = false;
const hostWire = [];
const perf = [];
const writes = [];
const losses = [];
const presses = [];
let moveIsPlaying = false;
const volumes = [0.5, 0.8, 1, 1];
const chain = [{ synth: "fmsynth", midiFx: ["chord"], fx: ["freeverb"] },
    { synth: "drums" }, { synth: "samples" }, { synth: "vial" }];
const pages = [
    { name: "Tone", kind: "knobs", keys: ["cutoff"] },
    { name: "Output", kind: "knobs", keys: ["drive"] },
];
let profile = "knobs";
const values = { cutoff: 440, drive: 0.5 };
let loads = 0;

const host = createSmk37Surface({
    now: () => ms,
    chainOf: () => ({ slots: chain }),
    setId: () => setId,
    navigationOf: () => profile,
    send(packets) {
        const wire = [];
        for (let i = 0; i < packets.length; i += 4) {
            const n = Math.min(3, packets[i] >= 5 ? packets[i] - 4 : 3);
            wire.push(...packets.slice(i + 1, i + 1 + n));
        }
        assert.ok(packets.length <= 48);
        const { op } = parseSmkBody(wire.slice(1, -1));
        if (blocked) return false;
        if (dropNoise && op === O.TEXT && !droppedText) { droppedText = true; return true; }
        hostWire.push(wire);
        return true;
    },
    channelOf: (slot) => slot + 1,
    info: (slot, component) => ({ name: component === "synth" ? chain[slot].synth : component,
        preset: "Test patch" }),
    catalog: (_slot, _component, presets) => (presets ? ["Warm", "Bright"] : ["FM", "Sampler"])
        .map((name) => ({ name })),
    choose: (slot, component, item) => { writes.push([slot, component, item.name]); return "Load requested"; },
    controls: () => ({ surface: { pages: [] } }),
    targets: {},
    mixer: {
        getSlot: (s, key) => key === "slot:volume" ? volumes[s] : 0,
        setSlot(s, k, v) { writes.push([s, k, v]); if (k === "slot:volume") volumes[s] = +v; return true; },
    },
    makeController(focus) {
        return {
            state: { values },
            pages: [],
            pageIndex: 0,
            metaIndex: { getOrGuess: (key) => ({ label: key, min: 0, max: 1000, step: 1, unit: key === "cutoff" ? "Hz" : "" }) },
            load() { ++loads; this.pages = pages; this.pageIndex = 0; },
            tick() {},
            goToPage(i) { this.pageIndex = i; },
            onKnobTurn(_i, delta) { const key = pages[this.pageIndex].keys[0]; values[key] += delta;
                writes.push([focus.slot, focus.component, key, delta]); },
        };
    },
    transport(which) {
        presses.push(which);
        if (which === "play") moveIsPlaying = !moveIsPlaying;
        return true;
    },
    playing: () => moveIsPlaying,
    onLoss: (channels) => losses.push([...channels]),
});

function feed(bytes) {
    for (let i = 0; i < bytes.length; i += 3) host.feedMidi(bytes.slice(i, i + 3));
}

async function command(...args) {
    child.stdin.write(args.join(" ") + "\n");
    const next = await lines.next();
    assert.ok(!next.done, "controller exited prematurely");
    const result = JSON.parse(next.value);
    if (result.state) lcd = result.state;
    for (const [port, ...data] of result.midi) {
        if (data[0] === 0xf0) { if (port === source) feed(data); }
        else perf.push([port, ...data]);
    }
}

async function cycle(count, period = 16) {
    for (let i = 0; i < count; ++i) {
        ms += period;
        host.tick();
        for (const bytes of hostWire.splice(0)) await command("input", source, bytes.length, ...bytes);
        await command("advance", period);
    }
}

async function event(type, id, value) { await command("event", input[type], id, value); }
async function pad(i) { await event("pad", i, 96); await event("pad", i, 0); }
async function assertNotes(fn, expected) {
    const n = perf.length;
    await fn();
    assert.deepEqual(perf.slice(n), expected);
}

try {
    await command("arm", 1);
    host.setEnabled(true);
    await cycle(65);
    assert.equal(host.present, true);
    assert.equal(lcd.transport, 1);
    assert.equal(lcd.channel, 1);
    assert.equal(lcd.lcd[0], "fmsynth");
    assert.equal(lcd.lcd[1], "Test patch");
    assert.match(lcd.lcd[3], /440 Hz/);
    await event("encoder", 0, 3);
    await cycle(20);
    assert.equal(values.cutoff, 443);
    assert.match(lcd.lcd[3], /443 Hz/);
    await event("button", 13, 1);
    await event("button", 13, 0);
    await cycle(20);
    assert.equal(lcd.page, 1);
    await event("button", 0, 1);
    await event("button", 13, 1);
    await event("button", 13, 0);
    await event("button", 0, 0);
    await cycle(20);
    assert.equal(lcd.page, 0);
    await event("button", 13, 1);
    await event("button", 13, 0);
    await cycle(20);
    assert.equal(lcd.page, 1);

    /* SEQ PLAY and SEQ REC press Move's transport; play state returns. */
    assert.equal(lcd.flags, 0);
    await event("button", 16, 1);
    await event("button", 16, 0);
    await cycle(20);
    assert.deepEqual(presses, ["play"]);
    assert.equal(lcd.flags, 1);
    await event("button", 17, 1);
    await event("button", 17, 0);
    await cycle(10);
    assert.deepEqual(presses, ["play", "record"]);
    await event("button", 16, 1);
    await event("button", 16, 0);
    await cycle(20);
    assert.equal(lcd.flags, 0);

    /* Octave shift. A note held across a change releases its own pitch. */
    await assertNotes(async () => {
        await event("button", 5, 1);
        await event("button", 5, 0);
        assert.equal(lcd.octave, 1);
        await event("key", 0, 100);
        await event("button", 4, 1);
        await event("button", 4, 0);
        await event("button", 4, 1);
        await event("button", 4, 0);
        assert.equal(lcd.octave, -1);
        await event("key", 0, 0);
        await event("key", 0, 90);
        await event("key", 0, 0);
        for (let i = 0; i < 4; ++i) { await event("button", 4, 1); await event("button", 4, 0); }
        assert.equal(lcd.octave, -3);
        await event("button", 0, 1);
        await event("button", 5, 1);
        await event("button", 5, 0);
        await event("button", 0, 0);
        assert.equal(lcd.octave, 0);
    }, [[1, 0x90, 60, 100], [1, 0x80, 60, 0], [1, 0x90, 36, 90], [1, 0x80, 36, 0]]);
    assert.match(lcd.lcd[3], /drive/);
    profile = "custom";
    await cycle(20);
    assert.equal(lcd.lcd[2], "Custom\x1fNo pages");
    profile = "knobs";
    await cycle(20);
    await assertNotes(async () => {
        await event("key", 0, 111);
        await pad(1);
        await cycle(20);
        assert.equal(lcd.channel, 2);
        await event("key", 0, 0);
    }, [[1, 0x90, 48, 111], [1, 0x80, 48, 0]]);
    assert.equal(lcd.lcd[0], "drums");
    await pad(7);
    await cycle(20);
    await assertNotes(async () => {
        await event("pad", 0, 90);
        await event("pressure", 0, 65);
        await event("pad", 0, 0);
    }, [[1, 0x91, 36, 90], [1, 0xa1, 36, 65], [1, 0x81, 36, 0]]);
    await event("button", 0, 1);
    await pad(5);
    await event("button", 0, 0);
    await cycle(20);
    assert.equal(lcd.mode, 1);
    await pad(9);
    await cycle(20);
    assert.ok(writes.some((entry) => entry[1] === "slot:muted"));
    const changesBefore = writes.length;
    await event("fader", 0, 0);
    await cycle(10);
    assert.equal(writes.length, changesBefore);
    await event("fader", 0, 40);
    await cycle(10);
    assert.equal(writes.at(-1)[1], "slot:volume");
    await pad(6);
    await cycle(20);
    assert.equal(lcd.mode, 2);
    await event("encoder", 0, 1);
    await cycle(15);
    assert.equal(lcd.lcd[3], "Sampler");
    await pad(8);
    await cycle(20);
    assert.ok(writes.some((entry) => entry[2] === "Sampler"));
    await pad(4);
    await cycle(20);

    /* Hold Patch: the project overview, in any mode. */
    const rgb = (r, g, b) => (r << 16) | (g << 8) | b;
    await pad(7);
    await cycle(20);
    assert.equal(lcd.mode, 3);
    assert.deepEqual(lcd.pads, Array(16).fill(rgb(1, 10, 1)), "drum pads take the slot colour");
    await event("button", 12, 1);
    await cycle(40);
    assert.equal(lcd.flags & 2, 2);
    assert.equal(lcd.lcd[0], "Project");
    assert.equal(lcd.lcd[3], "1 fmsynth\x1fTest patch");
    assert.equal(lcd.lcd[4], "\x1e2 drums\x1fTest patch");
    assert.equal(lcd.lcd[8], "Chain\x1fNo effects");
    assert.deepEqual(lcd.pads.slice(0, 4), [rgb(1, 3, 13), rgb(6, 48, 6), rgb(10, 8, 0), rgb(13, 4, 0)]);
    assert.deepEqual(lcd.pads.slice(4), Array(12).fill(0));
    await assertNotes(() => pad(0), []);
    await cycle(40);
    assert.equal(lcd.slot, 0);
    assert.equal(lcd.lcd[3], "\x1e1 fmsynth\x1fTest patch");
    assert.equal(lcd.lcd[8], "Chain\x1f1 MIDI, 1 FX");
    await event("encoder", 0, 2);
    await cycle(40);
    assert.equal(lcd.slot, 1);
    await event("button", 12, 0);
    await cycle(40);
    assert.equal(lcd.flags & 2, 0);
    assert.equal(lcd.mode, 3, "choosing a slot is not a tap");
    await event("button", 12, 1);
    await command("wait", 500);
    await event("button", 12, 0);
    await cycle(20);
    assert.equal(lcd.mode, 3, "a long hold is not a tap");
    await event("button", 12, 1);
    await event("button", 12, 0);
    await cycle(40);
    assert.equal(lcd.mode, 0, "a tap returns to Instrument");
    assert.equal(lcd.pads[1], rgb(6, 48, 6));
    assert.equal(lcd.pads[4], rgb(40, 40, 40));
    const beforeSet = loads;
    setId = "bravo";
    chain[1].synth = "samples";
    await cycle(20);
    assert.ok(loads > beforeSet);
    assert.equal(lcd.lcd[0], "samples");

    await event("key", 1, 101);
    await command("blocked", 1);
    await event("key", 1, 0);
    await command("blocked", 0);
    await assertNotes(() => cycle(3), [[1, 0x81, 49, 0]]);
    await event("key", 2, 99);
    await command("ready", 0);
    blocked = true;
    await cycle(180);
    assert.equal(host.present, false);
    assert.ok(losses[0].includes(2));
    assert.equal(lcd.transport, 0);

    source = 2;
    blocked = false;
    dropNoise = true;
    await command("ready", 4);
    await cycle(220);
    assert.equal(host.present, true);
    assert.equal(lcd.transport, 2);
    assert.equal(lcd.lcd[0], "samples");
    assert.ok(droppedText);
    await assertNotes(async () => { await event("key", 3, 90); await event("key", 3, 0); },
        [[2, 0x91, 51, 90], [2, 0x81, 51, 0]]);

    const beforeMalformed = writes.length;
    const malformed = smkMessage(O.TURN, 0, [0, 69]);
    malformed[malformed.length - 2] ^= 7;
    feed(malformed);
    feed([0xf0, 0x7d, 0x53, 0xf8, 0x4d]);
    ms += 150;
    feed([1, 66, 1, 0, 0, 65, 0xf7]);
    await cycle(10);
    assert.equal(writes.length, beforeMalformed);
    console.log("PASS SMK37 C / Schwung JS virtual loopback");
    const width = 50;
    const pairs = lcd.lcd.slice(3).map((cell) => cell.replace("\x1f", "  "));
    const transportedBy = lcd.transport === 2 ? "BLE" : "USB";
    const title = ["SCHWUNG  " + transportedBy + "  SLOT " + (lcd.slot + 1),
        lcd.lcd[0], lcd.lcd[1], lcd.lcd[2].replace("\x1f", " / ")];
    const grid = Array.from({ length: 4 }, (_, i) =>
        pairs[i * 2].padEnd(25) + pairs[i * 2 + 1]);
    const rule = "+" + "-".repeat(width + 2) + "+";
    console.log(rule);
    for (const row of [...title, ...grid, "Page " + (lcd.page + 1) + "/" + lcd.pages]) {
        console.log("| " + row.slice(0, width).padEnd(width) + " |");
    }
    console.log(rule);
} finally {
    child.stdin.end();
}
