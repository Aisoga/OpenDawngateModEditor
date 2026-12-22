// Where an ability's numbers sit in mod.json: a number for each rank in abilities.exceptions, a single one in
// abilities.numbers. An entry is the catalog's (catalog.js). As the compiler reads them: a script's name counts without its
// case, a table's or a number's with it, and of two items for the same one the last counts.
import { entry, cat } from "../catalog.js";
import { need, place, tidy, finder, memory } from "../doc.js";
import { same, sameAll, write, unitTail } from "../format.js";

const lists = { table: ["exceptions", "table"], number: ["numbers", "name"] };
const NORMAL_RANKS = { abilityRanks: 5, ultimateRanks: 3 };
const list = (doc, kind) => { const l = doc?.abilities?.[lists[kind][0]]; return Array.isArray(l) ? l : []; };
const idOf = (x, kind) => String(x?.script).toLowerCase() + "." + x?.[lists[kind][1]];
const idFor = e => e.script.toLowerCase() + "." + e.field;
const kindOf = e => e.kind === "number" ? "number" : "table";

const seen = new WeakMap(); // a document's items by id, made once for each document
function items(doc) {
  let m = seen.get(doc);
  if (!m) {
    m = new Map();
    for (const kind of ["table", "number"]) for (const x of list(doc, kind)) m.set(kind + idOf(x, kind), x);
    seen.set(doc, m);
  }
  return m;
}
export const itemOf = (doc, e) => doc && items(doc).get(kindOf(e) + idFor(e));
// entryOf is the catalog's entry that an item of a list ("exceptions", "numbers") means, if the game has it
export const entryOf = (x, block) => { const f = block === "numbers" ? x?.name : x?.table, e = entry(x?.script, f); return e?.field === f ? e : undefined; };

// ranks says how many ranks a mod gives Q, W and E or the ultimate
export function ranks(doc, slot) {
  const m = slot === "R" ? "ultimateRanks" : "abilityRanks", n = doc?.levelling?.[m];
  return Number.isInteger(n) && n >= 1 && n <= 8 ? n : NORMAL_RANKS[m];
}
export const otherRanks = doc => ranks(doc, "Q") !== NORMAL_RANKS.abilityRanks || ranks(doc, "R") !== NORMAL_RANKS.ultimateRanks;

const stretch = (v, n) => Array.from({ length: n }, (_, i) => v[Math.min(i, v.length - 1)]); // past a table's end the game reads its last entry

// look gives an entry's values as the document has them. ability: the one it is shown in; t: the compiler's answer about
// this table (check.tables), there when a rank count isn't the normal game's.
export function look(doc, e, ability, t) {
  const x = itemOf(doc, e);
  if (kindOf(e) === "number") {
    const mine = x && typeof x.value === "number" ? x.value : null;
    return { normal: e.normal, values: [mine ?? e.normal[0]], mine: mine != null, changed: mine != null && !same(mine, e.normal[0]), auto: false };
  }
  const own = Array.isArray(x?.values) && x.values.length && x.values.every(v => typeof v === "number") ? x.values : null;
  const filled = t && (t.linear || (t.from === "resampled" ? t.values : null)); // the ranks as the compiler fills them in
  const usual = e.normal.length;
  let n = usual;
  if (usual === 1) n = own ? own.length : 1; // a mod may give each rank a number of its own where the game has one for all
  else n = ability?.ranks === usual ? ranks(doc, ability.slot) : filled ? filled.length : Math.max(usual, own ? own.length : 0);
  const normal = stretch(filled && !x?.keep ? filled : e.normal, n);
  const values = own ? stretch(own, n) : normal;
  return { normal, values, mine: !!own, changed: !!own && !sameAll(values, normal), auto: n !== usual && !own, unfilled: n !== usual && !own && !filled };
}

// fewer tidies up after an item was taken out of a list
function fewer(doc, saved, block) {
  // without the block the compiler would no longer fill in the other tables' ranks
  if (otherRanks(doc) && saved?.abilities && !Object.keys(doc.abilities).some(k => k !== block || doc.abilities[k].length)) doc.abilities.resample ??= "linear";
  tidy(doc, saved, "abilities", block);
}

// fill has the compiler fill in the tables' ranks: with other rank counts it does that only for a mod with the block
export function fill(doc) {
  seen.delete(doc);
  if (otherRanks(doc)) doc.abilities ??= { resample: "linear" };
}
// refill follows an edit that changed the rank counts (was: the document before it), and only such a one. Other counts than
// the file's are filled in; with the file's own again what was added for that goes, and with the normal ones a block that
// says nothing else.
export function refill(doc, saved, was) {
  const count = d => ranks(d, "Q") + "/" + ranks(d, "R"), file = count(saved || {}), mem = memory(saved);
  if (count(doc) === count(was)) return;
  seen.delete(doc);
  if (count(was) === file) mem.unfilled = !was.abilities; // else the block is the player's own
  const a = doc.abilities, only = a?.resample === "linear" && Object.keys(a).length === 1;
  if (count(doc) === file && !saved?.abilities && mem.unfilled !== false) {
    if (a?.resample === "linear") { delete a.resample; if (only) delete doc.abilities; }
  } else if (otherRanks(doc)) fill(doc);
  else if (only && (otherRanks(saved || {}) || !saved?.abilities)) delete doc.abilities;
}

