// The editor around its screens: the bar, the left column, the page, going from one screen to another, saving and
// leaving. Screens and dialogs of their own file use what is exported here:
//   go(route)            {page, s, slot}: opens a screen
//   refresh()            runs the open screen's watchers (every edit and every answer of the compiler does it by itself)
//   changeList()         what the open mod changes (screens/index.js changesOf), kept until the document changes
//   saveMod()            saves; true when the mod is saved now, false when it couldn't be (the player has been told)
//   onTest(fn, why)      fn(id) runs at a click on Test, when nothing in the mod has to be fixed. It doesn't save: the
//                        Test dialog calls saveMod() at its "Save and start". why() gives a reason why Test can't start
//                        now, or "" (left out: none). Without onTest the button is off
//   openFinding(p)       opens the field of a problem (check.list) or of a finding of the compiler ({rule, path, ...})
import { h, svg, ICON, Scope, put, dialog, dialogOpen, shut, toast, setRefresh, problem } from "./ui.js";
import { mod, edit, endVisit, undo, redo, onChange, open, save, closeMod, takeDraft, dropDraft, disk, takeFile, keepMine } from "./store.js";
import { check, ask, onAnswer, resetCheck, retry } from "./check.js";
import { call, at, silent, onSilence } from "./api.js";
import { cat } from "./catalog.js";
import { screens, screen, changesOf } from "./screens/index.js";
import { placed } from "./problems.js";
import { openMore } from "./screens/shaper.js";
import { start } from "./screens/start.js";
import { many } from "./format.js";

export const app = { state: null, route: { page: "start" } }; // state: the last answer of /api/state
const $ = id => document.getElementById(id);
let frame = new Scope(), inner = new Scope(), page = null;

export function refresh() { frame.run(); inner.run(); }
setRefresh(refresh);
onChange(() => { refresh(); ask(); });
onAnswer(refresh, placed);
onSilence(() => { refresh(); if (!silent) lookAtDisk(); });

let known = { doc: null, tables: null, list: [] };
export function changeList() {
  if (known.doc !== mod.doc || known.tables !== check.tables) known = { doc: mod.doc, tables: check.tables, list: mod.doc && cat ? changesOf(mod.doc, check.tables) : [] };
  return known.list;
}

// ---- from screen to screen ----------------------------------------------------------------------------------------
export function go(route) {
  app.route = route;
  const k = document.activeElement?.dataset?.k;
  endVisit();
  inner = new Scope();
  if (route.page === "start") { page = null; frame = new Scope(); window.modWindow.title(""); start(inner, $("ebody")); return; }
  if (!page) layout();
  page.replaceChildren();
  if (cat) page.append(...[screen(route.page).draw(inner, route)].flat(9).filter(x => x instanceof Node));
  else page.append(waiting(inner));
  page.scrollTop = 0;
  frame.run();
  if (k || !document.activeElement || document.activeElement === document.body) ((k && page.querySelector(`[data-k="${CSS.escape(k)}"]`)) || (document.activeElement === document.body ? page : null))?.focus({ preventScroll: true });
}
const waiting = scope => { // the first seconds: the compiler reads the game's files
  const t = h("p"), m = h("div.meter.run", null, h("i"));
  scope.watch(() => { const off = app.state?.compiler?.state === "off"; put(t, off ? app.state.compiler.message || "The game's files can't be read." : "Reading the game's files\u2026"); m.hidden = off; });
  return h("div.wait", null, t, m);
};
export function catalogCame() { if (page) go(app.route); else refresh(); if (mod.doc) ask(0); else retry(); }

