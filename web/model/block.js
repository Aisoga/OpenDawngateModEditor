// Members deep in the document by their path ("economy.xp.minions"), and the numbers a sentence shows.
import { same, shown, text, stored } from "../format.js";
import { cat } from "../catalog.js";
import { clone, memory } from "../doc.js";

const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const keys = path => path.split(".");
export const get = (doc, path) => keys(path).reduce((o, k) => isObj(o) && Object.hasOwn(o, k) ? o[k] : undefined, doc);

// put writes a member. undefined takes it out, and with it every block it leaves empty, except where the saved file has
// that block empty too
export function put(doc, saved, path, v) {
  const ks = keys(path), last = ks.pop(), chain = [doc];
  for (const k of ks) {
    const o = chain.at(-1);
    if (!isObj(o[k])) { if (v === undefined) return; o[k] = {}; }
    chain.push(o[k]);
  }
  if (v !== undefined) { chain.at(-1)[last] = v; return; }
  delete chain.at(-1)[last];
  for (let i = ks.length; i > 0 && !Object.keys(chain[i]).length; i--) {
    const was = get(saved, ks.slice(0, i).join("."));
    if (isObj(was) && !Object.keys(was).length) return;
    delete chain[i - 1][ks[i - 1]];
  }
}

// off takes a member out that a switch or a card can bring back; had gives what it was then, else what the saved file has.
// as: which of several cards it is for
export function off(doc, saved, path, as = "") { keep(doc, saved, path, as); put(doc, saved, path); }
export function keep(doc, saved, path, as = "") { const v = get(doc, path); if (v !== undefined) memory(saved)[path + "/" + as] = clone(v); }
export const had = (saved, path, as = "") => clone(memory(saved)[path + "/" + as] ?? get(saved, path));

// the catalog has its limits as blocks within blocks, a block's last names in one ("respawn.base")
function limitOf(path) {
  let l = cat.limits;
  for (let ks = keys(path); ks.length; ks = ks.slice(1)) { if (Object.hasOwn(l, ks.join("."))) return l[ks.join(".")]; l = l[ks[0]]; if (!isObj(l)) break; }
  return {};
}

// num describes one number of the document:
//   path; name: what it is, for a reader and the list of changes; limit: its place in the catalog's limits
//   normal: what a mod without it plays (undefined: nothing); own: a set one counts as a change at any value, since a map
//   can have one of its own; percent, whole, unit, step (an arrow key's)
export function num(path, name, o = {}) {
  const limit = limitOf(o.limit || path);
  const n = { path, key: "v:" + path, name, unit: "", entry: { factor: o.percent ? 100 : 1 }, min: limit.min, max: limit.max, normal: limit.default, ...o };
  n.get = doc => get(doc, path);
  n.value = doc => n.get(doc) ?? n.normal;
  n.is = doc => { const v = n.get(doc); return v !== undefined && (n.own || n.normal === undefined || !same(v, n.normal)); };
  n.set = (doc, saved, v) => {
    if (n.whole) v = Math.max(-1e9, Math.min(1e9, Math.round(v))); // with any other the compiler can't read the mod at all
    put(doc, saved, path, !n.own && n.normal !== undefined && same(v, n.normal) && !same(n.get(saved) ?? NaN, v) ? undefined : v);
  };
  n.reset = (doc, saved) => { const v = n.get(saved); put(doc, saved, path, !n.own && n.normal !== undefined && v !== undefined && same(v, n.normal) ? v : undefined); };
  n.stored = (typed, saved) => stored(n.entry, typed, [n.get(saved), n.normal]);
  n.shown = v => shown(n.entry, v);
  n.words = v => v === undefined ? "" : text(n.shown(v)) + (n.percent ? "%" : n.unit ? " " + n.unit : "");
  return n;
}
// outside gives the end of the range that a value of this number is past, or null
export const outside = (n, v) => typeof v === "number" && v > n.max ? n.max : typeof v === "number" && v < n.min ? n.min : null;
