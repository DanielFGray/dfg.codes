/**
 * The wire format for values the live console logs.
 *
 * The reader's code runs in a worker, and `postMessage` copies only structured-cloneable
 * data. A function, a symbol, a class instance or an Error does not survive that copy
 * intact. `serializeValues` (worker side) turns each logged value into a `Wire` tree of
 * plain data; `reviveWire` (page side) builds a value from it that ObjectInspector can show.
 */

export type Wire =
  | string
  | number
  | bigint
  | boolean
  | null
  | undefined
  | { t: "sym"; d: string }
  | { t: "fn"; name: string }
  | { t: "date"; v: number }
  | { t: "re"; d: string }
  | { t: "err"; ctor: string; name: string; message: string; stack: string }
  | { t: "arr"; id: number; items: Wire[] }
  | { t: "set"; id: number; items: Wire[] }
  | { t: "map"; id: number; entries: [Wire, Wire][] }
  // ctor is the constructor's name, or null for an object with no prototype.
  | { t: "obj"; id: number; ctor: string | null; entries: [string, Wire][] }
  // A second sighting of a container: breaks cycles and keeps shared references shared.
  | { t: "ref"; id: number }
  // A value left out: past the depth or size limit, or one that threw when read.
  | { t: "cut"; d: string };

export type ConsoleLevel = "log" | "warn" | "error";

/** What the sandbox iframe posts to the page. `run` names the run a message belongs to. */
export type SandboxMessage =
  | { type: "line"; run: number; level: ConsoleLevel; values: unknown[] }
  | { type: "done"; run: number }
  | { type: "timeout"; run: number };

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null;
}

function isLevel(x: unknown): x is ConsoleLevel {
  return x === "log" || x === "warn" || x === "error";
}

/** Returns the message when `data` has the shape of a `SandboxMessage`, else null. */
export function parseSandboxMessage(data: unknown): SandboxMessage | null {
  if (!isRecord(data) || typeof data.run !== "number") return null;
  switch (data.type) {
    case "done":
      return { type: "done", run: data.run };
    case "timeout":
      return { type: "timeout", run: data.run };
    case "line":
      if (!isLevel(data.level) || !Array.isArray(data.values)) return null;
      return { type: "line", run: data.run, level: data.level, values: data.values };
    default:
      return null;
  }
}

/**
 * Turns logged values into `Wire` trees.
 *
 * This function runs in the sandbox worker, which receives it as source text through
 * `Function.prototype.toString`. It must therefore stay self-contained: no imports and
 * no reference to anything outside its own body. Its tests run the stringified source in
 * a fresh context to prove that.
 */
export function serializeValues(values: readonly unknown[]): Wire[] {
  const MAX_DEPTH = 8;
  const MAX_NODES = 2000;
  let budget = MAX_NODES;
  let nextId = 0;
  const seen = new Map<object, number>();

  const walkContainer = (v: object, depth: number): Wire => {
    const known = seen.get(v);
    if (known !== undefined) return { t: "ref", id: known };
    const proto = Object.getPrototypeOf(v);
    const ctor = proto === null ? null : proto.constructor;
    const ctorName = typeof ctor === "function" && ctor.name !== "" ? String(ctor.name) : "Object";
    if (depth >= MAX_DEPTH) return { t: "cut", d: "[" + ctorName + "]" };
    const id = nextId++;
    seen.set(v, id);

    if (Array.isArray(v)) {
      const items: Wire[] = [];
      for (let i = 0; i < v.length; i++) {
        if (budget <= 0) {
          items.push({ t: "cut", d: "… " + (v.length - i) + " more items" });
          break;
        }
        items.push(walk(v[i], depth + 1));
      }
      return { t: "arr", id, items };
    }
    if (v instanceof Set) {
      const items: Wire[] = [];
      v.forEach((item) => {
        if (budget > 0) items.push(walk(item, depth + 1));
      });
      return { t: "set", id, items };
    }
    if (v instanceof Map) {
      const entries: [Wire, Wire][] = [];
      v.forEach((val, key) => {
        if (budget > 0) entries.push([walk(key, depth + 1), walk(val, depth + 1)]);
      });
      return { t: "map", id, entries };
    }
    const entries: [string, Wire][] = [];
    for (const key of Object.keys(v)) {
      if (budget <= 0) {
        entries.push(["…", { t: "cut", d: "more properties" }]);
        break;
      }
      let child: Wire;
      try {
        child = walk(Reflect.get(v, key), depth + 1);
      } catch {
        // A getter threw while the property was read.
        child = { t: "cut", d: "[Unreadable]" };
      }
      entries.push([key, child]);
    }
    return { t: "obj", id, ctor: proto === null ? null : ctorName, entries };
  };

  const walk = (v: unknown, depth: number): Wire => {
    budget--;
    switch (typeof v) {
      case "string":
      case "number":
      case "bigint":
      case "boolean":
      case "undefined":
        return v;
      case "symbol":
        return { t: "sym", d: String(v) };
      case "function":
        return { t: "fn", name: typeof v.name === "string" ? v.name : "" };
      case "object":
        break;
    }
    if (v === null || typeof v !== "object") return null;
    try {
      if (v instanceof Date) return { t: "date", v: v.getTime() };
      if (v instanceof RegExp) return { t: "re", d: String(v) };
      if (v instanceof Error) {
        // Reader code can overwrite these fields, so check what they hold.
        const name = typeof v.name === "string" ? v.name : "Error";
        const message = typeof v.message === "string" ? v.message : "";
        const proto = Object.getPrototypeOf(v);
        const ctor = proto === null ? null : proto.constructor;
        return {
          t: "err",
          ctor: typeof ctor === "function" && typeof ctor.name === "string" ? ctor.name : "Error",
          name,
          message,
          stack: typeof v.stack === "string" ? v.stack : name + ": " + message,
        };
      }
      return walkContainer(v, depth);
    } catch {
      // A Proxy trap threw while the value was inspected.
      return { t: "cut", d: "[Unreadable]" };
    }
  };

  return values.map((value) => walk(value, 0));
}

