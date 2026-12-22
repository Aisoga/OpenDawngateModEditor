// Where a shaper's stats sit in mod.json: shapers.edits, one edit for a member and the shapers it names, and the block
// shapers.health. The format takes one edit for each member and shaper, so what counts for everybody but the shapers with
// a value of their own is written as an edit that names all the others.
import { cat } from "../catalog.js";
import { equal, need, place, tidy, finder } from "../doc.js";
import { same, text, write, unitTail } from "../format.js";

// The rows of a shaper's stats: the member at level 1, the one for each level
const ROWS = [
  ["Health", "baseHealth", "healthPerLevel"], ["Armor", "basePhysicalDamageReduction", "physicalDamageReductionPerLevel"],
  ["Magic Resistance", "baseMagicalDamageReduction", "magicalDamageReductionPerLevel"], ["Health every 5 seconds", "baseHealthRegen", "healthRegenPerLevel"],
  ["Power", "basePower", "powerPerLevel"], ["Movement Speed", "baseMovementSpeed", null], ["Attack Speed", null, "attackSpeedPercentPerLevel"],
  ["Basic attack damage", null, "basicAttackDamagePerLevel"], ["Resource", "baseResourcePoints", "resourcePointsPerLevel"],
  ["Resource every 5 seconds", "baseResourcePointRegen", null],
];
const RESOURCE = /^Resource/;

// rows: [{label, key, main, base, per}] with the shaper's stats of the catalog; a member the table above doesn't know
// has a row of its own
export function rows(s) {
  const by = new Map(s.stats.map(x => [x.member, x])), out = [];
  for (const [label, b, p] of ROWS) {
    const base = by.get(b), per = by.get(p);
    by.delete(b); by.delete(p);
    if (!base && !per) continue;
    out.push({ label, base, per, main: !(RESOURCE.test(label) && !base?.value && !per?.value) }); // a shaper without a resource
  }
  for (const x of by.values()) out.push({ label: x.label, base: x, per: null, main: x.main !== false });
  for (const r of out) r.key = `s:${s.id}.${(r.base || r.per).member}`;
  return out;
}
const labelOf = member => ROWS.find(r => r[1] === member || r[2] === member)?.[0] || cat.shapers[0]?.stats.find(x => x.member === member)?.label || "A stat";

const edits = doc => Array.isArray(doc?.shapers?.edits) ? doc.shapers.edits : [];
const names = e => Array.isArray(e.shapers) ? e.shapers : null; // null: everybody
const covers = (e, id) => !names(e) || names(e).includes(id);
const own = (e, id) => names(e)?.length === 1 && names(e)[0] === id;

// everybody is the edit of a member that counts for all shapers but those with an edit of their own (or null)
export function everybody(doc, member) {
  const all = edits(doc).filter(e => e.member === member);
  return all.find(e => !names(e)) || all.find(e => {
    if (names(e).length * 2 <= cat.shapers.length) return false;
    return cat.shapers.every(s => names(e).includes(s.id) || all.some(o => o !== e && covers(o, s.id)));
  }) || null;
}
export const healthBlock = doc => { const b = doc?.shapers?.health; return b && typeof b === "object" ? b : null; };
const HEALTH = ["baseHealth", "healthPerLevel"];

function byBlock(b, s, member) { // as the compiler works it out: more (or less) at level 1, the normal game's at sameAt
  const base = s.stats.find(x => x.member === "baseHealth")?.value ?? 0, per = s.stats.find(x => x.member === "healthPerLevel")?.value ?? 0;
  const f = typeof b.level1 === "number" ? b.level1 : 1, at = b.sameAt >= 2 ? b.sameAt : 20;
  return member === "baseHealth" ? f * base : per - (f - 1) * base / (at - 1);
}
const result = (e, stat) => typeof e.set === "number" ? e.set : typeof e.scale === "number" ? stat.value * e.scale : stat.value;

// look: {value, normal, inherited: the value without an edit of its own, changed: it has one, all: it follows everybody's}
export function look(doc, s, stat) {
  const block = HEALTH.includes(stat.member) && healthBlock(doc);
  if (block) { const v = byBlock(block, s, stat.member); return { value: v, normal: stat.value, inherited: v, changed: false, all: true, locked: true }; }
  const every = everybody(doc, stat.member), mine = edits(doc).find(e => e !== every && e.member === stat.member && covers(e, s.id));
  const inherited = every && covers(every, s.id) || every && mine ? result(every, stat) : stat.value;
  const value = mine ? result(mine, stat) : inherited;
  return { value, normal: stat.value, inherited, changed: !!mine && !same(value, inherited), mine: !!mine, all: !mine && !same(value, stat.value) };
}

