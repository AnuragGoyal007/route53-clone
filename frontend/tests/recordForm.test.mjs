import test from "node:test";
import assert from "node:assert/strict";
import {
    descriptions, initialDraft, prepareRecord, recordSuffix, recordTypes, ttlPresets, valueExamples,
} from "../lib/recordForm.ts";

test("each permitted record type has guidance and a serializable example", () => {
    assert.deepEqual(recordTypes.map(option => option.value),
        ["A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA"]);
    for (const { value } of recordTypes) {
        assert.ok(descriptions[value]);
        const { payload, errors } = prepareRecord({ ...initialDraft, type: value, values: valueExamples[value] });
        assert.deepEqual(errors, {});
        assert.deepEqual(payload.values, [valueExamples[value]]);
    }
});

test("root and multiline input retain API semantics", () => {
    const { payload } = prepareRecord({ ...initialDraft, values: " 192.0.2.1 \r\n\n192.0.2.2 " });
    assert.deepEqual(payload, { name: "", type: "A", values: ["192.0.2.1", "192.0.2.2"], ttl: 300 });
    assert.equal(recordSuffix("", "example.com"), "example.com");
    assert.equal(recordSuffix("www", "example.com"), ".example.com");
    assert.equal(recordSuffix("WWW.Example.com", "example.com"), "");
    assert.equal(recordSuffix("www.example.com.", "example.com"), "");
});

test("blank, excessive and multiple CNAME values are rejected", () => {
    for (const values of [" ", "one.test\ntwo.test", Array(101).fill("a").join("\n")]) {
        assert.ok(prepareRecord({ ...initialDraft, type: "CNAME", values }).errors.values);
    }
});

test("TTL presets, custom values and limits", () => {
    assert.deepEqual(ttlPresets.map(item => item.seconds), [60, 300, 3600, 86400]);
    for (const ttl of ["", "-1", "1.5", "2147483648", "invalid"]) {
        assert.ok(prepareRecord({ ...initialDraft, ttl }).errors.ttl);
    }
    for (const ttl of [0, 127, 2147483647, ...ttlPresets.map(item => item.seconds)]) {
        const result = prepareRecord({ ...initialDraft, ttl: String(ttl), values: "192.0.2.1" });
        assert.deepEqual(result.errors, {});
        assert.equal(result.payload.ttl, ttl);
    }
});
