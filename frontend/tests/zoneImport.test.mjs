import assert from "node:assert/strict";
import test from "node:test";
import { canImport, contentError, maxZoneBytes, readZoneFile } from "../lib/zoneImport.ts";

test("confirmation requires a valid preview with eligible sets and no request in progress", () => {
    const valid = { eligible: 1, errors: [], records: [{ skipped: true }, { error: null }] };
    assert.ok(canImport(valid, false));
    assert.ok(!canImport(null, false));
    assert.ok(!canImport(valid, true));
    assert.ok(!canImport({ ...valid, eligible: 0 }, false));
    assert.ok(!canImport({ ...valid, errors: ["syntax"] }, false));
    assert.ok(!canImport({ ...valid, records: [{ error: "duplicate" }] }, false));
});

test("strict UTF-8 file reading and pasted text limits count bytes", async () => {
    const text = '@ TXT "a ; b"\r\n';
    assert.equal(await readZoneFile(new Blob([text])), text);
    assert.equal(contentError("x".repeat(maxZoneBytes)), "");
    assert.ok(contentError("   "));
    assert.ok(contentError("é".repeat(maxZoneBytes / 2 + 1)));
    await assert.rejects(readZoneFile(new Blob([new Uint8Array([255])])), /UTF-8/);
    await assert.rejects(readZoneFile(new Blob(["x".repeat(maxZoneBytes + 1)])), /256 KiB/);
});
