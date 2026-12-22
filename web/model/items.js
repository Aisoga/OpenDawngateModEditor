// The items: a mod gives an item another price or other numbers for the stats it has. items in mod.json is a list with one
// entry for each changed item; the compiler finds an item without the case of its name.
import { cat } from "../catalog.js";
import { place as putAt, finder, equal } from "../doc.js";
import { same, stored, write, unitTail } from "../format.js";

const list = doc => Array.isArray(doc?.items) ? doc.items : [];
const is = id => e => String(e?.item).toLowerCase() === id.toLowerCase();
const entryOf = (doc, item) => list(doc).find(is(item.item));
export const item = id => cat.items.find(is(String(id)));
export const statOf = name => cat.itemStats.find(s => s.stat === name);

// Each number of an item: its price ("") or a stat
export const PRICE = { label: "Price", unit: "vim", stat: "" };
export const keyOf = (i, s) => `v:items.${i.item}.${s.stat || "price"}`;
export const parts = i => [{ ...PRICE, value: i.price, min: cat.limits.items?.price?.min ?? 1, max: cat.limits.items?.price?.max ?? 20000 }, ...i.stats];
const own = (e, s) => s.stat ? e?.stats?.[s.stat] : e?.price;
export function look(doc, i, s) {
  const v = own(entryOf(doc, i), s), has = typeof v === "number";
  return { value: has ? v : s.value, normal: s.value, changed: has && !same(v, s.value) };
}
const priceIn = i => ({ ...PRICE, value: i.price });
export const priceOf = (doc, i) => look(doc, i, priceIn(i)).value;

// set gives an item a number (null: the normal game's); an entry that says nothing more goes
export function set(doc, saved, i, s, value) {
  let e = entryOf(doc, i);
  const was = entryOf(saved, i), v = value == null || same(value, s.value) ? s.value : s.stat ? value : Math.max(-1e9, Math.min(1e9, Math.round(value)));
  const out = same(v, s.value) && !(typeof own(was, s) === "number" && same(own(was, s), v)); // the saved file can say the normal game's
  if (!e) {
    if (out) return;
    e = { item: i.item };
    if (!Array.isArray(doc.items)) doc.items = [];
    putAt(doc.items, e, list(saved), is(i.item), (a, b) => is(String(b?.item))(a));
  }
  if (s.stat) { if (out) delete e.stats?.[s.stat]; else (e.stats ??= {})[s.stat] = v; if (e.stats && !Object.keys(e.stats).length) delete e.stats; }
  else if (out) delete e.price; else e.price = v;
  if (was && equal({ ...e, item: was.item }, was)) e.item = was.item;
  if (Object.keys(e).length > 1) return;
  doc.items = list(doc).filter(x => x !== e);
  if (!doc.items.length && !(Array.isArray(saved?.items) && !saved.items.length)) delete doc.items;
}
export const typed = (saved, i, s, v) => stored(s, v, [own(entryOf(saved, i), s), s.value]);
export const changedItem = (doc, i) => parts(i).some(s => look(doc, i, s).changed);

export const madeFrom = i => [...new Set(i.from || [])].map(item).filter(Boolean);
export const usedFor = i => cat.items.filter(x => (x.from || []).some(f => is(f)(i)));

const words = (s, v) => (s.stat ? "+" : "") + write(s, v) + unitTail(s.unit);
export function changes(doc) {
  const out = [];
  if (!list(doc).length) return out;
  for (const i of cat.items) {
    if (!entryOf(doc, i)) continue;
    for (const s of parts(i)) {
      const v = look(doc, i, s);
      if (v.changed) out.push({ to: { page: "items", item: i.item }, key: keyOf(i, s), item: i.item, pic: i.icon, title: i.name, what: s.label, from: words(s, v.normal), now: words(s, v.value), undo: (d, saved) => set(d, saved, i, s, null) });
    }
  }
  return out;
}

