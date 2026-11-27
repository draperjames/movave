/* SPDX-License-Identifier: MIT */
import { createSmk37Surface } from "../../upstream/schwung/src/shared/smk37_surface.mjs";
import { parseSmkBody } from "../../upstream/schwung/src/shared/smk37_protocol.mjs";
import { ATOMIC_MAX_PACKETS } from "../../upstream/schwung/src/shared/surface_core.mjs";
import { createController as createPageController } from "../../upstream/schwung/src/shared/param_pages/page_controller.mjs";
import { SMK37_PORT } from "./smk37.mjs";

function unpackSysex(packets) {
    if (packets.length % 4 || packets.length > 4 * ATOMIC_MAX_PACKETS) {
        throw new Error("Invalid USB-MIDI packet count");
    }
    const bytes = [];
    for (let i = 0; i < packets.length; i += 4) {
        const cin = packets[i] & 0x0f;
        if (cin < 4 || cin > 7) throw new Error(`Unexpected USB-MIDI code index: ${cin}`);
        const length = cin === 4 ? 3 : cin - 4;
        bytes.push(...packets.slice(i + 1, i + 1 + length));
    }
    return bytes;
}

export function createSchwungMoveSimulator({ fixture = {}, io = {} } = {}) {
    const state = {
        setId: "test-set",
        navigation: "knobs",
        focus: null,
        playing: false,
        slots: Array.from({ length: 4 }, () => ({})),
        controls: { surface: { pages: [] } },
        modules: {},
        presets: {},
        ...structuredClone(fixture),
    };
    state.slotParams = Array.from({ length: 4 }, (_, slot) => ({
        "slot:receive_channel": slot + 1,
        "slot:volume": 1,
        "slot:muted": 0,
        "slot:soloed": 0,
        "slot:pan": 0,
        "buses:main_send1": 0,
        "buses:main_send2": 0,
        ...state.slotParams?.[slot],
    }));
    const history = { parameters: [], mixer: [], choices: [], transport: [], losses: [], performance: [] };
    const output = { blocked: false, drop: null };
    const wire = [];
    let time = 0;

    function getParam(slot, key) {
        const value = state.slotParams[slot]?.[key];
        if (value == null) return null;
        if (typeof value === "object") return JSON.stringify(value);
        return String(value);
    }

    function setParam(slot, key, value) {
        state.slotParams[slot][key] = value;
        surface.noteParamWrite(slot, key, value);
    }

    function channelOf(slot) {
        const channels = state.slotParams.map((_, i) => {
            const value = getParam(i, "slot:receive_channel");
            return value == null || value === "" ? -1 : Number(value);
        });
        const channel = channels[slot];
        return channel >= 1 && channel <= 16 && !channels.includes(-1) &&
            !channels.includes(0) && channels.filter((candidate) => candidate === channel).length === 1
            ? channel : 0;
    }

    const surface = createSmk37Surface({
        chainOf: () => ({ slots: state.slots }),
        followFocusOf: () => state.focus,
        setId: () => state.setId,
        navigationOf: () => state.navigation,
        controls: () => state.controls,
        targets: {},
        channelOf,
        info(slot, component) {
            const chain = state.slots[slot];
            let name = chain?.synth;
            if (component.startsWith("midi_fx")) name = chain?.midiFx?.[Number(component.slice(7)) - 1];
            else if (component.startsWith("fx")) name = chain?.fx?.[Number(component.slice(2)) - 1];
            return {
                name: getParam(slot, component + ":name") ?? name ?? "",
                preset: getParam(slot, component + ":preset_name") ?? "",
            };
        },
        catalog: (_slot, component, presets) => (presets ? state.presets : state.modules)[component] ?? [],
        makeController: (focus) => createPageController({
            now: () => time,
            getParam: (key) => getParam(focus.slot, key),
            setParam(key, value) {
                state.slotParams[focus.slot][key] = value;
                history.parameters.push([focus.slot, key, value]);
                return true;
            },
        }),
        mixer: {
            getSlot: getParam,
            setSlot(slot, key, value) {
                state.slotParams[slot][key] = value;
                history.mixer.push([slot, key, value]);
                return true;
            },
        },
        ...io,
        choose(slot, component, item) {
            history.choices.push([slot, component, structuredClone(item)]);
            return io.choose ? io.choose(slot, component, item) : "Load requested";
        },
        transport(which) {
            history.transport.push(which);
            if (io.transport) return io.transport(which);
            if (which === "play") state.playing = !state.playing;
            return true;
        },
        playing: io.playing ?? (() => state.playing),
        onLoss(channels) {
            history.losses.push([...channels]);
            io.onLoss?.(channels);
        },
        now: () => time,
        send(packets) {
            if (output.blocked) return false;
            const bytes = unpackSysex(packets);
            const message = parseSmkBody(bytes.slice(1, -1));
            if (!message || bytes[0] !== 0xf0 || bytes.at(-1) !== 0xf7) {
                throw new Error("Schwung sent invalid SMK37 SysEx");
            }
            if (!output.drop?.(message)) wire.push(bytes);
            return true;
        },
    });

    function elapse(ms) {
        if (!Number.isSafeInteger(ms) || ms < 0) throw new RangeError("Invalid Move time step");
        time += ms;
    }

    return {
        state,
        history,
        output,
        surface,
        get time() { return time; },
        getParam,
        setParam,
        elapse,
        tick(ms = 0) {
            elapse(ms);
            surface.tick();
        },
        drainMidi: () => wire.splice(0),
        receiveMidi(port, bytes) {
            if (bytes[0] !== 0xf0) {
                history.performance.push([port, ...bytes]);
                return;
            }
            // The Move callback delivers up to three raw bytes at a time.
            for (let i = 0; i < bytes.length; i += 3) surface.feedMidi(bytes.slice(i, i + 3));
        },
    };
}

export function connectSimulators(keyboard, move) {
    let port = SMK37_PORT.USB;
    const unsubscribe = keyboard.onMidi((source, bytes) => {
        if (port === source) move.receiveMidi(source, bytes);
    });
    return {
        async setPort(nextPort) {
            await keyboard.setReadyPorts(...(nextPort == null ? [] : [nextPort]));
            port = nextPort;
            move.drainMidi();
        },
        async advance(ms, tickMs = 16) {
            if (!Number.isSafeInteger(ms) || ms < 0 || !Number.isSafeInteger(tickMs) || tickMs < 1) {
                throw new RangeError("Invalid loopback duration or tick interval");
            }
            for (let elapsed = 0; elapsed < ms;) {
                const step = Math.min(tickMs, ms - elapsed);
                move.tick(step);
                const frames = move.drainMidi();
                if (port != null) {
                    for (const frame of frames) await keyboard.receiveMidi(port, frame);
                }
                await keyboard.tick(step);
                elapsed += step;
            }
        },
        close: unsubscribe,
    };
}
