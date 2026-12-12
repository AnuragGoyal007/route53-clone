import test from "node:test";
import assert from "node:assert/strict";
import { draftForRecord, hasDraftChanges, recordUpdateFromForm } from "../lib/recordEditor.ts";
import { prepareRecord, recordTypes } from "../lib/recordForm.ts";

const zone = "example.com";
const record = { name: "www.example.com", type: "A", ttl: 0, values: ["192.0.2.1", "192.0.2.2"] };

test("editing preserves multiple values and zero TTL without renaming the record", () => {
    const draft = draftForRecord(record, zone);
    assert.deepEqual(draft, { name: "www", type: "A", ttl: "0", values: record.values.join("\n") });
    const { payload } = prepareRecord(draft);
    assert.deepEqual(recordUpdateFromForm(payload, record.name, zone),
        { type: "A", ttl: 0, values: record.values });
});

test("system records stay protected while delegated NS and other supported types can open", () => {
    for (const type of ["NS", "SOA"]) {
        assert.equal(draftForRecord({ ...record, type, is_protected: true }, zone), null);
    }
    assert.equal(draftForRecord({ ...record, type: "SOA" }, zone), null);
    for (const { value: type } of recordTypes) {
        assert.equal(draftForRecord({ ...record, type }, zone).type, type);
    }
});

test("any changed field requires confirmation until restored", () => {
    const initial = draftForRecord(record, zone);
    for (const [key, value] of Object.entries({ name: "", type: "TXT", ttl: "60", values: "" })) {
        const draft = { ...initial, [key]: value };
        assert.ok(hasDraftChanges(initial, draft));
        assert.equal(hasDraftChanges(initial, { ...draft, [key]: initial[key] }), false);
    }
});
