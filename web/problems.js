// The mod compiler's findings in the page's own words. A problem is {severity, rule, text, keys: the rows it belongs to,
// to: the route of the first one, fix, fixLabel}. The fixes are ordinary edits, so they can be undone.
import { shaper, cat } from "./catalog.js";
import { edit } from "./store.js";
import { text, shown, unitTail, write } from "./format.js";
import { screens } from "./screens/index.js";
import * as stats from "./model/stats.js";
import * as abilities from "./model/abilities.js";

const said = (e, v) => write(e, v) + unitTail(e.unit);

// limits says why a value is outside its range, with the nearest one inside
function limits(e, value, normal) {
  const over = value > e.max, to = over ? e.max : e.min, times = normal ? to / normal : 0;
  const word = Math.abs(times - 4) < 0.001 ? "four times" : Math.abs(times - 0.25) < 0.001 ? "a quarter of" : "";
  const up = over === ((e.factor || 1) > 0); // a number the game keeps negative and shows positive
  return { text: `${up ? "At most" : "At least"} ${said(e, to)}${word ? `: ${word} the normal ${said(e, normal)}` : ""}.`, to };
}
const setTo = (e, to) => `Set to ${text(shown(e, to))}`;

// ---- one finding at a stat, at an ability's number -----------------------------------------------------------------
export function statProblem(f, doc) {
  const m = /^shapers\.edits\[(\d+)\]/.exec(f.path);
  if (/^shapers\.health/.test(f.path)) return health(f, doc);
  const e = m && stats.editAt(doc, +m[1]);
  if (!e) return null;
  const every = stats.isEverybody(doc, e), named = every ? [] : stats.shapersOf(e).map(shaper).filter(Boolean);
  const out = every || !named.length ? { to: { page: "all" }, keys: ["a:" + (stats.health(doc) != null && /^(baseHealth|healthPerLevel)$/.test(e.member) ? "health" : e.member)] }
    : { to: { page: "shaper", s: named[0].id, slot: "Stats" }, keys: named.map(s => stats.rows(s).find(r => r.base?.member === e.member || r.per?.member === e.member)?.key).filter(Boolean) };
  const s = named[0] || cat.shapers[0], stat = s?.stats.find(x => x.member === e.member), gone = stats.remover(doc, +m[1]), away = () => edit("", gone);
  switch (f.rule) {
    case "shapers.range":
      if (!stat) return { ...out, text: `The game has 0 here for every shaper, so nobody knows what another number does. It can't be changed.`, fix: away, fixLabel: "Take it out" };
      if (typeof e.set === "number") { const l = limits(stat, e.set, stat.value); return { ...out, text: l.text, fix: () => edit("", (d, saved) => every ? stats.setValue(d, saved, e.member, l.to) : named.forEach(x => stats.set(d, saved, x, x.stats.find(y => y.member === e.member), l.to))), fixLabel: setTo(stat, l.to) }; }
      return factorProblem(out, e, every);
    case "shapers.conflict":
      return { ...out, text: /health block/.test(f.message) ? "Health is already changed for all shapers, so it can't have a value here too." : "This is changed twice for the same shaper. Only one of the two can count.", fix: away, fixLabel: "Take this one out" };
    case "shapers.edit": return { ...out, text: "This change isn't complete, or its number is far too large.", fix: away, fixLabel: "Take it out" };
    case "shapers.member": case "shapers.unknown": return { ...out, text: f.rule === "shapers.unknown" ? "The game has no shaper of this name." : "The game has no stat of this name that a mod can change.", fix: away, fixLabel: "Take it out" };
  }
  return { ...out, text: f.message };
}
function factorProblem(out, e, every) {
  const members = out.keys[0] === "a:health" ? ["baseHealth", "healthPerLevel"] : [e.member], [lo, hi] = stats.factorRange(members), over = e.scale > hi;
  const to = over ? Math.floor(hi * 100) / 100 : Math.ceil(lo * 100) / 100;
  if (!every) return { ...out, text: "With this factor the value is outside what a shaper can have." };
  return { ...out, text: `${over ? "At most" : "At least"} ${text(to * 100)}%: ${over ? "more" : "less"} than that is outside what every shaper can have.`,
    fix: () => edit("", (d, saved) => members.length > 1 ? stats.setHealth(d, saved, to) : stats.setFactor(d, saved, e.member, to)), fixLabel: `Set to ${text(to * 100)}%` };
}
function health(f, doc) {
  const b = stats.healthBlock(doc) || {}, out = { to: { page: "all" }, keys: ["a:health"] }, L = cat.limits.shapers || {};
  const one = (member, r, k, unit, what) => { const over = b[member] > r.max, to = over ? r.max : r.min; return { ...out, text: `${what} ${over ? "at most" : "at least"} ${text(to * k)}${unit}.`, fix: () => edit("", (d, saved) => stats.setBlock(d, saved, member, to)), fixLabel: `Set to ${text(to * k)}${unit}` }; };
  if (f.path.endsWith("level1")) return one("level1", L["health.level1"] || { min: .5, max: 3 }, 100, "%", "Health at level 1 is");
  if (f.path.endsWith("sameAt")) return one("sameAt", L["health.sameAt"] || { min: 2, max: 20 }, 1, "", "The level is");
  if (f.rule === "shapers.range") return { ...out, text: "Some shaper would have almost no Health at one of the levels. Give more at level 1, or let it be normal again at an earlier level." };
  return { ...out, text: "With so much Health at level 1, some shapers lose Health when they level up. That is allowed." };
}