function layout() {
  frame = new Scope();
  const ro = !mod.own;
  const name = h("input.in.mtitle", { maxLength: 24, disabled: ro, title: "The mod's name", "aria-label": "The mod's name", spellcheck: false, value: mod.doc.title || "" });
  name.oninput = () => { const t = name.value.trim(); if (t) edit("title", d => { d.title = t; }); };
  name.onblur = () => { endVisit(); name.value = mod.doc?.title || ""; };
  name.onkeydown = e => { if (e.key === "Enter") name.blur(); };
  const saved = h("span.saved" + (ro ? "" : ".own"), { role: "status" });
  const button = (cls, title, act, ...kids) => h("button.btn" + cls, { title, onclick: act }, kids);
  const u = button(".ico", "Undo (Ctrl+Z)", undo, svg(ICON.undo)), r = button(".ico", "Redo (Ctrl+Y)", redo, svg(ICON.redo));
  u.setAttribute("aria-label", "Undo"); r.setAttribute("aria-label", "Redo");
  const s = button("", "Ctrl+S", () => saveMod(), "Save"), t = button(".primary", "", test, "Test"), up = button("", "", upload, "Upload");
  frame.watch(() => {
    const title = mod.doc?.title || mod.id;
    window.modWindow.title(title);
    if (document.activeElement !== name || name.value.trim() !== title && name.value.trim()) if (name.value !== title) name.value = title;
    put(saved, ro ? "From a server: only to look at" : mod.dirty ? "Not saved" : "Saved");
    saved.classList.toggle("no", !ro && mod.dirty);
    u.disabled = !mod.past.length; r.disabled = !mod.next.length; s.disabled = !mod.dirty;
    for (const [b, why, does] of [[t, whyNoTest(), ""], [up, whyNoUpload(), "Packs your mod into one file to give to somebody who runs a server"]]) {
      b.classList.toggle("off", !!why); b.setAttribute("aria-disabled", String(!!why)); b.title = why || does;
    }
  });
  const say = h("div", { id: "say" });
  frame.watch(() => {
    const c = app.state?.compiler, off = c?.state === "off" ? c.message || "The mod can't be checked right now." : "";
    const text = silent ? "The launcher doesn't answer. You can go on: your work is kept on this PC until it does." : off && cat ? off : check.error ? "The mod couldn't be checked. " + check.error : "";
    if (say.textContent !== text) say.replaceChildren(...(text ? [problem({ severity: "warning", text })] : []));
  });
  page = h("div.page.scroll", { tabIndex: -1 });
  const nav = h("nav.nav.scroll", { "aria-label": "Screens" }, screens.filter(x => x.nav).map(x => {
    const n = h("u"), b = h("button" + (x.low ? ".low" : ""), { onclick: () => go({ page: x.id }) }, x.nav, n);
    frame.watch(() => {
      const here = screen(app.route.page), on = here && (here.under || here.id) === x.id;
      const bad = check.list.some(p => p.severity === "error" && (screen(p.to.page).under || p.to.page) === x.id), count = x.id === "changes" ? changeList().length : 0;
      b.classList.toggle("on", !!on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
      n.hidden = !bad && !count;
      n.classList.toggle("bad", bad);
      n.title = bad ? "Something has to be fixed here" : many(count, "change", "changes");
      put(n, bad ? "!" : String(count));
    });
    return b;
  }));
  $("ebody").replaceChildren(
    h("div.bar", null, h("button.btn.small.ghost", { onclick: () => leave(() => { closeMod(); resetCheck(); go({ page: "start" }); }) }, "\u2039 Your mods"), name, saved, h("span.gap"),
      ro ? h("button.btn.primary", { onclick: () => copyMod(mod.id, mod.doc.title) }, "Make my own copy") : [u, r, up, s, t].flat()),
    say, h("div.main", null, nav, page));
}

// openFinding opens the field a problem stands at: its section open, the number in the middle of the page
export function openFinding(f) {
  const p = f.to ? f : placed([f], mod.doc)[0];
  if (!p) return;
  if (cat && p.keys[0]) {
    const row = cat.entries.get(p.keys[0].slice(2));
    if (row ? row.section === "more" : p.to.slot === "Stats") openMore();
  }
  go(p.to);
  const e = p.keys[0] === "title" ? document.querySelector(".mtitle") : p.keys[0] && page.querySelector(`[data-k^="${CSS.escape(p.keys[0] + "/")}"]`);
  if (e) { e.focus({ preventScroll: true }); e.scrollIntoView({ block: "center" }); }
}

// ---- open, new, copy ----------------------------------------------------------------------------------------------
const plain = (title, text) => dialog("", title, h("p.lead", null, text), [h("span.gap"), h("button.btn.primary", { onclick: shut }, "Close")]);
export async function attempt(title, fn) { // runs a call and tells the player when it is refused
  try { return await fn(); } catch (e) { plain(title, e.message); return null; }
}
let turn = 0; // counts what the player asked to be opened: only the last one is
export async function openMod(id) {
  turn++;
  await attempt("This mod can't be opened", async () => {
    const d = await open(id, resetCheck);
    if (d === undefined) return;
    page = null;
    go({ page: "shapers" });
    if (d) offer(d);
  });
}
// bring opens the mod that make() gives. That can take a while: when the player opened another one meanwhile, that one
// stays open and the new one waits among the mods. It gives make's answer, or null when nothing was opened. A second click
// meanwhile makes no second mod.
const making = new Set();
export async function bring(title, name, make) {
  const what = title + "\n" + name;
  if (making.has(what)) return null;
  making.add(what);
  const t = ++turn, r = await attempt(title, make);
  making.delete(what);
  if (r && t === turn) { await openMod(r.id); return r; }
  if (r) toast(`${name} is with your mods now.`);
  return null;
}
function offer(d) { // unsaved work from last time
  const when = new Date(d.saved), today = when.toDateString() === new Date().toDateString();
  const time = isNaN(when) ? "" : ` from ${today ? "today" : when.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}, ${when.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  const on = () => { shut(); takeDraft(d); };
  dialog("", "Go on where you were?", h("p.lead", null, `There are changes${time} that weren't saved.`, d.stale && " The mod's file was changed since then: when you save them, they replace what is in the file."),
    [h("button.btn.ghost", { onclick: () => { shut(); dropDraft(); } }, "Throw them away"), h("span.gap"), h("button.btn.primary", { onclick: on }, "Go on with them")], on);
}
export async function copyMod(id, title) {
  const have = new Set((app.state?.mods || []).map(m => m.title)), cut = [...(title || "Mod")].slice(0, 21).join("").trim();
  let n = 2, t;
  do t = `${cut} ${n++}`; while (have.has(t));
  const r = await bring("This mod can't be copied", t, () => call(at("copy", id), { title: t }));
  if (!r) return;
  toast("This copy is yours. Give it a name at the top.");
  if (r.note) plain("About its maps", r.note);
}

