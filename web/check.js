// The mod compiler's view of the open document: its findings, the filled-in ranks and the texts players read. One
// question at a time, the newest document next, so an older answer never comes after a newer one; until the new answer
// is there the page shows the one it has.
import { call, at, onSilence, silent } from "./api.js";
import { mod } from "./store.js";

export const check = { inspect: null, tables: new Map(), tips: new Map(), problems: new Map(), list: [], about: "", error: "", rev: -1 }; // about: the description the texts were made with
const WAIT = 80; // ms after the last key
let running = false, again = false, owed = false, gen = 0, timer, scripts = [], place = () => [], hear = () => {};

// onAnswer: hear() after each answer; place(findings, document) turns findings into problems with their fields
export function onAnswer(fn, placeFn) { hear = fn; place = placeFn; }
export const problemsAt = key => check.problems.get(key) || [];

export function resetCheck() {
  gen++;
  clearTimeout(timer);
  again = owed = false;
  scripts = [];
  Object.assign(check, { inspect: null, tables: new Map(), tips: new Map(), problems: new Map(), list: [], error: "", rev: -1 });
}
// want names the scripts whose texts the open screen shows
export function want(list) {
  scripts = list;
  if (mod.doc && list.some(s => check.tips.get(s.toLowerCase())?.rev !== mod.rev)) ask(0);
}
export function ask(wait = WAIT) {
  clearTimeout(timer);
  if (mod.doc) timer = setTimeout(run, wait);
}
export function retry() { if (owed) { owed = false; ask(0); } }
onSilence(() => { if (!silent) retry(); });

async function run() {
  if (running) { again = true; return; }
  if (!mod.doc) return;
  running = true;
  again = false;
  const g = gen, { id, doc, rev } = mod;
  let wait = 0;
  try {
    const r = await call(at("check", id), { doc, scripts });
    if (g === gen) answer(r, doc, rev);
  } catch (e) {
    if (g !== gen) { /* another mod is open */ }
    else if (e.code === "superseded") { again = true; wait = 150; } // another page of this mod asked: not a word about it
    else if (e.code === "silent" || e.status === 503) owed = true;
    else { check.error = e.message; hear(); }
  }
  running = false;
  if (again || g !== gen) ask(wait);
}
function answer(r, doc, rev) {
  check.inspect = r.inspect;
  check.error = "";
  check.rev = rev;
  check.about = doc.description || "";
  check.tables = new Map((r.inspect.tables || []).map(t => [t.id.toLowerCase(), t]));
  for (const t of r.tooltips || []) if (!t.error) check.tips.set(t.script.toLowerCase(), { ...t, rev });
  check.list = place(r.inspect.findings || [], doc);
  check.problems = new Map();
  for (const p of check.list) for (const k of p.keys) check.problems.set(k, [...(check.problems.get(k) || []), p]);
  hear();
}