const sameNames = (a, b) => a === b || (a && b && a.length === b.length && a.every(x => b.includes(x)));
const alike = (a, b) => a?.member === b?.member && sameNames(names(a), names(b));
// settle writes an edit the way the saved file has it when it says the same, and puts it where it is there
function settle(doc, saved, e, isNew) {
  const was = edits(saved).find(x => alike(x, e)), l = need(doc, "shapers", "edits", []);
  if (was && was.set === e.set && was.scale === e.scale) { for (const k of Object.keys(e)) delete e[k]; Object.assign(e, structuredClone(was)); }
  if (isNew) place(l, e, edits(saved), x => alike(x, e), alike);
}
function drop(doc, saved, e) {
  doc.shapers.edits = edits(doc).filter(x => x !== e);
  tidy(doc, saved, "shapers", "edits");
}
function leave(e, id) { e.shapers = (names(e) || cat.shapers.map(s => s.id)).filter(x => x !== id); }
function join(e, id, saved) {
  if (!names(e)) return;
  e.shapers = cat.shapers.map(s => s.id).filter(x => x === id || names(e).includes(x)).concat(names(e).filter(x => !cat.byId.has(x)));
  const full = cat.shapers.every(s => names(e).includes(s.id));
  if (full && !edits(saved).some(x => names(x) && alike(x, e))) delete e.shapers;
}

// set gives one shaper a value of its own (null: none, so what counts for everybody or the normal game's)
export function set(doc, saved, s, stat, value) {
  const member = stat.member, v = look(doc, s, stat);
  if (v.locked) return;
  const every = everybody(doc, member), mine = edits(doc).find(e => e !== every && e.member === member && covers(e, s.id));
  if (value == null || same(value, v.inherited)) {
    if (!mine) return;
    if (own(mine, s.id)) drop(doc, saved, mine); else { leave(mine, s.id); settle(doc, saved, mine); }
    if (every && names(every)) { join(every, s.id, saved); settle(doc, saved, every); }
    return;
  }
  // back into a group of the saved file that has this value, else an edit of its own
  const inSaved = g => edits(saved).find(x => x.member === member && names(x)?.length > 1 && names(x).includes(s.id) && names(g).every(n => names(x).includes(n)) && x.set === g.set && x.scale === g.scale);
  const group = edits(doc).find(e => e !== every && e !== mine && e.member === member && names(e) && same(result(e, stat), value) && inSaved(e));
  if (group) {
    const was = inSaved(group);
    for (const e of [mine, every]) if (e && covers(e, s.id)) { if (own(e, s.id)) drop(doc, saved, e); else { leave(e, s.id); settle(doc, saved, e); } }
    group.shapers = names(was).filter(n => n === s.id || names(group).includes(n));
    settle(doc, saved, group);
    return;
  }
  if (mine && own(mine, s.id)) {
    delete mine.scale;
    mine.set = value;
    const was = edits(saved).find(x => alike(x, mine)); // the saved file says it by a factor
    if (was && typeof was.scale === "number" && same(result(was, stat), value)) { delete mine.set; mine.scale = was.scale; }
    settle(doc, saved, mine);
    return;
  }
  for (const e of [mine, every]) if (e && covers(e, s.id)) { leave(e, s.id); settle(doc, saved, e); }
  settle(doc, saved, { shapers: [s.id], member, set: value }, true);
}