// setAll writes an entry's values (null: the normal game's again, so its item goes)
export function setAll(doc, saved, e, values, normal) {
  seen.delete(doc);
  const kind = kindOf(e), [block, field] = lists[kind], id = idFor(e), is = x => idOf(x, kind) === id;
  const l = list(doc, kind), at = l.findLastIndex(is), was = list(saved, kind).findLast(is);
  const alike = (a, b) => idOf(a, kind) === idOf(b, kind);
  const kept = values && was?.keep && sameAll(values, stretch(e.normal, values.length)); // the saved file keeps the normal game's
  if (!values || (sameAll(values, normal) && !kept)) {
    // an item that says the normal game's values again, as the saved file has it
    if (was && at >= 0 && itemSays(was, kind, normal)) { l[at] = structuredClone(was); return; }
    if (at < 0) return;
    doc.abilities[block] = l.filter(x => !is(x));
    fewer(doc, saved, block);
    return;
  }
  if (saved?.abilities && !("resample" in saved.abilities) && doc.abilities?.resample) delete doc.abilities.resample; // see above
  const says = kept || (was && itemSays(was, kind, values));
  let x = says ? structuredClone(was) : at >= 0 ? l[at] : { script: e.script, [field]: e.field };
  if (kind === "number") { if (!says) x.value = values[0]; }
  else if (!says) { x.values = values.slice(); delete x.keep; }
  if (at >= 0) l[at] = x; else place(need(doc, "abilities", block, []), x, saved?.abilities?.[block], is, alike);
}
// drop takes an entry's item out, whatever it says
function drop(doc, saved, kind, e) {
  const block = lists[kind][0], id = idFor(e);
  if (!list(doc, kind).some(x => idOf(x, kind) === id)) return;
  seen.delete(doc);
  doc.abilities[block] = list(doc, kind).filter(x => idOf(x, kind) !== id);
  fewer(doc, saved, block);
}
const itemSays = (x, kind, values) => kind === "number" ? same(x.value, values[0]) : Array.isArray(x.values) && sameAll(x.values, values);

// remover gives the edit that takes the item at a place of this document out, for an item no row shows. It finds the item
// again by what it says (doc.js finder), since the document can be another one by then.
export function remover(doc, block, i) {
  const find = finder(doc.abilities[block], i);
  return (d, saved) => {
    const j = find(d.abilities?.[block]);
    if (j < 0) return;
    seen.delete(d);
    d.abilities[block].splice(j, 1);
    fewer(d, saved, block);
  };
}

// wrongCounts gives the values of a table that counts things (activations, stacks) which aren't whole numbers from the
// catalog's wholeFrom on, or null when all of them are: the game would round them, or the ability would never work
export function wrongCounts(e, values) {
  if (e?.wholeFrom == null || !Array.isArray(values)) return null;
  const bad = values.filter(v => typeof v === "number" && (v < e.wholeFrom || v !== Math.round(v)));
  return bad.length ? { bad, to: values.map(v => Math.max(e.wholeFrom, Math.round(v))) } : null;
}

// changes lists what the document changes, in words: {to: route, key, shaper, pic, title, what, from, now, undo(doc, saved)}
export function changes(doc, tables) {
  const out = [];
  for (const kind of ["table", "number"]) for (const x of list(doc, kind)) {
    const e = entryOf(x, lists[kind][0]);
    if (!e || kindOf(e) !== kind || itemOf(doc, e) !== x) continue;
    if (e.unreleased || x.keep) { // no shaper a player can pick has it; or it is told to stay
      const s = e.home && cat.byId.get(e.home.shaper), set = kind === "number" ? [x.value] : x.values || [], tail = unitTail(e.unit), say = l => l.map(n => write(e, n)).join(" / ") + tail;
      out.push({ to: s ? { page: "shaper", s: s.id, slot: e.home.slot } : { page: "changes" }, key: e.key, shaper: s?.id, pic: e.home?.icon || s?.portrait, title: s ? `${s.name}, ${e.home.name}` : `Nobody's yet: ${e.script}`,
        what: e.name2, from: x.keep ? "fitted to the new ranks" : say(e.normal), now: x.keep ? "stays as in the normal game" : say(set), tip: x.keep ? "fit it to the new ranks" : "", undo: (d, saved) => drop(d, saved, kind, e) });
      continue;
    }
    const s = e.home && cat.byId.get(e.home.shaper), v = look(doc, e, s?.abilities.find(a => a.rows.includes(e)), tables.get(e.id.toLowerCase()));
    if (!v.changed) continue;
    const words = l => l.map(n => write(e, n)).join(" / ") + unitTail(e.unit);
    out.push({ to: s ? { page: "shaper", s: s.id, slot: e.home.slot } : { page: "changes" }, key: e.key, shaper: s?.id, pic: e.home?.icon || s?.portrait, title: s ? `${s.name}, ${e.home.name}` : "Another number",
      what: e.name2, from: words(e.normal), now: words(v.values), undo: (d, saved) => setAll(d, saved, e, null, v.normal) });
  }
  return out;
}
