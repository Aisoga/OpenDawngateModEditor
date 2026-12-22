// The page's pieces: making elements, keeping them up to date, dialogs, the toast, and the rows of number boxes.
// A screen builds its elements once a visit; what can change is written by a watcher (Scope.watch), which runs again
// after every change and touches only what differs. So the box being typed in is never replaced.
import { same, text, read } from "./format.js";
import { endVisit } from "./store.js";
import { problemsAt } from "./check.js";

// h("div.a.b", {onclick, title}, ...children): null, undefined and booleans are left out
export function h(tag, at, ...kids) {
  const [name, ...cls] = tag.split("."), e = document.createElement(name || "div");
  if (cls.length) e.className = cls.join(" ");
  for (const [k, v] of Object.entries(at || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") || (k in e && k !== "list")) e[k] = v; else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...nodes(kids));
  return e;
}
export const nodes = kids => [kids].flat(9).filter(k => k != null && k !== false && k !== true);
export const svg = d => { const t = document.createElement("template"); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return t.content.firstChild; };
export const ICON = {
  undo: '<path d="M8 5L4 9l4 4M4 9h9a6 6 0 010 12h-2"/>', redo: '<path d="M16 5l4 4-4 4M20 9h-9a6 6 0 000 12h2"/>',
  stats: '<path d="M4 20V12M10 20V5M16 20v-9M21 20H3"/>', sword: '<path d="M19 4l-9 9M19 4v4L11 15M19 4h-4L8 12M6 12l6 6M9 15l-5 5"/>',
  bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
};

export class Scope {
  #fns = [];
  watch(fn) { this.#fns.push(fn); fn(); }
  run() { for (const f of this.#fns) f(); }
  // part fills node with what build(scope) gives, and again only when key() changes
  part(node, key, build) {
    let k, inner;
    this.watch(() => {
      const n = key();
      if (inner && n === k) { inner.run(); return; }
      k = n;
      inner = new Scope();
      node.replaceChildren(...nodes(build(inner)));
    });
    return node;
  }
}
export function put(e, s) { if (e.textContent !== s) e.textContent = s; }

// ---- a picture of the game's, or an empty frame until there is one -------------------------------------------------
let art = false;
export function setArt(on) { art = on; }
export function picture(scope, key, cls = "") {
  const box = h("span.none" + cls);
  if (!key) return box;
  const i = h("img", { alt: "", draggable: false });
  i.onerror = () => i.replaceWith(box);
  scope.watch(() => { if (art && !i.src) { i.src = `/art/${key}.png`; if (!i.isConnected && box.isConnected) box.replaceWith(i); } });
  return art ? i : box;
}

// ---- dialogs and the toast ----------------------------------------------------------------------------------------
const $ = id => document.getElementById(id);
let before = null, shutWith = null;
// dialog shows one: cls ("" or "wide"), its title, what is in it, its buttons. Escape runs onEscape (left out: it closes)
export function dialog(cls, title, body, buttons, onEscape) {
  const d = h("div.dialog" + (cls ? "." + cls : ""), { role: "dialog", "aria-modal": "true", "aria-label": title, tabIndex: -1 },
    h("h2", null, title), body, h("div.actions", null, buttons));
  if (!$("eveil").firstChild) before = document.activeElement;
  shutWith = onEscape || shut;
  $("ebody").inert = true;
  $("eveil").replaceChildren(d);
  (d.querySelector("input, .btn.primary") || d.querySelector("button") || d).focus();
  return d;
}
export function shut() {
  if (!$("eveil").firstChild) return;
  $("eveil").replaceChildren();
  $("ebody").inert = false;
  if (before?.isConnected) before.focus();
  before = shutWith = null;
}
export const dialogOpen = () => !!$("eveil").firstChild;
export const escape = () => { if (shutWith) { shutWith(); return true; } return false; };

let timer;
export function toast(t, label, act) {
  const e = $("toast");
  e.replaceChildren(...nodes([t, label && h("button", { onclick: () => { e.classList.remove("on"); act(); } }, label)]));
  e.classList.add("on");
  clearTimeout(timer);
  timer = setTimeout(() => e.classList.remove("on"), label ? 12000 : 2600);
}

// ---- numbers ------------------------------------------------------------------------------------------------------
// typing: the row whose box is being typed in and when the last key came. A new problem under it waits for a pause.
const typing = { key: "", at: 0 };
const PAUSE = 800;
let later = null;
export function setRefresh(fn) { later = fn; }
let lit = "", focused = "";
const lights = new Set();
// the row under the mouse, else the one with the focus: its numbers are lit in the text players read
export function light(key) { lit = key; for (const f of lights) f(); }
export const litKey = () => lit || focused;
export const onLight = fn => { lights.clear(); if (fn) lights.add(fn); };

// field is the box of one number. o.state() gives {value (shown), changed, off}; o.set(typed) and o.step(+1 or -1) change
// it; o.k names it (data-k), o.row is its row, o.bad() says that the row has an error.
export function field(scope, o) {
  const f = h("input.in", { inputMode: "decimal", autocomplete: "off", spellcheck: false, "aria-label": o.name });
  f.dataset.k = o.k;
  let open = false, busy = false, held = null; // open: typed in, and held is the value its text stands for
  const write = v => { const t = text(v); if (f.value !== t) f.value = t; };
  const close = () => { open = false; typing.key = ""; endVisit(); write(o.state().value); };
  f.onfocus = () => { focused = o.row; light(lit); f.select(); };
  f.oninput = () => {
    const v = read(f.value);
    open = true;
    typing.key = o.row; typing.at = performance.now();
    busy = true;
    if (v != null) o.set(v);
    busy = false;
    held = o.state().value;
  };
  f.onblur = () => { if (focused === o.row) focused = ""; close(); light(lit); later?.(); };
  f.onkeydown = e => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); close(); o.step(e.key === "ArrowUp" ? 1 : -1); endVisit(); f.select(); }
    else if (e.key === "Enter") { close(); f.select(); later?.(); }
  };
  scope.watch(() => {
    const s = o.state();
    f.disabled = !!s.off;
    if (!busy && (!open || !same(s.value, held))) { open = false; write(s.value); }
    f.classList.toggle("ch", !!s.changed);
    f.setAttribute("aria-invalid", String(!!o.bad?.()));
  });
  return f;
}
// box is a field with its rank above and the normal game's value (state().normal) under it; auto: a filled-in one
export function box(scope, o) {
  const small = h("small", { title: "The normal game's value" });
  const e = h("div.box", null, o.head && h("em", null, o.head), h("div.f" + (o.unit ? ".u" : ""), null, field(scope, o), o.unit && h("span", null, o.unit)), small);
  scope.watch(() => {
    const s = o.state();
    e.classList.toggle("ch", !!s.changed);
    e.classList.toggle("auto", !!s.auto && !s.changed);
    e.classList.toggle("bad", !!o.bad?.());
    put(small, (s.changed ? "normal " : "") + text(s.normal));
    e.title = s.hint || "";
  });
  return e;
}
// how far an arrow key goes
export const stepOf = normal => Math.abs(normal) >= 20 ? 5 : normal === Math.round(normal) ? 1 : 0.5;

// problemLines keeps node filled with the lines of a row's problems, each with its Fix (o.fix(problem) runs it).
// It gives "is there an error to show": a new one under the box being typed in counts only after a pause.
export function problemLines(scope, node, key, readOnly) {
  let shownKey = "", bad = false;
  scope.watch(() => {
    const list = problemsAt(key), sign = list.map(p => p.severity + p.text + (p.fixLabel || "")).join("\n");
    if (sign !== shownKey && list.length && typing.key === key) {
      const rest = typing.at + PAUSE - performance.now();
      if (rest > 0) { setTimeout(() => later?.(), rest + 5); return; }
    }
    if (sign !== shownKey) {
      shownKey = sign;
      node.replaceChildren(...list.map(p => problem(p, readOnly)));
    }
    bad = list.some(p => p.severity === "error");
  });
  return () => bad;
}
// problemList shows problems that no field shows; list(): those of the screen
export const problemList = (scope, list, readOnly) => scope.part(h("div"), () => JSON.stringify(list().map(p => [p.severity, p.text, p.fixLabel])), () => list().map(p => problem(p, readOnly)));
export const problem = (p, readOnly) => h("div.prob" + (p.severity === "error" ? "" : ".warn"), { role: "status" }, h("span", null, p.text),
  p.fix && !readOnly && h("button.btn.small", { onclick: p.fix }, p.fixLabel));

export const back = (scope, on, act, title = "Back to the normal game's value") => {
  const b = h("button.mini.back", { title, "aria-label": title, onclick: act }, "\u21ba");
  scope.watch(() => { const v = on(); b.classList.toggle("none", !v); });
  return b;
};
