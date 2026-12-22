// Sentences with numbers, switches, steppers and cards: the pieces of the screens that aren't about one shaper.
import { h, field, back, problemLines, toast, nodes, put as write } from "./ui.js";
import { mod, edit, undo } from "./store.js";
import { clone } from "./doc.js";
import { text } from "./format.js";

export const lines = (scope, key) => { const e = h("div"); problemLines(scope, e, key, !mod.own); return e; };

// say is one sentence. parts: texts, elements and numbers (model/block.js num). o.normal(n) says what the small text after
// it tells about its number; o.reset(doc, saved) and o.changed() are the way back when it isn't "each number by itself"
export function say(scope, parts, o = {}) {
  const ro = !mod.own, nums = parts.filter(p => p?.path), under = nums.map(() => h("div.under"));
  const e = h("div.say", null, parts.map(p => {
    if (!p?.path) return p;
    const bad = problemLines(scope, under[nums.indexOf(p)], p.key, ro);
    const f = field(scope, { k: p.key + "/0", row: p.key, name: p.name, bad, state: () => ({ value: p.value(mod.doc) === undefined ? 0 : p.shown(p.value(mod.doc)), changed: p.is(mod.doc), off: ro || o.off?.() }),
      set: v => edit(p.key, (d, s) => p.set(d, s, p.stored(v, s))),
      step: n => edit("", (d, s) => p.set(d, s, p.stored(Math.max(0, +(p.shown(p.value(d) ?? 0) + n * (p.step || (p.percent ? 5 : 1))).toFixed(4)), s))) });
    if (p.wide) f.classList.add("wide");
    scope.watch(() => f.classList.toggle("auto", !!p.own && p.get(mod.doc) === undefined));
    return f;
  }));
  const changed = o.changed || (() => nums.some(n => n.is(mod.doc)));
  if (!ro && o.reset !== false) e.append(back(scope, changed, () => edit("", o.reset || ((d, s) => nums.forEach(n => n.reset(d, s)))), o.back));
  const small = h("small");
  scope.watch(() => write(small, changed() ? o.normal ? o.normal() : nums.length === 1 && nums[0].normal !== undefined ? "normal: " + text(nums[0].shown(nums[0].normal)) : "" : ""));
  e.append(small);
  return [e, ...under];
}

// check is a box to tick. o: {key: the row it belongs to, on(), set(on), off()}
export function check(scope, label, o) {
  const i = h("input", { type: "checkbox", onchange: () => { o.set(i.checked); i.checked = !!o.on(); } });
  i.dataset.k = o.key + "/on";
  scope.watch(() => { i.checked = !!o.on(); i.disabled = !mod.own || !!o.off?.(); });
  return h("label.check", null, i, h("i"), ...nodes([label]));
}

// cards are choices next to each other. list: [{id, title, line}]; now(): the id of the one that is on
export function cards(scope, key, list, now, choose, cls = "") {
  return h("div.pick" + cls, { role: "group" }, list.map(c => {
    const b = h("button", { onclick: () => { if (mod.own && now() !== c.id) choose(c.id); } }, h("b", null, c.title), c.line && h("span", null, c.line));
    b.dataset.k = key + "/" + c.id;
    scope.watch(() => { const on = now() === c.id; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); b.disabled = !mod.own && !on; });
    return b;
  }));
}

// stepper is a small whole number between two buttons. o: {key, name, get(), normal (NaN: it has none), can(n), set(n)}
export function stepper(scope, o) {
  const b = h("b"), go = d => { const v = o.get() + d; if (mod.own && o.can(v)) o.set(v); };
  const button = (d, t, word) => { const x = h("button", { "aria-label": `${o.name}: ${word}`, onclick: () => go(d) }, t); x.dataset.k = `${o.key}/${d < 0 ? "less" : "more"}`; scope.watch(() => { x.disabled = !mod.own; x.classList.toggle("end", !o.can(o.get() + d)); }); return x; };
  const e = h("span.step", { role: "group", "aria-label": o.name }, button(-1, "\u2212", "less"), b, button(1, "+", "more"));
  scope.watch(() => { write(b, String(o.get())); e.classList.toggle("ch", !Number.isNaN(o.normal) && o.get() !== o.normal); });
  return e;
}

// lost runs an edit that throws away something the player had set by hand, and says so with the way back
export function lost(what, block, act) {
  const id = mod.id, was = mod.doc[block] === undefined ? undefined : clone(mod.doc[block]);
  act();
  const after = mod.doc;
  toast(what, "Undo", () => {
    if (mod.id !== id) return;
    if (mod.doc === after) undo(); else edit("", d => { if (was === undefined) delete d[block]; else d[block] = was; });
  });
}
