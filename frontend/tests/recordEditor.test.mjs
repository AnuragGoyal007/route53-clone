import assert from "node:assert/strict";
import test from "node:test";
import { editableRecordName, recordUpdateFromForm } from "../lib/recordEditor.ts";

const zone = "example.com";
const storedName = "www.example.com.example.com";
const fields = { type: "A", values: ["192.0.2.10"], ttl: 600 };

test("a TTL edit preserves a record whose relative name also ends in the zone", () => {
    const name = editableRecordName(storedName, zone);
    assert.equal(name, "www.example.com");
    assert.deepEqual(recordUpdateFromForm({ ...fields, name }, storedName, zone), fields);
});

test("intentional renames, including a rename to the zone apex, are sent", () => {
    for (const name of ["renamed", ""]) {
        const form = { ...fields, name };
        assert.deepEqual(recordUpdateFromForm(form, storedName, zone), form);
    }
});
