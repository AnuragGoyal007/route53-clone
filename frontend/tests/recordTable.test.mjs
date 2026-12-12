import test from "node:test";
import assert from "node:assert/strict";
import {
    defaults, filterAndSort, normalizePreferences, preferenceKey,
    readPreferences, recordPage, recordSelection,
} from "../lib/recordTable.ts";

const address = { name: "www.example.com", type: "A", values: ["192.0.2.1", "192.0.2.2"], ttl: 60 };
const text = { name: "info.example.com", type: "TXT", values: ["first", "SecondValue"], ttl: 300 };
const system = { name: "example.com", type: "SOA", values: ["ns.example.com"], ttl: 900, is_protected: true };
const rows = [text, system, address];

function filter(...tokens) {
    return filterAndSort(rows, { tokens, operation: "and" }, "name", false);
}

test("type selection is exact, case insensitive and includes system records", () => {
    for (const record of rows) {
        assert.deepEqual(filter({ propertyKey: "type", operator: "=", value: record.type.toLowerCase() }), [record]);
    }
});

test("free text matches names and secondary values", () => {
    assert.deepEqual(filter({ operator: ":", value: "WWW" }), [address]);
    assert.deepEqual(filter({ operator: ":", value: "secondvalue" }), [text]);
});

test("multi-value equality and exclusion work with simultaneous conditions", () => {
    const token = { propertyKey: "values", operator: "=", value: "192.0.2.2" };
    assert.deepEqual(filter(token, { propertyKey: "ttl", operator: "<", value: "100" }), [address]);
    assert.deepEqual(filter({ ...token, operator: "!=" }), [system, text]);
    assert.deepEqual(filter(token, { propertyKey: "name", operator: ":", value: "info" }), []);
});

test("TTL ordering is numeric before pagination, and final-page deletion clamps the page", () => {
    const sorted = filterAndSort(rows, { operation: "and", tokens: [] }, "ttl", false);
    assert.deepEqual(sorted.map(row => row.ttl), [60, 300, 900]);
    assert.deepEqual(recordPage(sorted, 2, 2).visibleRecords, [system]);
    assert.equal(recordPage(sorted.slice(0, 2), 2, 2).currentPage, 1);
    assert.equal(recordPage([], 3, 10).pagesCount, 1);
});

test("preferences restore valid choices and recover from corrupt or outdated storage", t => {
    const saved = { ...defaults, pageSize: 50, contentDensity: "compact", wrapLines: false };
    let raw = JSON.stringify(saved);
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: { getItem: key => key === preferenceKey ? raw : null },
    });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, "localStorage", original);
        else delete globalThis.localStorage;
    });
    assert.deepEqual(readPreferences(), saved);
    raw = "{";
    assert.deepEqual(readPreferences(), defaults);
    assert.deepEqual(normalizePreferences({ contentDisplay: [null] }), defaults);
    assert.deepEqual(normalizePreferences({ ...saved, custom: true }), defaults);
    const hidden = defaults.contentDisplay.map(item => ({ ...item, visible: false }));
    const restored = normalizePreferences({ contentDisplay: hidden });
    assert.deepEqual(restored.contentDisplay.filter(item => item.visible).map(item => item.id), ["name", "type", "values"]);
});

test("selection excludes hidden and stale rows, and flags mixed protected selections", () => {
    const mixed = recordSelection(rows, [address, system]);
    assert.equal(mixed.hasProtectedRecords, true);
    assert.equal(mixed.selectedRecord, undefined);
    assert.equal(recordSelection([text], [address]).selectedItems.length, 0);
    assert.equal(recordSelection([{ ...address }], [address]).selectedItems.length, 0);
    assert.equal(recordSelection(rows, [address]).selectedRecord, address);
});