export function abilityProblem(f, doc) {
  const m = /^abilities\.(exceptions|numbers)\[(\d+)\]/.exec(f.path);
  if (!m) return null;
  const [, block, n] = m, x = doc.abilities?.[block]?.[+n], e = abilities.entryOf(x, block);
  if (!x) return null;
  const gone = abilities.remover(doc, block, +n), away = { fix: () => edit("", gone), fixLabel: "Take it out" };
  const h = e?.home, out = h ? { to: { page: "shaper", s: h.shaper, slot: h.slot }, keys: [e.key] } : { to: { page: "changes" }, keys: [] };
  const back = { fix: () => edit("", (d, saved) => abilities.setAll(d, saved, e, null, e.normal)), fixLabel: "Back to normal" };
  switch (f.rule) {
    case "abilities.number-range": { const l = limits(e, x.value, e.normal[0]); return { ...out, text: l.text, fix: () => edit("", (d, saved) => abilities.setAll(d, saved, e, [l.to], e.normal)), fixLabel: setTo(e, l.to) }; }
    case "abilities.number":
      if (e && x.value === 0) { const near = Math.abs(e.min) < Math.abs(e.max) ? e.min : e.max; return { ...out, text: `0 isn't possible here. The smallest is ${said(e, near)}.`, fix: () => edit("", (d, saved) => abilities.setAll(d, saved, e, [near], e.normal)), fixLabel: setTo(e, near) }; }
      return { ...out, text: "This number isn't complete.", ...away };
    case "abilities.number-refused": return e ? { ...out, text: `This number can't be changed. ${e.locked || ""}`, ...back } : { ...out, text: "This number can't be changed.", ...away };
    case "abilities.number-twice": return { ...out, text: "This number is set twice. Only one of the two can count.", ...away };
    case "abilities.number-table": case "abilities.number-unknown": return { ...out, text: "The mod sets a single number the game doesn't have.", ...away };
    case "page.count": {
      const { bad, to } = abilities.wrongCounts(e, x.values), one = bad.length === 1 ? to[x.values.indexOf(bad[0])] : null;
      return { ...out, text: `This counts something: a whole number, at least ${e.wholeFrom}.`, fix: () => edit("", (d, saved) => abilities.setAll(d, saved, e, to, abilities.look(d, e, null).normal)), fixLabel: one != null ? "Set to " + one : "Make them whole" };
    }
    case "abilities.exception": return { ...out, text: /settled by/.test(f.message) ? "These numbers are set twice. Only one of the two can count." : "These numbers aren't complete.", ...away };
    case "abilities.exception-unknown": return { ...out, text: "The mod sets numbers the game doesn't have. They do nothing.", ...away };
    case "abilities.exception-unused": return { ...out, text: "This is set to stay as in the normal game, which it does anyway.", ...away };
  }
  return { ...out, text: f.message };
}

