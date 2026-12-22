// ?selftest=<name> runs one case of cases.js in the page against the made-up backend (fake.js); ?selftest=list names
// them. The result is body[data-selftest] (passed or failed) and <pre id="selftest">.
import { setBackend } from "../api.js";
import { backend } from "./fake.js";
import { cases as page } from "./cases.js";
import { cases as play } from "./play.js";
import { cases as there } from "./there.js";
import { cases as upload } from "./upload.js";

const cases = { ...page, ...there, ...play, ...upload };
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function run(name, begin) {
  const pre = document.createElement("pre"), errors = [], log = [];
  pre.id = "selftest";
  pre.className = "json";
  const show = state => { pre.textContent = log.join("\n"); document.body.append(pre); document.body.dataset.selftest = state; document.title = "selftest " + state; };
  if (name === "list" || !cases[name]) { log.push(...Object.keys(cases)); show(name === "list" ? "passed" : "failed"); return; }
  addEventListener("error", e => errors.push(e.message));
  addEventListener("unhandledrejection", e => errors.push(String(e.reason?.stack || e.reason)));
  try { Object.keys(localStorage).filter(k => k.startsWith("dg-mod-draft:")).forEach(k => localStorage.removeItem(k)); } catch { /* none */ }
  const f = backend();
  setBackend(f.send);
  const t = {
    f, sleep,
    $: css => document.querySelector(css), $$: css => [...document.querySelectorAll(css)],
    ok(what, v) { log.push((v ? "ok   " : "FAIL ") + what); if (!v) t.failed = true; return v; },
    is(what, got, want) { return t.ok(`${what}: ${JSON.stringify(got)}` + (JSON.stringify(got) === JSON.stringify(want) ? "" : `, not ${JSON.stringify(want)}`), JSON.stringify(got) === JSON.stringify(want)); },
    async until(what, fn, ms = 5000) { for (const end = performance.now() + ms; ;) { const v = fn(); if (v) return v; if (performance.now() > end) throw new Error("waited in vain: " + what); await sleep(10); } },
    async click(css, n = 0) { const e = typeof css === "string" ? await t.until(css, () => t.$$(css).filter(x => x.getClientRects().length)[n]) : css; e.focus(); e.click(); await sleep(0); return e; },
    word: (css, text) => t.$$(css).find(e => e.textContent.trim().includes(text)),
    box: key => t.$(`[data-k="${key.startsWith("n:") ? key.toLowerCase() : key}"]`),
    async type(key, text) { const e = await t.until(key, () => t.box(key)); if (document.activeElement !== e) e.focus(); e.value = text; e.dispatchEvent(new Event("input", { bubbles: true })); return e; },
    key(key, at = {}) { const e = document.activeElement || document.body; e.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...at })); },
    async open(title) { await t.until("the card " + title, () => t.word(".mods .mod", title)); await t.click(t.word("button.mod", title) || t.word(".mod.own", title).querySelector("button")); await t.until("the shapers", () => t.$(".grid .tile")); },
    async shaper(name, slot) { await t.click(t.word(".nav button", "Shapers")); await t.click(t.word(".tile", name)); if (slot) await t.click(`[data-k="tab-${slot}"]`); },
    checked: () => t.until("the compiler's answer", () => f.idle()),
    texts: css => t.$$(css).filter(e => e.getClientRects().length).map(e => e.textContent),
  };
  const { check } = await import("../check.js"), { mod } = await import("../store.js");
  t.mod = mod; t.check = check;
  f.idle = () => check.rev === mod.rev;
  await begin();
  try { await cases[name](t); } catch (e) { t.failed = true; log.push("FAIL " + (e.stack || e)); }
  for (const e of errors) { t.failed = true; log.push("FAIL a script error: " + e); }
  // null, undefined or false written as text
  const stray = document.getElementById("ebody").innerText.match(/\b(null|undefined|NaN|\[object Object\])\b/);
  if (stray) { t.failed = true; log.push("FAIL a stray text: " + stray[0]); }
  show(t.failed ? "failed" : "passed");
}
