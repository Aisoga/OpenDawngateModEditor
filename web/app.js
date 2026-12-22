// The mod editor's page: it asks the backend for its state, reads the catalog once, and knows the keys and the window.
import { call, silent } from "./api.js";
import { setCatalog, cat } from "./catalog.js";
import { setArt, dialogOpen, escape } from "./ui.js";
import { mod, undo, redo, keepLocal } from "./store.js";
import { retry } from "./check.js";
import { testing, showTest } from "./test.js";
import { app, go, refresh, catalogCame, saveMod, leave, lookAtDisk } from "./shell.js";

let timer, reading = false, drawn = false;
export async function look() {
  clearTimeout(timer);
  let s = null;
  try { s = app.state = await call("/api/state"); } catch { /* the screens say that nothing answers */ }
  if (s?.compiler?.state === "ready") {
    if (!cat && !reading) {
      reading = true;
      call("/api/catalog").then(c => { setCatalog(c); catalogCame(); }).catch(() => {}).finally(() => { reading = false; });
    }
    retry();
  }
  if (s) setArt(!!s.art?.ready);
  if (drawn) refresh();
  if (s?.test && !s.test.enabled) showTest(); // one that runs already: the page was loaded again, or its start never answered
  timer = setTimeout(look, !s || silent || !cat || s.compiler?.state !== "ready" ? 1000 : 3000);
}

async function begin() {
  testing(look);
  const show = () => { if (!drawn) { drawn = true; go({ page: "start" }); window.modWindow.shown(); } };
  const late = setTimeout(show, 600); // a slow first answer: the empty screen meanwhile
  await look();
  clearTimeout(late);
  show();
}

addEventListener("keydown", e => {
  if (e.key === "Escape" && escape()) { e.preventDefault(); return; }
  if (!e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "s") { e.preventDefault(); if (mod.doc && mod.own && !dialogOpen()) saveMod(); return; }
  if (!mod.doc || !mod.own || dialogOpen()) return;
  if (k === "z" && !e.shiftKey) undo(); else if (k === "y" || k === "z") redo(); else return;
  e.preventDefault();
});
addEventListener("focus", () => { if (app.state) lookAtDisk(); });

const hooks = window.modWindow.hooks;
hooks.unsaved = () => !!mod.doc && mod.own && mod.dirty;
hooks.ask = () => leave(() => window.modWindow.leave());
hooks.draft = keepLocal;

const test = new URLSearchParams(location.search).get("selftest");
if (test) import("./selftest/run.js").then(m => m.run(test, begin)); else begin();