const LIMIT = { "abilities.exceptions": "ability numbers for each rank", "abilities.numbers": "single ability numbers", "shapers.edits": "changed shaper stats", items: "changed items", maps: "maps" };
function general(f) {
  if (f.rule === "mod.text" && f.path === "title") return { to: { page: "changes" }, keys: ["title"], text: "The name needs 1 to 24 letters." };
  if (f.rule === "mod.limit" && LIMIT[f.path]) return { to: { page: "changes" }, keys: [], text: `Your mod has too many ${LIMIT[f.path]} (at most ${/at most (\d+)/.exec(f.message)?.[1] ?? "a few hundred"}).` };
  const at = (text, key, more) => ({ to: { page: "changes" }, keys: key ? [key] : [], text, ...more });
  switch (f.rule) {
    case "mod.text": return at(f.path === "description" ? "The description has at most 200 letters, in one paragraph." : f.message, "description");
    case "mod.json": return at("Something in the mod's file can't be read. You find it under Advanced.");
    case "mod.format": case "mod.id": case "mod.interface": case "mod.needs-interface": return at("The mod's file isn't one that this version of the editor can build.");
    case "mod.files": return at(`\u201c${f.path}\u201d in the mod's folder doesn't belong to a mod. Take it out of the folder.`);
    case "mod.card": return at("The mod's picture, card.png, has to be a PNG of 64 to 1024 pixels on each side and 512 KB at most.");
    case "mod.skins": return at(/^skins\/./.test(f.path) ? `The mod's own skin ${f.path.split("/")[1]} has a mistake.` : "One of the mod's own skins has a mistake.");
    case "items.price-step": return { to: { page: "eco" }, keys: ["v:economy.powerLevel.vim"], text: "Some of the game's prices don't divide by this, so a little of what such an item costs counts for nothing. That is allowed." };
    case "abilities.resample": {
      if (f.severity === "error") return at("The mod names a way to fill in ranks that the game doesn't have.", "", { fix: () => edit("", d => { delete d.abilities?.resample; }), fixLabel: "Take it out" });
      return /no abilities block/.test(f.message) ? { to: { page: "levels" }, keys: ["v:levelling.abilityRanks"], text: "The numbers of the new ranks aren't filled in: they stay at the last rank's.", fix: () => edit("", (d, s) => abilities.fill(d, s)), fixLabel: "Fill them in" } : at("The mod says how to fill in new ranks, but it has none. That changes nothing.");
    }
  }
  if (f.rule === "mod.number") return { to: { page: "changes" }, keys: [], text: "One of the mod's numbers is far too large." };
  return null;
}

// counts are the page's own findings: a table that counts things with a number that isn't one of a count
const counts = doc => (Array.isArray(doc?.abilities?.exceptions) ? doc.abilities.exceptions : []).flatMap((x, i) => abilities.wrongCounts(abilities.entryOf(x, "exceptions"), x?.values) ? [{ rule: "page.count", severity: "error", path: `abilities.exceptions[${i}]`, message: "" }] : []);

// placed turns the findings about a document into problems, each asked from the screens in turn
export function placed(findings, doc) {
  if (!cat) return []; // asked again when the catalog is there
  const out = [];
  for (const f of [...findings, ...counts(doc)]) {
    if (f.rule === "abilities.outside-reference") continue; // about a script no shaper has: nothing a player could see or change
    let p = null;
    for (const s of screens) if (!p && s.place) p = s.place(f, doc);
    p = general(f) || p || { to: { page: "changes" }, keys: [], text: f.message };
    if (out.some(o => o.text === p.text && o.keys.join() === p.keys.join() && p.keys.length)) continue; // Health is two edits
    // a price beside several others: one line, the one whose fix settles them all
    const same = p.tree === undefined ? -1 : out.findIndex(o => o.tree < 0 === p.tree < 0 && o.tree !== undefined && o.keys[0] === p.keys[0]);
    if (same >= 0) { if (p.tree > out[same].tree) out[same] = { severity: f.severity, rule: f.rule, ...p, finding: f }; continue; }
    out.push({ severity: f.severity, rule: f.rule, ...p, finding: f });
  }
  return out;
}
