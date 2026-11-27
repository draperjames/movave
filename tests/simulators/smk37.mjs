/* SPDX-License-Identifier: MIT */
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

export const SMK37_PORT = Object.freeze({ USB: 1, BLE: 2 });
export const SMK37_BUTTON = Object.freeze({
    SHIFT: 0, FADER_BANK: 1, OCTAVE_DOWN: 4, OCTAVE_UP: 5, PAD_STEP: 7,
    GLOBE: 10, PATCH: 12, PARA: 13, SEQ_PLAY: 16, SEQ_RECORD: 17,
});
const eventKind = Object.freeze({
    button: 0, key: 1, pressure: 2, pad: 3, encoder: 4, pedal: 6, fader: 7,
});

export function createSmk37Simulator({ executable = process.env.SMK37_SIMULATOR } = {}) {
    if (!executable) throw new Error("Run via scripts/simulate.sh or supply an SMK37 simulator executable");
    const child = spawn(executable, [], { stdio: ["pipe", "pipe", "inherit"] });
    const reader = createInterface({ input: child.stdout });
    const lines = reader[Symbol.asyncIterator]();
    const listeners = new Set();
    let childError;
    child.on("error", (error) => { childError = error; });
    // Keep pipe failures available to both the command and close paths.
    child.stdin.on("error", (error) => { childError ??= error; });
    const exited = new Promise((resolve) => child.once("close", (code, signal) => resolve({ code, signal })));
    let queue = Promise.resolve();
    let closing;
    let panel = null;

    function command(verb, ...args) {
        if (closing) throw new Error("SMK37 simulator is closed");
        if (args.some((value) => !Number.isSafeInteger(value))) {
            throw new TypeError("SMK37 commands take integer arguments");
        }
        const result = queue.then(async () => {
            const line = [verb, ...args].join(" ") + "\n";
            await new Promise((resolve, reject) => child.stdin.write(line, (error) => {
                if (error) reject(childError || error);
                else resolve();
            }));
            const next = await lines.next();
            if (next.done) {
                const { code, signal } = await exited;
                throw childError || new Error(`SMK37 simulator exited before replying (${signal || code})`);
            }
            const result = JSON.parse(next.value);
            if (result.state) panel = result.state;
            for (const [port, ...bytes] of result.midi) {
                for (const listen of listeners) listen(port, bytes);
            }
            return result;
        });
        queue = result;
        return result;
    }

    const event = (type, id, value) => {
        if (!Object.hasOwn(eventKind, type)) throw new RangeError(`Unknown SMK37 input: ${type}`);
        return command("event", eventKind[type], id, value);
    };
    const advance = (verb, ms) => {
        if (!Number.isInteger(ms) || ms < 0 || ms > 0xffffffff) {
            throw new RangeError("SMK37 time step must be an unsigned 32-bit integer");
        }
        return command(verb, ms);
    };

    return {
        get panel() { return panel; },
        event,
        button: (id, down) => event("button", id, Number(Boolean(down))),
        tapButton(id) {
            const press = event("button", id, 1);
            const release = event("button", id, 0);
            return Promise.all([press, release]);
        },
        tapPad(id, velocity = 96) {
            const press = event("pad", id, velocity);
            const release = event("pad", id, 0);
            return Promise.all([press, release]);
        },
        arm: (on = true) => command("arm", Number(Boolean(on))),
        tick: (ms = 0) => advance("advance", ms),
        elapse: (ms) => advance("wait", ms),
        setReadyPorts: (...ports) => {
            if (ports.some((port) => !Object.values(SMK37_PORT).includes(port))) {
                throw new RangeError("Unknown SMK37 MIDI port");
            }
            return command("ready", ports.reduce((mask, port) => mask | (1 << port), 0));
        },
        setOutputBlocked: (on) => command("blocked", Number(Boolean(on))),
        receiveMidi(port, bytes) {
            if (bytes.length > 128 || Array.from(bytes).some((byte) =>
                !Number.isInteger(byte) || byte < 0 || byte > 255)) {
                throw new RangeError("Invalid SMK37 MIDI bytes");
            }
            return command("input", port, bytes.length, ...bytes);
        },
        onMidi(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        close() {
            closing ??= (async () => {
                await queue.catch(() => {}); // A failed command already rejected its caller.
                child.stdin.end();
                const { code, signal } = await exited;
                reader.close();
                listeners.clear();
                if (childError || code !== 0) {
                    throw childError || new Error(`SMK37 simulator failed (${signal || code})`);
                }
            })();
            return closing;
        },
    };
}
