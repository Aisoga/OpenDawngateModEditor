// The open mod: its document (the truth of the whole page), undo, saved or not, and the drafts that keep unsaved work.
// Every change goes through edit(). A document is never changed in place: a new one takes its place.
import { call, at, silent, onSilence } from "./api.js";
import { clone, equal, parse, bare, withNulls, passOn } from "./doc.js";

export const mod = { id: "", own: true, server: "", base: "", saved: null, doc: null, past: [], next: [], dirty: false, rev: 0, saving: false };
// The saves whose text may be in the file without the page knowing it: under way, or without an answer. {doc, over: the
// call has ended}. Until that is known the mod counts as saved only when they all say what the page shows.
let maybe = [];
const isDirty = () => !!mod.doc && [mod.saved, ...maybe.map(w => w.doc)].some(d => !equal(mod.doc, d));
const STEPS = 500, EVERY = 2000; // undo steps; a draft at most every 2 s

const hears = [];
export const onChange = fn => hears.push(fn);
function changed() {
  mod.rev++;
  mod.dirty = isDirty();
  planDraft();
  hears.forEach(f => f());
}

// ---- edit, undo, redo ---------------------------------------------------------------------------------------------
let visit = "";
// edit runs fn(document, saved document) on a copy. Edits with the same key in one visit of a box are one undo step.
export function edit(key, fn) {
  if (!mod.doc || !mod.own) return false;
  const doc = clone(mod.doc);
  fn(doc, mod.saved);
  if (equal(doc, mod.doc)) return false;
  if (key && key === visit && mod.past.length) {
    if (equal(JSON.parse(mod.past.at(-1)), doc)) { mod.past.pop(); key = ""; } // typed back to where it began
  } else if (mod.past.push(JSON.stringify(mod.doc)) > STEPS) mod.past.shift();
  visit = key || "";
  mod.next = [];
  mod.doc = doc;
  changed();
  return true;
}
export function endVisit() { visit = ""; }

// "interface" (the compiler a mod needs) is no edit of the player's: a document always has the saved file's, and a save
// sends the one the file had when it was opened. The backend raises it when the mod needs more, so it is as it was again
// once the number that needed it is gone.
let needs;
const withNeeds = (doc, n) => { if (n === undefined) delete doc.interface; else doc.interface = n; return doc; };
const carry = doc => withNeeds(doc, mod.saved?.interface);
let nulls = []; // the file's members that are null (doc.js parse)
export const whole = doc => withNulls(clone(doc), nulls); // as the file has it
function step(from, to) {
  if (!from.length) return;
  visit = "";
  to.push(JSON.stringify(mod.doc));
  mod.doc = carry(JSON.parse(from.pop()));
  changed();
}
export const undo = () => step(mod.past, mod.next);
export const redo = () => step(mod.next, mod.past);

// ---- open, save, close --------------------------------------------------------------------------------------------
function take(r) {
  mod.base = r.sha256;
  const was = mod.saved;
  ({ doc: mod.saved, nulls } = parse(r.text));
  passOn(was, mod.saved);
  maybe = [];
}
// open reads a mod and gives the newest unsaved work there is of it: {doc, saved, stale} or null. before() runs when it is
// there, just before it takes the open one's place. undefined: another one was opened meanwhile, and that one stays.
let opens = 0;
export async function open(id, before) {
  const n = ++opens, r = await call(at("mod", id));
  if (n !== opens) return undefined;
  if (r.problem) throw new Error(r.problem);
  keepLocal(); // of the mod that is open
  before?.();
  closeMod();
  take(r);
  needs = mod.saved.interface;
  Object.assign(mod, { id, own: r.own, server: r.server || "", doc: mod.saved, past: [], next: [] });
  visit = "";
  kept = mod.rev + 1;
  changed();
  if (!r.own) return null;
  const l = local(id), late = !!r.draft && !!l?.late?.some(t => equal(JSON.parse(t), r.draft.doc)); // older work that came last
  let d = r.draft && !late ? { doc: bare(r.draft.doc), saved: r.draft.saved, stale: !!r.stale } : null;
  if (l?.doc && (!d || Date.parse(l.saved) >= Date.parse(d.saved))) d = { doc: l.doc, saved: l.saved, stale: l.base !== r.sha256 };
  if (d ? equal(carry(d.doc), mod.saved) : late) { dropDraft(); d = null; }
  return d;
}
export function takeDraft(d) {
  mod.past = [JSON.stringify(mod.doc)];
  mod.next = [];
  mod.doc = carry(d.doc);
  changed();
}
export function closeMod() {
  opens++;
  clearTimeout(timer);
  maybe = [];
  Object.assign(mod, { id: "", saved: null, doc: null, past: [], next: [], dirty: false });
}

