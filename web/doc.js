// The mod's document: comparing, copying and changing it without touching what the page doesn't know.
export const clone = v => structuredClone(v);

export function equal(a, b) {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => equal(x, b[i]));
  const k = Object.keys(a);
  return k.length === Object.keys(b).length && k.every(x => Object.hasOwn(b, x) && equal(a[x], b[x]));
}

// A member that is null says nothing: the compiler takes it as left out. parse leaves those out of the document, so that no
// screen has to know them, and lists where they stood; withNulls puts them back, so that the file keeps them. (A permanent
// stat's name is one with nothing in it, which the compiler refuses: that stays.) Entries of lists stay as they are.
const NAMES = "economy.permanentStats.stats";
export function parse(text) { const nulls = []; return { doc: bare(JSON.parse(text), nulls), nulls }; }
export function bare(doc, nulls = [], path = []) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc) || path.join(".") === NAMES) return doc;
  for (const k of Object.keys(doc)) if (doc[k] === null) { delete doc[k]; nulls.push([...path, k]); } else bare(doc[k], nulls, [...path, k]);
  return doc;
}
export function withNulls(doc, nulls) {
  for (const path of nulls) {
    const last = path.at(-1), o = path.slice(0, -1).reduce((x, k) => x && typeof x === "object" && Object.hasOwn(x, k) ? x[k] : undefined, doc);
    if (o && typeof o === "object" && !Array.isArray(o) && !Object.hasOwn(o, last)) o[last] = null;
  }
  return doc;
}

// memory is what the controls remember about an open mod: what a switch, a card or a step took away, for the way back.
// It belongs to the saved document, and passOn gives it to the next one when the mod is saved.
const memories = new WeakMap();
export const passOn = (from, to) => { if (from) memories.set(to, memory(from)); };
export function memory(saved) {
  if (!saved) return {};
  if (!memories.has(saved)) memories.set(saved, {});
  return memories.get(saved);
}

// place puts an item into a list where the saved file has it (saved: that list there, or nothing; is(x): x is the item),
// so that a value changed and changed back leaves the file as it was. A new one goes to the end.
export function place(list, item, saved, is, alike) {
  const at = saved ? saved.findIndex(is) : -1;
  if (at < 0) { list.push(item); return; }
  for (let i = at - 1; i >= 0; i--) {
    const j = list.findIndex(x => alike(x, saved[i]));
    if (j >= 0) { list.splice(j + 1, 0, item); return; }
  }
  for (let i = at + 1; i < saved.length; i++) {
    const j = list.findIndex(x => alike(x, saved[i]));
    if (j >= 0) { list.splice(j, 0, item); return; }
  }
  list.push(item);
}

// need gives the list or object at doc[a][b], made when it is missing
export function need(doc, a, b, empty) {
  const o = doc[a] && typeof doc[a] === "object" ? doc[a] : (doc[a] = {});
  return o[b] && typeof o[b] === "object" ? o[b] : (o[b] = empty);
}

// tidy takes doc[a][b] and then doc[a] away when they are empty, except where the saved file has them empty too
const hollow = v => v != null && typeof v === "object" && Object.keys(v).length === 0;
export function tidy(doc, saved, a, b) {
  if (doc[a] && hollow(doc[a][b]) && !hollow(saved?.[a]?.[b])) delete doc[a][b];
  if (hollow(doc[a]) && !hollow(saved?.[a])) delete doc[a];
}

// finder remembers the item at a place of a list by what it says, and gives a function that finds it in a later list (-1:
// it is gone). Of several that say the same it is the one at the same place among them; with fewer of them it is gone.
export function finder(list, i) {
  const item = clone(list[i]), like = l => l.flatMap((x, j) => equal(x, item) ? [j] : []), was = like(list), n = was.indexOf(i);
  return l => { const now = Array.isArray(l) ? like(l) : []; return now.length < was.length ? -1 : now[n]; };
}
