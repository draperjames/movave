/* SPDX-License-Identifier: MIT */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../upstream/smk37_open/sdk/WebUpdate.js";

const page = readFileSync(process.argv[2], "utf8");
const match = /^const FM1_PACKAGE = (.*);$/m.exec(page);
assert.ok(match, "integrated firmware payload missing");
const meta = JSON.parse(match[1]);
const candidate = await globalThis.FM1Web.prepare(meta);
const stock = await globalThis.FM1Web.prepare(meta.stock);
assert.equal(candidate.model, stock.model);
assert.equal(candidate.family, stock.family);
assert.equal(candidate.release_version, "V03");
assert.equal(stock.release_version, "V16");
assert.equal(meta.hardware_validated, false);
const sim = /^const FM1_SIMULATOR = (.*);$/m.exec(page);
assert.ok(sim);
await WebAssembly.compile(Buffer.from(JSON.parse(sim[1]).data, "base64"));
console.log(`PASS official workbench package preflight for ${candidate.product} and ${stock.product}`);