// ---- save, test, leave --------------------------------------------------------------------------------------------
export async function saveMod() {
  const id = mod.id;
  try {
    if (!mod.dirty) return true;
    for (let i = 0; ; i++) {
      try {
        const saving = save();
        refresh(); // Upload is off meanwhile
        try { if (!await saving) return false; } finally { refresh(); }
        toast("Saved.");
        return true;
      } catch (e) {
        if (e.code !== "changed" || i > 2) throw e;
        const r = await disk();
        if (mod.id !== id) return false;
        if (r === "gone") throw Object.assign(e, { code: "gone" });
        if (r !== "same") { other(r, () => { keepMine(r); saveMod(); }); return false; }
        // the same words in another layout, or this page's own: nothing to decide
      }
    }
  } catch (e) {
    if (e.code === "gone") plain("The mod's folder is gone", "It was moved or deleted outside the editor. Your work is kept: you find it on the start screen and can make the mod anew from it.");
    else if (e.code === "silent") toast("The launcher doesn't answer, so this may not be saved. Your work is kept.");
    else plain("This couldn't be saved", e.message);
    return false;
  }
}
// the file is another one than the mod that was opened
function other(r, keep) {
  dialog("", "The mod's file was changed", h("p.lead", null, h("b", null, mod.doc.title), " was changed outside the editor since you opened it."),
    [h("button.btn.ghost", { onclick: () => { shut(); takeFile(r); toast("This is the file's version now. Undo brings yours back."); } }, "Take the file's"), h("span.gap"), h("button.btn", { onclick: shut }, "Not now"), h("button.btn.primary", { onclick: () => { shut(); keep(); } }, "Keep mine")]);
}
let asked = "";
export async function lookAtDisk() { // when the window comes to the front
  if (!mod.doc || document.querySelector("#eveil .dialog")) return;
  const r = await disk().catch(() => "same"); // a save tells what is wrong with it
  if (typeof r === "string" || r.sha256 === asked || document.querySelector("#eveil .dialog")) return;
  asked = r.sha256;
  if (mod.dirty) other(r, () => keepMine(r));
  else { takeFile(r); toast("The mod's file was changed outside the editor. This is the new one."); }
}