// save writes what the page shows, after a save that is under way; true: the file has it. A Refusal with the code
// "changed" says that the file is another one now: nothing is ever written over a file that the page hasn't seen.
let writing = null;
export async function save() {
  const id = mod.id;
  while (writing) await writing.catch(() => {});
  if (!mod.doc || !mod.own || mod.id !== id) return false;
  if (!mod.dirty) return true;
  return writing = write().finally(() => { writing = null; });
}
async function write() {
  visit = "";
  const sent = mod.doc, id = mod.id, w = { doc: sent, over: false };
  maybe.push(w);
  mod.saving = true;
  try {
    await draftDone(id, 1000); // a draft on its way would come back after the save
    const r = await call(at("save", id), { doc: withNulls(withNeeds(clone(sent), needs), nulls), base: mod.base }, () => { w.over = true; if (!mod.saving && maybe.includes(w)) disk().catch(() => {}); });
    if (mod.id !== id) return true;
    take(r);
    if (mod.doc === sent) { mod.doc = mod.saved; kept = mod.rev + 1; remember(id, null); } else mod.doc = carry(clone(mod.doc));
    changed();
    return true;
  } catch (e) {
    if (e.code !== "silent") { maybe = maybe.filter(x => x !== w); tell(); } // it isn't in the file
    throw e;
  } finally { mod.saving = false; }
}
function tell() { // saved or not, said again without a change
  const was = mod.dirty;
  mod.dirty = isDirty();
  if (was !== mod.dirty) hears.forEach(f => f());
}

// disk looks whether mod.json is still the one the page knows: "same" (also when it says the same in another layout, or
// is what a save without an answer wrote), "gone", or the answer with the other text. A file that can't be read is thrown.
export async function disk() {
  const { id, base } = mod;
  if (!id || !mod.own || mod.saving) return "same";
  let r;
  try { r = await call(at("mod", id)); } catch (e) { if (e.code === "gone") return "gone"; throw e; }
  if (mod.id !== id || mod.base !== base || mod.saving || !r.own) return "same";
  if (r.sha256 === base) { maybe = maybe.filter(w => !w.over); tell(); return "same"; }
  if (r.problem) throw new Error(`The mod's file was changed outside the editor and can't be read, so nothing was saved. ${r.problem}`);
  const { doc } = parse(r.text), as = d => withNeeds(clone(d), doc.interface);
  if (equal(doc, mod.saved)) { take(r); tell(); return "same"; }
  if (maybe.some(w => equal(doc, as(w.doc)))) { take(r); mod.doc = carry(clone(mod.doc)); changed(); return "same"; }
  return r;
}
// takeFile makes the file's text the open document; what was there can be undone to. keepMine: the next save writes over it
export function takeFile(r) {
  if (mod.dirty) mod.past.push(JSON.stringify(mod.doc));
  else mod.past = [];
  mod.next = [];
  take(r);
  needs = mod.saved.interface;
  mod.doc = mod.saved;
  changed();
}
export function keepMine(r) { take(r); needs = mod.saved.interface; mod.doc = carry(clone(mod.doc)); changed(); }

