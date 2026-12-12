import test from "node:test";
import assert from "node:assert/strict";
import { domainError, zonePath } from "../lib/hostedZone.ts";

test("zone creation accepts a trailing dot, mixed case and valid label boundaries", () => {
    for (const name of [" Example.COM. ", "internal", "a-b.test", "a".repeat(63)]) {
        assert.equal(domainError(name), "");
    }
});

test("zone creation rejects malformed names before submitting", () => {
    for (const name of ["", ".", "-abc", "a-.com", "a..b", "a_b", "a".repeat(64),
        Array(4).fill("a".repeat(63)).join(".")]) {
        assert.ok(domainError(name));
    }
});

test("the created zone ID selects the details route", () => {
    assert.equal(zonePath("Z123"), "/hosted-zones/Z123");
});
