#!/usr/bin/env node
/* SPDX-License-Identifier: MIT */
/* Render README previews: drive a demo project through the SMK37 firmware
 * core and the Schwung surface, then paint each panel state with the
 * firmware's LCD code (tests/lcd-render.c). Run via scripts/render-previews.sh. */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { createSmk37Simulator, SMK37_BUTTON as B } from "../tests/simulators/smk37.mjs";
import { connectSimulators, createSchwungMoveSimulator } from "../tests/simulators/schwung-move.mjs";

const renderer = process.env.LCD_RENDER;
const out = process.argv[2] || "docs/previews";
if (!renderer) throw new Error("Run via scripts/render-previews.sh");
mkdirSync(out, { recursive: true });

/* A demo set built from real Schwung module names. Values are illustrative. */
const param = (key, name, min, max, unit, extra = {}) =>
    ({ key, name, type: "float", min, max, step: (max - min) / 100, unit, ...extra });
const obxd = {
    "synth:name": "OB-Xd",
    "synth:preset_name": "Brass Pad",
    "synth:ui_hierarchy": { levels: {
        root: { label: "Filter", knobs: ["cutoff", "resonance", "env_amount", "keytrack",
            "attack", "decay", "sustain", "release"],
        params: [{ level: "osc", label: "Oscillators" }, { level: "amp", label: "Amp" }] },
        osc: { label: "Oscillators", knobs: ["osc1_saw", "osc2_detune"], params: [{ key: "osc1_saw" }] },
        amp: { label: "Amp", knobs: ["volume"], params: [{ key: "volume" }] },
    } },
    "synth:chain_params": [
        param("cutoff", "Cutoff", 20, 20000, "Hz"),
        param("resonance", "Resonance", 0, 100, "%"),
        param("env_amount", "Env Amount", 0, 100, "%"),
        param("keytrack", "Keytrack", 0, 100, "%"),
        param("attack", "Attack", 0, 2000, "ms"),
        param("decay", "Decay", 0, 2000, "ms"),
        param("sustain", "Sustain", 0, 100, "%"),
        param("release", "Release", 0, 4000, "ms"),
        param("osc1_saw", "Osc 1 Saw", 0, 100, "%"),
        param("osc2_detune", "Osc 2 Det", -50, 50, "st"),
        param("volume", "Volume", -60, 6, "dB"),
    ],
    "synth:cutoff": 1250, "synth:resonance": 35, "synth:env_amount": 60, "synth:keytrack": 50,
    "synth:attack": 12, "synth:decay": 640, "synth:sustain": 70, "synth:release": 900,
    "slot:volume": 0.8, "slot:pan": -0.2, "buses:main_send1": 32,
};
const drumKit = {
    "synth:ui_hierarchy": { levels: { root: { label: "Kit",
        knobs: ["kick_tune", "kick_decay", "snare_tone", "snare_snap", "hat_decay", "hat_open", "clap", "drive"] } } },
    "synth:chain_params": [
        param("kick_tune", "Kick Tune", -12, 12, "st"), param("kick_decay", "Kick Decay", 0, 2000, "ms"),
        param("snare_tone", "Snare Tone", 0, 100, "%"), param("snare_snap", "Snare Snap", 0, 100, "%"),
        param("hat_decay", "Hat Decay", 0, 1000, "ms"), param("hat_open", "Hat Open", 0, 100, "%"),
        param("clap", "Clap Level", -60, 6, "dB"), param("drive", "Drive", 0, 100, "%"),
    ],
    "synth:kick_tune": -2, "synth:kick_decay": 820, "synth:snare_tone": 45, "synth:snare_snap": 70,
    "synth:hat_decay": 120, "synth:hat_open": 30, "synth:clap": -6, "synth:drive": 25,
};
const fixture = {
    slots: [
        { synth: "obxd", midiFx: ["superarp"], fx: ["cloudseed", "tape-echo2"] },
        { synth: "mrdrums", fx: ["ottx"] },
        { synth: "dexed" },
        {},
    ],
    slotParams: [
        obxd,
        { "synth:name": "MrDrums", "synth:preset_name": "808 Kit", "slot:volume": 1, "slot:soloed": 1,
            "buses:main_send1": 20, ...drumKit },
        { "synth:name": "Dexed", "synth:preset_name": "E.PIANO 1", "slot:volume": 0.6, "slot:muted": 1,
            "buses:main_send2": 51 },
        {},
    ],
    modules: { synth: ["OB-Xd", "Dexed", "Surge XT", "Braids", "Plaits", "MrDrums", "Mini-JV"]
        .map((name) => ({ id: name.toLowerCase(), name })) },
};