// statsWords says what an entry gives: "2 Power, 2% Lifedrain"
export const statsWords = stats => Object.entries(stats || {}).map(([n, v]) => { const s = statOf(n); return s ? `${write(s, v)}${s.unit === "%" ? "%" : ""} ${s.label}` : `${v} ${n}`; }).join(", ");
// statProblem says what is wrong with a stat's number, the same for an item and a permanent one: fix(v) sets it
export function statProblem(name, v, fix, away) {
  const s = statOf(name);
  if (!s) return { text: `Items have no stat \u201c${name}\u201d.`, fix: away, fixLabel: "Take it out" };
  if (typeof v !== "number" || v <= 0) return { text: `${s.label} has to be more than 0.`, fix: away, fixLabel: "Take it out" };
  return { text: `At most ${write(s, s.max)}${unitTail(s.unit)}: four times the most an item has.`, fix: () => fix(s.max), fixLabel: "Set to " + write(s, s.max) };
}
export function place(f, doc, edit) {
  const m = /^items(?:\[(\d+)\](.*))?$/.exec(f.path);
  if (!m) return null;
  const all = { to: { page: "items" }, keys: ["v:items"] };
  if (m[1] === undefined) return f.rule === "mod.limit" ? null : { ...all, text: "The mod has an empty list of items.", fix: () => edit("", d => { if (!list(d).length) delete d.items; }), fixLabel: "Take it out" };
  const e = list(doc)[+m[1]], i = item(e?.item), find = finder(list(doc), +m[1]), rest = m[2];
  const away = { fix: () => edit("", d => { const n = find(d.items); if (n >= 0) d.items.splice(n, 1); if (!d.items.length) delete d.items; }), fixLabel: "Take it out" };
  const at = s => i ? { to: { page: "items", item: i.item }, keys: [keyOf(i, s)] } : all;
  switch (f.rule) {
    case "items.twice": return { ...at(PRICE), text: `${i?.name || e.item} is changed twice. Only one of the two can count.`, ...away };
    case "items.price": {
      const v = e.price, p = parts(i || { price: 1, stats: [] })[0], to = v > p.max ? p.max : p.min;
      if (f.severity !== "error") return { ...at(PRICE), text: `A power level is ${doc.economy?.powerLevel?.vim} vim, so ${v % doc.economy?.powerLevel?.vim} vim of this price may count for nothing. That is allowed.` };
      return { ...at(PRICE), text: `${v > p.max ? "At most" : "At least"} ${to} vim.`, fix: () => edit("", (d, s) => i && set(d, s, i, priceIn(i), to)), fixLabel: "Set to " + to };
    }
    case "items.price-tree": {
      const x = /^(.+?) costs (\d+) vim in all and (.+), which is built from it, (\d+):/.exec(f.message), low = item(x?.[1]), high = item(x?.[3]); // the item, and what is built from it
      if (!i || !low || !high) return null;
      const part = i === low, to = +x[part ? 4 : 2];
      return { ...at(PRICE), text: part ? `${high.name} is built from it and costs only ${to}.` : `It is built from ${low.name}, which costs ${to}.`, fix: () => edit("", (d, s) => set(d, s, i, priceIn(i), to)), fixLabel: "Set to " + to, tree: part ? -to : to };
    }
    case "items.stats": case "items.unknown": {
      const n = /^\.stats\.(.+)$/.exec(rest)?.[1], s = i?.stats.find(x => x.stat === n);
      if (!n) return { ...all, text: `The game has no item \u201c${e.item}\u201d that a mod can change.`, ...away };
      const gone = () => edit("", d => { const x = d.items?.[find(d.items)]; if (!x) return; delete x.stats[n]; if (!Object.keys(x.stats).length) delete x.stats; if (Object.keys(x).length < 2) d.items = d.items.filter(y => y !== x); if (!d.items.length) delete d.items; });
      const there = s ? at(s) : { ...at(PRICE), keys: i ? [`v:items.${i.item}`] : all.keys };
      if (i && !s && statOf(n)) return { ...there, text: `${i.name} has no ${statOf(n).label}. A mod changes only the stats an item has.`, fix: gone, fixLabel: "Take it out" };
      return { ...there, ...statProblem(n, e.stats?.[n], v => edit("", (d, sv) => s && set(d, sv, i, s, v)), gone) };
    }
    case "items.item": return i ? { ...at(PRICE), text: "This entry changes nothing.", ...away } : { ...all, text: `\u201c${String(e?.item)}\u201d can't be changed: only Basic, Advanced and Legendary items can.`, ...away };
  }
  return { ...at(PRICE), text: f.message };
}
