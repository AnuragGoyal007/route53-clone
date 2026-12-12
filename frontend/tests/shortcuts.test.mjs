import assert from "node:assert/strict";
import test from "node:test";
import { dispatchShortcut, matchShortcut } from "../lib/shortcuts.ts";
import { canEditRecord } from "../lib/recordEditor.ts";
import { recordSelection } from "../lib/recordTable.ts";

function key(value, overrides = {}) {
    return {
        key: value, shiftKey: value !== "Escape", getModifierState: () => false,
        composedPath: () => [], defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
        ...overrides,
    };
}

function run(value, options = {}, overrides = {}) {
    const calls = [];
    const record = name => () => calls.push(name);
    const event = key(value, overrides);
    dispatchShortcut(event, {
        enabled: true, dirty: false, overlayOpen: () => false,
        theme: record("theme"), help: record("help"), ...options,
    });
    return { calls, handled: event.defaultPrevented };
}

test("only mapped shortcuts match, leaving browser and OS combinations alone", () => {
    for (const [letter, action] of Object.entries({
        N: "create", E: "edit", R: "refresh", S: "search", D: "theme", "?": "help",
    })) assert.equal(matchShortcut(key(letter)), action);
    for (const value of ["n", "/", "e", "d", "Delete", "Backspace"]) {
        assert.equal(matchShortcut(key(value, { shiftKey: false })), undefined);
    }
    for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
        assert.equal(matchShortcut(key("R", { [modifier]: true })), undefined);
    }
    assert.equal(matchShortcut(key("?", { getModifierState: () => true })), undefined);
});

test("dispatch uses only active table callbacks and claims only handled actions", () => {
    const calls = [];
    for (const page of ["zones", "records"]) {
        const table = { busy: false };
        for (const [letter, action] of Object.entries({ N: "create", E: "edit", R: "refresh", S: "search" })) {
            table[action] = () => calls.push(page + action);
            assert.equal(run(letter).handled, false);
            assert.equal(run(letter, { table }).handled, true);
            assert.deepEqual(calls.splice(0), [page + action]);
        }
    }
    assert.deepEqual(run("?").calls, ["help"]);
    assert.deepEqual(run("D").calls, ["theme"]);
});

test("no edit for empty, stale, multiple or protected selections", () => {
    const a = { type: "A" }, ns = { type: "NS", is_protected: true }, soa = { type: "SOA" };
    for (const selection of [[], [{ ...a }], [a, ns], [ns], [soa]]) {
        const { selectedRecord } = recordSelection([a, ns, soa], selection);
        const edit = canEditRecord(selectedRecord) ? () => assert.fail("invalid edit") : undefined;
        assert.equal(run("E", { table: { edit } }).handled, false);
    }
    assert.ok(canEditRecord(a));
    assert.ok(canEditRecord({ type: "NS", is_protected: false }));
});

test("typing and nested editable controls keep their keystrokes", t => {
    class ElementStub {
        constructor(selector) { this.selector = selector; }
        closest(selectors) { return selectors.split(",").includes(this.selector) ? this : null; }
    }
    const original = Object.getOwnPropertyDescriptor(globalThis, "Element");
    Object.defineProperty(globalThis, "Element", { configurable: true, value: ElementStub });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, "Element", original);
        else delete globalThis.Element;
    });
    for (const selector of ["input", "textarea", "select", "[contenteditable]:not([contenteditable=false])",
        '[role="textbox"]', '[role="combobox"]', '[role="searchbox"]', '[role="menu"]', '[role="dialog"]']) {
        const path = [new ElementStub("span"), new ElementStub(selector)];
        assert.equal(run("?", {}, { composedPath: () => path }).handled, false);
    }
});

test("ignore held, composing, consumed, disabled, pending and overlay events", () => {
    for (const flags of [{ repeat: true }, { isComposing: true }, { keyCode: 229 }, { defaultPrevented: true }]) {
        assert.deepEqual(run("D", {}, flags).calls, []);
    }
    for (const context of [{ enabled: false }, { table: { busy: true } }, { overlayOpen: () => true }]) {
        assert.deepEqual(run("?", context), { calls: [], handled: false });
    }
});

test("dirty edits block table commands and Escape delegates to existing confirmation", () => {
    let closes = 0;
    const table = { create: () => assert.fail("lost draft"), closeEditor: () => closes++ };
    assert.equal(run("N", { table, dirty: true }).handled, false);
    assert.equal(run("N", { table }).handled, false);
    assert.equal(run("Escape", { table, dirty: true, overlayOpen: () => true }).handled, false);
    assert.equal(run("Escape").handled, false);
    assert.equal(run("Escape", { table, dirty: true }).handled, true);
    assert.equal(closes, 1);
});
