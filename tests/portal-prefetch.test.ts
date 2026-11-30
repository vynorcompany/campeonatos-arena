import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function mount(connection = {}, visibilityState = "visible") {
  const prefetched: string[] = [], timers: (() => void)[] = [];
  const listeners = new Map<string, (event: unknown) => void>();
  let cleanup: (() => void) | undefined;
  class Element { constructor(readonly href: string) {} closest() { return this; } }
  const exports: Record<string, any> = {};
  vm.runInNewContext(ts.transpileModule(readFileSync("src/components/athlete-portal-prefetch.tsx", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, URL, Set, Element,
    window: { location: { origin: "https://arena.test", href: "https://arena.test/home?section=home" } },
    navigator: { connection },
    document: { visibilityState, addEventListener: (name: string, fn: (e: unknown) => void) => listeners.set(name, fn), removeEventListener: (name: string) => listeners.delete(name) },
    setTimeout: (fn: () => void) => { timers.push(fn); return timers.length; }, clearTimeout: () => {},
    require: (name: string) => name === "react" ? { useEffect: (fn: () => (() => void)) => { cleanup = fn(); } } : { useRouter: () => ({ prefetch: (href: string) => prefetched.push(href) }) },
  });
  exports.AthletePortalPrefetch({ hrefs: ["/home?section=finance", "/home?section=comandas", "/home?section=home", "/home?section=finance"] });
  return { prefetched, timers, listeners, cleanup, intent: (href: string) => listeners.get("pointerover")?.({ target: new Element(href) }) };
}
test("authorized dynamic destinations are warmed once, without reloading the current page", () => {
  const m = mount(); while (m.timers.length) m.timers.shift()!();
  assert.deepEqual(m.prefetched, ["/home?section=finance", "/home?section=comandas"]);
  m.intent("https://arena.test/home?section=finance"); assert.equal(m.prefetched.length, 2);
  m.cleanup?.(); assert.equal(m.listeners.size, 0);
});
test("data saving skips background downloads but preserves explicit navigation intent", () => {
  for (const connection of [{ saveData: true }, { effectiveType: "2g" }, { effectiveType: "slow-2g" }]) {
    const m = mount(connection); assert.equal(m.timers.length, 0);
    m.intent("https://arena.test/home?section=comandas"); assert.deepEqual(m.prefetched, ["/home?section=comandas"]);
    m.intent("https://other.test/home?section=finance"); m.intent("https://arena.test/admin");
    assert.equal(m.prefetched.length, 1);
  }
});
test("hidden tabs defer background work", () => {
  const m = mount({}, "hidden"); m.timers.shift()!(); assert.equal(m.prefetched.length, 0);
});
