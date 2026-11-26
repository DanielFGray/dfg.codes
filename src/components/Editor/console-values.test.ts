import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { parseSandboxMessage, reviveWire, serializeValues } from "./console-values";

function greet() {}

function expectObject(x: unknown): object {
  if (typeof x !== "object" || x === null) throw new Error("expected an object");
  return x;
}

// What ObjectInspector shows as the type label.
function constructorName(x: unknown): unknown {
  const ctor: unknown = Reflect.get(expectObject(x), "constructor");
  return typeof ctor === "function" ? ctor.name : undefined;
}

// What the console does for every logged value: serialize in the worker, copy through
// postMessage, revive on the page.
const roundTrip = (value: unknown) => {
  const [wire] = serializeValues([value]);
  return reviveWire(structuredClone(wire));
};

describe("serializeValues", () => {
  it("passes primitives through unchanged", () => {
    const values = ["text", 3, -0, Number.NaN, 10n, true, false, null, undefined];
    expect(serializeValues(values)).toEqual(values);
  });

  it("writes what structured clone rejects as plain data", () => {
    const wires = serializeValues([Symbol("tag"), greet]);
    expect(wires).toEqual([
      { t: "sym", d: "Symbol(tag)" },
      { t: "fn", name: "greet" },
    ]);
    expect(() => structuredClone(wires)).not.toThrow();
  });

  it("keeps shared references shared and marks cycles", () => {
    const shared = { n: 1 };
    const loop: Record<string, unknown> = { shared, again: shared };
    loop.self = loop;
    const [wire] = serializeValues([loop]);
    expect(wire).toMatchObject({
      t: "obj",
      id: 0,
      entries: [
        ["shared", { t: "obj", id: 1 }],
        ["again", { t: "ref", id: 1 }],
        ["self", { t: "ref", id: 0 }],
      ],
    });
  });

  it("cuts values below the depth limit", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 20; i++) deep = { deep };
    expect(JSON.stringify(serializeValues([deep]))).toContain('"t":"cut"');
  });

  it("cuts the rest of a huge array instead of copying it", () => {
    const [wire] = serializeValues([Array.from({ length: 100_000 }, () => 1)]);
    expect(JSON.stringify(wire).length).toBeLessThan(100_000);
  });

  it("survives a getter that throws", () => {
    const trap = {
      get boom(): number {
        throw new Error("no");
      },
    };
    expect(serializeValues([trap])).toEqual([
      { t: "obj", id: 0, ctor: "Object", entries: [["boom", { t: "cut", d: "[Unreadable]" }]] },
    ]);
  });

  it("does not depend on anything outside its own body", () => {
    // The sandbox worker gets this function as source text, with no module scope.
    const source = serializeValues.toString();
    const wire = runInNewContext(
      `(${source})([{ a: [1, "b"] }, new Map([[1, 2]]), new Error("x")])`,
    );
    expect(JSON.parse(JSON.stringify(wire))).toMatchObject([
      { t: "obj", entries: [["a", { t: "arr", items: [1, "b"] }]] },
      { t: "map", entries: [[1, 2]] },
      { t: "err", name: "Error", message: "x" },
    ]);
  });
});

describe("reviveWire after a structured clone", () => {
  it("restores primitives", () => {
    expect(roundTrip("s")).toBe("s");
    expect(roundTrip(7)).toBe(7);
    expect(roundTrip(undefined)).toBeUndefined();
    expect(roundTrip(null)).toBeNull();
  });

  it("shows a function by name", () => {
    const revived = roundTrip(greet);
    expect(revived).toBeTypeOf("function");
    expect(revived).toHaveProperty("name", "greet");
  });

  it("shows a symbol by description", () => {
    expect(String(roundTrip(Symbol("tag")))).toBe("Symbol(tag)");
  });

  it("keeps the class name of an instance", () => {
    class Point {
      x = 1;
    }
    const revived = roundTrip(new Point());
    expect(revived).toHaveProperty("x", 1);
    expect(constructorName(revived)).toBe("Point");
  });

  it("keeps an Error as an Error with its name, message and stack", () => {
    const original = new TypeError("bad input");
    const revived = roundTrip(original);
    expect(revived).toBeInstanceOf(Error);
    expect(constructorName(revived)).toBe("TypeError");
    expect(revived).toHaveProperty("name", "TypeError");
    expect(revived).toHaveProperty("message", "bad input");
    expect(revived).toHaveProperty("stack", original.stack);
  });

  it("rebuilds a cycle as a cycle", () => {
    const loop: Record<string, unknown> = { name: "loop" };
    loop.self = loop;
    const revived = expectObject(roundTrip(loop));
    expect(Reflect.get(revived, "self")).toBe(revived);
  });

  it("restores arrays, Maps, Sets, Dates and RegExps", () => {
    const original = {
      list: [1, [2]],
      map: new Map([["k", { v: 1 }]]),
      set: new Set([1, 2]),
      date: new Date(86_400_000),
      re: /a+/gi,
    };
    expect(roundTrip(original)).toEqual(original);
  });

  it("keeps an object with no prototype free of one", () => {
    const bare = Object.create(null);
    bare.k = 1;
    expect(Object.getPrototypeOf(roundTrip(bare))).toBeNull();
  });

  it('keeps a "__proto__" key as an own property', () => {
    const revived = reviveWire({ t: "obj", id: 0, ctor: "Object", entries: [["__proto__", 5]] });
    expect(Object.getPrototypeOf(revived)).toBe(Object.prototype);
    expect(Object.getOwnPropertyNames(expectObject(revived))).toEqual(["__proto__"]);
  });
});

describe("reviveWire on hostile input", () => {
  it("turns an unknown shape into a string", () => {
    expect(reviveWire({ t: "exec", code: "alert(1)" })).toBe("[Invalid value]");
  });

  it("stops a tree that contains itself instead of recursing forever", () => {
    const wire: Record<string, unknown> = { t: "arr", id: 0 };
    wire.items = [wire];
    expect(() => reviveWire(wire)).not.toThrow();
  });

  it("never returns a function that came in as data", () => {
    expect(reviveWire(() => 1)).toBeUndefined();
  });
});

describe("parseSandboxMessage", () => {
  it("accepts the three message shapes", () => {
    expect(parseSandboxMessage({ type: "line", run: 2, level: "warn", values: [1] })).toEqual({
      type: "line",
      run: 2,
      level: "warn",
      values: [1],
    });
    expect(parseSandboxMessage({ type: "done", run: 2 })).toEqual({ type: "done", run: 2 });
    expect(parseSandboxMessage({ type: "timeout", run: 2 })).toEqual({ type: "timeout", run: 2 });
  });

  it.each([
    null,
    "line",
    { type: "line", run: 1, level: "debug", values: [] },
    { type: "line", run: 1, level: "log", values: "x" },
    { type: "done" },
    { type: "run", run: 1, code: "x" },
  ])("rejects %j", (data) => {
    expect(parseSandboxMessage(data)).toBeNull();
  });
});