// ---- drafts: with the backend, and in the page's own storage while that gives no answer -----------------------------
// One draft is on its way at a time. While it has no answer newer work is kept in the page; a draft that something went on
// without (it took too long, or a save didn't wait for it) may still arrive, and is put right when it has.
let timer, last = -EVERY, kept = 0; // kept: the rev that the backend has
const under = new Set(); // the draft calls that aren't over: {id, text (null: a drop), passed, done}
const KEY = "dg-mod-draft:";
function local(id) { try { return JSON.parse(localStorage.getItem(KEY + id)); } catch { return null; } }
// remember keeps a mod's unsaved work in the page's storage (doc null: there is none), with the drafts that may still
// arrive after it
function remember(id, doc) {
  const late = [...under].filter(u => u.id === id && u.text).map(u => u.text);
  try {
    if (doc || late.length) localStorage.setItem(KEY + id, JSON.stringify({ base: mod.base, saved: new Date().toISOString(), ...(doc && { doc }), ...(late.length && { late }) }));
    else localStorage.removeItem(KEY + id);
  } catch { /* full, or none */ }
}
const keep = () => remember(mod.id, mod.dirty ? mod.doc : null);
export function keepLocal() { if (mod.own && mod.dirty) keep(); } // work that is offered and not taken yet stays as it is

function planDraft() {
  clearTimeout(timer);
  if (mod.doc && mod.own && kept !== mod.rev) timer = setTimeout(pushDraft, Math.max(0, last + EVERY - performance.now()));
}
onSilence(() => { if (!silent) planDraft(); });

async function draftCall(id, path, body, text) {
  const u = { id, text, passed: false };
  u.done = new Promise(r => { u.end = r; });
  under.add(u);
  try { return await call(path, body, () => over(u)); } catch (e) { if (e.code === "silent") u.passed = true; throw e; } finally { u.end(); }
}
function over(u) {
  under.delete(u);
  if (!u.passed) { if (mod.id === u.id) planDraft(); return; }
  if (mod.doc && mod.id === u.id && mod.dirty) { kept = -1; planDraft(); return; } // the newest again, over what came
  if (u.text) draftCall(u.id, at("draft", u.id, "drop"), {}, null).then(() => { if (!local(u.id)?.doc) remember(u.id, null); }, () => {});
}
// draftDone waits until no draft of a mod is on its way, at most for ms
async function draftDone(id, ms) {
  const l = [...under].filter(u => u.id === id && !u.passed);
  if (!l.length) return;
  await Promise.race([Promise.all(l.map(u => u.done)), new Promise(r => setTimeout(r, ms))]);
  for (const u of l) u.passed = under.has(u);
}
async function pushDraft() {
  const { id, base, rev } = mod, doc = mod.doc && whole(mod.doc);
  if (!doc || !mod.own || kept === rev) return;
  last = performance.now();
  const mine = [...under].filter(u => u.id === id);
  if (silent || mine.length > 2 || mine.some(u => !u.passed)) { keep(); return; } // the answer plans the next one
  try {
    await draftCall(id, at("draft", id), { doc, base }, JSON.stringify(doc));
    if (mod.id === id && kept !== mod.rev) kept = rev;
  } catch { /* kept in the page, below */ }
  if (mod.id !== id) return;
  if (kept === mod.rev) { remember(id, null); return; }
  if (kept !== rev) keep();
  planDraft();
}
export async function dropDraft() {
  const id = mod.id;
  clearTimeout(timer);
  kept = mod.rev;
  remember(id, null);
  await draftDone(id, 1000);
  await draftCall(id, at("draft", id, "drop"), {}, null).catch(() => {});
}
// unsaved work at a close: the last seconds of it
addEventListener("pagehide", () => { if (mod.doc && mod.own && kept !== mod.rev) keep(); });