const keyboard = createSmk37Simulator();
const move = createSchwungMoveSimulator({ fixture });
const link = connectSimulators(keyboard, move);

const hex = (s) => Buffer.from(s, "latin1").toString("hex") || "-";
function lcdPixels(panel) {
    const head = ["transport", "slot", "mode", "page", "pages", "muted", "soloed", "channel", "flags", "octave"]
        .map((k) => panel[k]).join(" ");
    return execFileSync(renderer, { input: head + "\n" + panel.lcd.map(hex).join("\n") + "\n" });
}

/* The LCD at 2x over a strip of the 16 pads (1-8 top row, 9-16 bottom).
 * Pad colours are 6-bit LED levels; a square root approximates how bright
 * low LED levels look. */
function png(panel) {
    const scale = 2, margin = 24, padW = 52, padH = 36, gap = 8;
    const W = 240 * scale + margin * 2;
    const padTop = margin + 240 * scale + margin;
    const H = padTop + padH * 2 + gap + margin;
    const img = Buffer.alloc(W * H * 3);
    const put = (x, y, [r, g, b]) => { const i = (y * W + x) * 3; img[i] = r; img[i + 1] = g; img[i + 2] = b; };
    const rect = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, c); };
    rect(0, 0, W, H, [17, 18, 21]);
    rect(margin - 2, margin - 2, 240 * scale + 4, 240 * scale + 4, [44, 46, 51]);
    const lcd = lcdPixels(panel);
    for (let y = 0; y < 240; y++) for (let x = 0; x < 240; x++) {
        const v = lcd.readUInt16LE((y * 240 + x) * 2);
        const c = [(v >> 11) * 255 / 31, ((v >> 5) & 63) * 255 / 63, (v & 31) * 255 / 31].map(Math.round);
        rect(margin + x * scale, margin + y * scale, scale, scale, c);
    }
    const left = (W - (padW * 8 + gap * 7)) / 2;
    panel.pads.forEach((rgb, i) => {
        const level = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
        const lit = level.some(Boolean);
        const c = lit ? level.map((v) => Math.round(255 * Math.sqrt(Math.min(v, 63) / 63))) : [34, 35, 39];
        rect(left + (i % 8) * (padW + gap), padTop + Math.floor(i / 8) * (padH + gap), padW, padH, c);
    });
    const raw = Buffer.alloc((W * 3 + 1) * H);
    for (let y = 0; y < H; y++) img.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
    const chunk = (type, data) => {
        const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
        const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
        const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
        return Buffer.concat([len, body, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr),
        chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

async function shot(name) {
    await link.advance(800);
    writeFileSync(join(out, name + ".png"), png(keyboard.panel));
    console.log("wrote " + join(out, name + ".png"));
}

try {
    await keyboard.arm();
    move.surface.setEnabled(true);
    await link.advance(1200);

    move.state.playing = true;
    await keyboard.tapButton(B.OCTAVE_UP);
    await shot("instrument");

    await keyboard.button(B.PATCH, true);
    await shot("overview");
    await keyboard.button(B.PATCH, false);

    await keyboard.tapPad(5);
    await shot("mixer");

    await keyboard.tapPad(6);
    await link.advance(200);
    await keyboard.event("encoder", 0, 2);
    await shot("browser");

    await keyboard.tapPad(1);
    await keyboard.tapPad(7);
    await shot("drums");
} finally {
    link.close();
    await keyboard.close();
}