const REVIVE_MAX_DEPTH = 64;
const REVIVE_MAX_NODES = 20_000;

const str = (x: unknown, fallback = ""): string => (typeof x === "string" ? x : fallback);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const namedFunction = (name: string) =>
  Object.defineProperty(() => undefined, "name", { value: name });

// A prototype whose `constructor.name` is `name`, which is what ObjectInspector shows as
// the type label.
const protoNamed = (name: string, base: object): object =>
  Object.create(base, {
    constructor: { value: namedFunction(name), writable: true, configurable: true },
  });

// defineProperty, not assignment: a key named "__proto__" must stay a plain own property.
const setOwn = (target: object, key: string, value: unknown) =>
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });

/**
 * Builds a value from a `Wire` tree for ObjectInspector. The tree comes from sandboxed
 * code, so every field is untrusted: unknown shapes become a string, and depth and size
 * are capped so a hostile tree (even a cyclic one) cannot hang the page.
 */
export function reviveWire(wire: unknown): unknown {
  let budget = REVIVE_MAX_NODES;
  const made = new Map<number, unknown>();

  const go = (w: unknown, depth: number): unknown => {
    if (!isRecord(w)) return typeof w === "function" || typeof w === "symbol" ? undefined : w;
    if (depth > REVIVE_MAX_DEPTH || --budget < 0) return "[…]";
    const id = typeof w.id === "number" ? w.id : -1;
    switch (w.t) {
      case "sym":
        return Symbol(str(w.d).replace(/^Symbol\((.*)\)$/s, "$1"));
      case "fn":
        return namedFunction(str(w.name));
      case "date":
        return new Date(typeof w.v === "number" ? w.v : Number.NaN);
      case "re":
        return reviveRegExp(str(w.d));
      case "err": {
        const e = new Error(str(w.message));
        Object.setPrototypeOf(e, protoNamed(str(w.ctor, "Error"), Error.prototype));
        Object.defineProperty(e, "name", {
          value: str(w.name, "Error"),
          writable: true,
          configurable: true,
        });
        Object.defineProperty(e, "stack", {
          value: str(w.stack),
          writable: true,
          configurable: true,
        });
        return e;
      }
      case "ref":
        return made.has(id) ? made.get(id) : "[Circular]";
      case "arr": {
        const out: unknown[] = [];
        made.set(id, out);
        for (const item of list(w.items)) out.push(go(item, depth + 1));
        return out;
      }
      case "set": {
        const out = new Set<unknown>();
        made.set(id, out);
        for (const item of list(w.items)) out.add(go(item, depth + 1));
        return out;
      }
      case "map": {
        const out = new Map<unknown, unknown>();
        made.set(id, out);
        for (const entry of list(w.entries)) {
          const [k, v] = list(entry);
          out.set(go(k, depth + 1), go(v, depth + 1));
        }
        return out;
      }
      case "obj": {
        const ctor = w.ctor === null ? null : str(w.ctor, "Object");
        const out: object =
          ctor === null
            ? Object.create(null)
            : ctor === "Object"
              ? {}
              : protoNamed(ctor, Object.prototype);
        made.set(id, out);
        for (const entry of list(w.entries)) {
          const [k, v] = list(entry);
          setOwn(out, str(k), go(v, depth + 1));
        }
        return out;
      }
      case "cut":
        return str(w.d, "[…]");
      default:
        return "[Invalid value]";
    }
  };

  return go(wire, 0);
}

function reviveRegExp(source: string): RegExp | string {
  const match = /^\/(.*)\/([a-z]*)$/s.exec(source);
  if (!match) return source;
  try {
    return new RegExp(match[1], match[2]);
  } catch {
    return source;
  }
}