let tester = null, reason = () => "";
export function onTest(fn, why) { tester = fn; if (why) reason = why; refresh(); }
const whyNoTest = () => !tester ? "Testing isn't part of this version yet." : reason() || "";
function test() {
  const why = whyNoTest(), bad = check.list.filter(p => p.severity === "error");
  if (why) { toast(why); return; }
  if (bad.length) { openFinding(bad[0]); toast(bad.length === 1 ? "One thing has to be fixed before this can be played." : `${bad.length} things have to be fixed before this can be played.`); return; }
  tester(mod.id);
}

// ---- upload: the saved mod in one file, for somebody who runs a server. Nothing is sent ---------------------------
let packing = false;
function whyNoUpload() {
  const m = app.state?.mods?.find(m => m.id === mod.id); // its own maps and skins are worth a file too
  return packing ? "Your mod is being packed" : mod.saving ? "Your mod is being saved" : !changeList().length && !m?.maps && !m?.skins ? "Nothing is changed yet" : "";
}
async function upload() {
  const why = whyNoUpload(), bad = check.list.filter(p => p.severity === "error"), id = mod.id;
  if (why) { toast(why + "."); return; }
  if (bad.length) { openFinding(bad[0]); toast(bad.length === 1 ? "One thing has to be fixed before you can upload this." : `${bad.length} things have to be fixed before you can upload this.`); return; }
  packing = true;
  refresh();
  try {
    if (!await saveMod() || mod.id !== id) return; // the player has been told why
    const r = await call(at("zip", id), { base: mod.base });
    if (mod.id !== id || dialogOpen()) toast(`${r.file} is ready.`, "Show the file", () => showZip(id));
    else packed(id, r);
  } catch (e) {
    if (mod.id !== id) toast(e.message);
    else if (e.code === "errors") { if (e.finding) openFinding(e.finding); toast(e.message); }
    else plain("This mod can't be uploaded", e.message);
  } finally { packing = false; refresh(); }
}
function packed(id, { file, left = [] }) {
  const names = left.slice(0, 6).join(", ") + (left.length > 6 ? ` and ${left.length - 6} more` : "");
  dialog("", "Ready to upload", [
    h("p.lead", null, h("b", null, file), " has your whole mod in it. Nothing was sent yet: give the file to somebody who runs a server. They unpack it into the server's folder ", h("b", null, "mods"), ", and the players get your mod from there."),
    names && h("p.lead", null, "Left out, because a server doesn't send such files: ", names, "."),
    h("p.hint", null, "When you change your mod, make a new zip and send that one too."),
  ], [h("span.gap"), h("button.btn", { onclick: shut }, "Close"), h("button.btn.primary", { onclick: () => showZip(id) }, "Show the file")]);
}
async function showZip(id) { try { await call(at("zip-show", id), {}); } catch (e) { toast(e.message); } }

// leave asks about unsaved work, then runs then()
export function leave(then) {
  if (!mod.doc || !mod.own || !mod.dirty) { then(); return; }
  dialog("", "Save your changes?", h("p.lead", null, h("b", null, mod.doc.title), " has changes that aren't saved."), [
    h("button.btn.ghost", { onclick: async () => { await Promise.race([dropDraft(), new Promise(r => setTimeout(r, 2000))]); shut(); then(); } }, "Don't save"), h("span.gap"),
    h("button.btn", { onclick: shut }, "Keep editing"), h("button.btn.primary", { onclick: async () => { shut(); if (await saveMod()) then(); } }, "Save")]);
}