// ---- all shapers --------------------------------------------------------------------------------------------------
// setEverybody: a factor on a member for all shapers but those with a value of their own (1 or null: none)
function setMember(doc, saved, member, how, value) {
  let e = everybody(doc, member);
  if (value == null || (how === "scale" && same(value, 1))) { if (e) drop(doc, saved, e); return; }
  if (e) { delete e.set; delete e.scale; e[how] = value; settle(doc, saved, e); return; }
  const alone = cat.shapers.filter(s => edits(doc).some(x => x.member === member && covers(x, s.id))).map(s => s.id);
  e = { member, [how]: value };
  if (alone.length) e = { shapers: cat.shapers.map(s => s.id).filter(id => !alone.includes(id)), ...e };
  if (alone.length < cat.shapers.length) settle(doc, saved, e, true);
}
export const factor = (doc, member) => { const e = everybody(doc, member); return e ? typeof e.scale === "number" ? e.scale : null : 1; };
// health: the one factor on both members, 1 without, or null when they differ (another program wrote it so)
export function health(doc) { const a = factor(doc, HEALTH[0]), b = factor(doc, HEALTH[1]); return a != null && b != null && same(a, b) ? a : null; }
export const setHealth = (doc, saved, f) => HEALTH.forEach(m => setMember(doc, saved, m, "scale", f));
export const setFactor = (doc, saved, member, f) => setMember(doc, saved, member, "scale", f);
export const setValue = (doc, saved, member, v) => setMember(doc, saved, member, "set", v);
export function setBlock(doc, saved, member, v) {
  if (!healthBlock(doc)) return; // taken away since
  if (member === "sameAt") v = Math.max(0, Math.min(99, Math.round(v))); // a level is a whole number: with any other the compiler can't read the mod at all
  doc.shapers.health[member] = v;
  if (member === "sameAt" && v === 20 && !("sameAt" in (saved?.shapers?.health || {}))) delete doc.shapers.health.sameAt; // 20 is what a left-out one means
}
// plain turns the health block into the sentence of all shapers: the same factor at every level (null: takes it away)
export function plain(doc, saved, f) {
  if (!healthBlock(doc)) return;
  delete doc.shapers.health;
  if (Object.keys(doc.shapers).length === 0) delete doc.shapers;
  if (f != null) setHealth(doc, saved, f);
}
// others: the members but health and speed that an edit changes for everybody: [{member, label, stat, e}]
export function others(doc) {
  const out = [], seen = new Set(health(doc) == null ? [] : HEALTH);
  seen.add("baseMovementSpeed");
  for (const e of edits(doc)) {
    if (!e?.member || seen.has(e.member)) continue;
    seen.add(e.member);
    const all = everybody(doc, e.member), stat = cat.shapers[0]?.stats.find(x => x.member === e.member);
    if (all && stat) out.push({ member: e.member, label: stat.label, stat, how: typeof all.scale === "number" ? "scale" : "set" });
  }
  if (factor(doc, "baseMovementSpeed") == null) { const stat = cat.shapers[0]?.stats.find(x => x.member === "baseMovementSpeed"); if (stat) out.push({ member: stat.member, label: stat.label, stat, how: "set" }); }
  return out;
}
// saidFor lists the keys of the sentences that All shapers has for a document
export const saidFor = doc => [(healthBlock(doc) || health(doc) != null) && "a:health", factor(doc, "baseMovementSpeed") != null && "a:baseMovementSpeed", ...others(doc).map(o => "a:" + o.member)].filter(Boolean);
export const everyValue = (doc, member) => { const e = everybody(doc, member); return e?.set ?? e?.scale; };

// range of a factor for everybody: every shaper's value stays in its own range
export function factorRange(members) {
  let lo = 0, hi = cat.limits.shapers?.scale?.max ?? 100;
  for (const s of cat.shapers) for (const x of s.stats) if (members.includes(x.member) && x.value > 0) { lo = Math.max(lo, x.min / x.value); hi = Math.min(hi, x.max / x.value); }
  return [lo, hi];
}
export const editAt = (doc, i) => edits(doc)[i];
export const isEverybody = (doc, e) => everybody(doc, e.member) === e;
export const shapersOf = e => names(e) || [];
// remover gives the edit that takes the edit at a place of this document out, found again by what it says
export function remover(doc, i) {
  const find = finder(edits(doc), i);
  return (d, saved) => { const j = find(edits(d)); if (j >= 0) drop(d, saved, edits(d)[j]); };
}

// changes, as model/abilities.js gives them
export function changes(doc) {
  const out = [], pct = f => text(f * 100) + "%";
  const block = healthBlock(doc), all = (key, what, from, now, undo) => out.push({ to: { page: "all" }, key, title: "All shapers", what, from, now, undo });
  if (block) all("a:health", "Health at level 1", "100%", `${pct(block.level1 ?? 1)}, normal again at level ${block.sameAt ?? 20}`, (d, s) => plain(d, s, null));
  else { const f = health(doc); if (f != null && !same(f, 1)) all("a:health", "Health", "100%", pct(f), (d, s) => setHealth(d, s, null)); }
  const speed = factor(doc, "baseMovementSpeed");
  if (speed != null && !same(speed, 1)) all("a:baseMovementSpeed", "Movement Speed", "100%", pct(speed), (d, s) => setFactor(d, s, "baseMovementSpeed", null));
  for (const o of others(doc)) { const v = everyValue(doc, o.member); all("a:" + o.member, o.label, o.how === "scale" ? "100%" : "each their own", o.how === "scale" ? pct(v) : write(o.stat, v) + unitTail(o.stat.unit), (d, s) => setMember(d, s, o.member, "scale", null)); }
  const touched = new Set(edits(doc).flatMap(e => names(e) || []));
  for (const s of cat.shapers) {
    if (!touched.has(s.id)) continue;
    for (const r of rows(s)) {
      const parts = [r.base, r.per].filter(Boolean), v = parts.map(p => look(doc, s, p));
      if (!v.some(x => x.changed)) continue;
      const say = of => parts.map((p, i) => (p === r.per ? r.base ? `(+${write(p, of(v[i]))}${unitTail(p.unit)} per level)` : `${write(p, of(v[i]))}${unitTail(p.unit)} per level` : write(p, of(v[i])) + unitTail(p.unit))).join(" ");
      out.push({ to: { page: "shaper", s: s.id, slot: "Stats" }, key: r.key, shaper: s.id, pic: s.portrait, title: s.name, what: r.label, from: say(x => x.normal), now: say(x => x.value), undo: (d, saved) => parts.forEach(p => set(d, saved, s, p, null)) });
    }
  }
  return out;
}
export { labelOf };
