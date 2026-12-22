// Experience and vim: the economy block, and the vim at the start (which is a match rule). A member that is left out is as
// in the normal game; the death timer, the speed out of the base, power levels and what builds on them are switched on.
import { cat } from "../catalog.js";
import { equal, clone } from "../doc.js";
import { get, put, num, outside, off, had } from "./block.js";
import * as items from "./items.js";

const E = "economy.";
let made = null;
export function eco() {
  if (made) return made;
  const n = (path, name, o) => num(E + path, name, o), xp = (m, name) => n("xp." + m, name, { percent: true });
  return made = {
    xp: [xp("majorCamps", "Big jungle creatures give"), xp("otherCamps", "Other jungle creatures give"), xp("minions", "Lane minions give"), xp("workers", "Spirit well workers give"), xp("takedowns", "Killing a player gives")],
    deathTimer: { shorterBy: n("deathTimer.shorterBy", "Early deaths are shorter by", { unit: "seconds", start: 4 }), until: n("deathTimer.until", "In full until minute", { start: 3 }), gone: n("deathTimer.gone", "Not at all from minute", { start: 9 }) },
    baseSpeed: { bonus: n("baseSpeed.bonus", "Faster in the own base by", { percent: true, start: 0.4 }), fade: n("baseSpeed.fade", "Gone after leaving it in", { unit: "seconds", start: 3 }), guardian: n("baseSpeed.guardian", "Not while the Guardian fought in the last", { unit: "seconds", start: 7 }) },
    powerLevel: { vim: n("powerLevel.vim", "A power level for every", { whole: true, unit: "vim", start: 200, step: 50 }) },
    takedownVim: { base: n("takedownVim.base", "Vim for a player of the same power level", { whole: true, unit: "vim", start: 260, step: 10 }), above: n("takedownVim.perLevelAbove", "More for each level above", { whole: true, unit: "vim", start: 15 }), below: n("takedownVim.perLevelBelow", "Less for each level below", { whole: true, unit: "vim", start: 8 }),
      min: n("takedownVim.min", "Never less than", { whole: true, unit: "vim", start: 120, step: 10 }), max: n("takedownVim.max", "Never more than", { whole: true, unit: "vim", start: 600, step: 10 }), shutdown: n("takedownVim.shutdown", "A shutdown from", { whole: true, unit: "levels above", start: 7 }) },
    permanentStats: { price: n("permanentStats.price", "A purchase costs", { limit: "permanentStats.price", whole: true, unit: "vim", start: 400, step: 50 }) },
  };
}
export const BLOCKS = [["deathTimer", "Players come back sooner early in the match"], ["baseSpeed", "Players leave their base faster"], ["powerLevel", "Players have a power level"], ["takedownVim", "Vim for a kill follows the power level"], ["permanentStats", "Permanent stats can be bought"]];
export const isOn = (doc, b) => get(doc, E + b) !== undefined;
export function turn(doc, saved, b, on) {
  if (!on) { off(doc, saved, E + b); return; }
  if (isOn(doc, b)) return;
  const was = had(saved, E + b);
  if (was !== undefined) { put(doc, saved, E + b, was); return; }
  for (const n of Object.values(eco()[b])) put(doc, saved, n.path, n.start);
}

// ---- the permanent stats: six entries, each with its Basic item's stats or some of its own ---------------------------
const STATS = "permanentStats.stats";
export const entries = () => cat.limits.permanentStats?.entries || [];
export const basic = name => items.item("Basic_" + name);
export const ownStats = (doc, name) => { const s = get(doc, `${E}${STATS}.${name}`); return s && typeof s === "object" ? s : null; };
export const basicStats = (doc, name) => { const i = basic(name); return i ? Object.fromEntries(i.stats.map(s => [s.stat, items.look(doc, i, s).value])) : {}; };
export function setStats(doc, saved, name, stats) {
  const was = ownStats(saved, name);
  put(doc, saved, `${E}${STATS}.${name}`, stats && was && equal(stats, was) ? clone(was) : stats || undefined);
}

// ---- changes and problems ------------------------------------------------------------------------------------------
const TO = { page: "eco" }, words = (n, v) => n.words(v);
export function changes(doc) {
  const out = [], all = eco(), add = (key, what, from, now, undo) => out.push({ to: TO, key, title: "Experience and vim", what, from, now, undo });
  if (!doc.economy) return out;
  for (const n of all.xp) if (n.is(doc)) add(n.key, n.name, words(n, 1), words(n, n.get(doc)), n.reset);
  for (const [b] of BLOCKS) {
    if (!isOn(doc, b)) continue;
    const away = (d, s) => turn(d, s, b, false);
    for (const n of Object.values(all[b])) if (n.get(doc) !== undefined) add(n.key, n.name, "off", words(n, n.get(doc)), away);
    if (b === "permanentStats") for (const name of entries()) if (ownStats(doc, name)) add(`v:${E}${STATS}.${name}`, `Extra ${basic(name)?.name || name} gives`, items.statsWords(basicStats(doc, name)), items.statsWords(ownStats(doc, name)), (d, s) => setStats(d, s, name, null));
  }
  return out;
}
export function place(f, doc, edit) {
  if (f.path !== "economy" && !f.path.startsWith(E)) return null;
  const out = { to: TO, keys: ["v:" + f.path] }, all = eco(), n = [...all.xp, ...BLOCKS.flatMap(([b]) => Object.values(all[b]))].find(x => x.path === f.path);
  const put1 = (x, v) => ({ fix: () => edit("", (d, s) => x.set(d, s, v)), fixLabel: "Set to " + x.shown(v) });
  if (f.rule === "economy.empty") return { ...out, keys: ["v:economy"], text: "The mod has an empty part here. It changes nothing.", fix: () => edit("", d => { if (f.path === "economy") delete d.economy; else { delete d.economy.xp; if (!Object.keys(d.economy).length) delete d.economy; } }), fixLabel: "Take it out" };
  if (n) {
    const v = n.get(doc), to = outside(n, v);
    if (v === undefined) return { ...out, text: "This number is missing.", ...put1(n, n.start) };
    if (to != null) return { ...out, text: `${to === n.max ? "At most" : "At least"} ${n.words(to)}.`, ...put1(n, to) };
    if (f.path === "economy.deathTimer.gone") { const from = all.deathTimer.until.get(doc); return { ...out, text: `This is before minute ${from}, until which it counts in full.`, ...put1(n, from) }; }
    if (f.path === "economy.takedownVim.min") { const most = all.takedownVim.max.get(doc); return { ...out, text: `This is more than the most, ${most} vim.`, ...put1(n, most) }; }
    if (f.path === "economy.permanentStats.price") return { ...out, text: `A power level is ${all.powerLevel.vim.get(doc)} vim, so a purchase doesn't always raise it by the same. That is allowed.` };
    return { ...out, text: f.message };
  }
  if (f.path === "economy.takedownVim") return { ...out, text: "This needs power levels, and they are off.", fix: () => edit("", (d, s) => turn(d, s, "powerLevel", true)), fixLabel: "Switch power levels on" };
  const m = /^economy\.permanentStats\.stats(?:\.([^.]+))?(?:\.(.+))?$/.exec(f.path);
  if (!m) return { ...out, text: f.message };
  const [, name, stat] = m, gone = (...path) => () => edit("", (d, s) => put(d, s, ["economy.permanentStats.stats", ...path].join(".")));
  if (!name) return { ...out, keys: ["v:economy.permanentStats"], text: "The list of own stats is empty.", fix: gone(), fixLabel: "Take it out" };
  if (!entries().includes(name)) return { ...out, keys: ["v:economy.permanentStats"], text: `The shop has no permanent stat \u201c${name}\u201d.`, fix: gone(name), fixLabel: "Take it out" };
  if (!stat) return { ...out, text: "This gives nothing.", fix: gone(name), fixLabel: "As the Basic item" };
  const known = items.statOf(stat);
  return { ...out, keys: [`v:economy.permanentStats.stats.${name}${known ? "." + stat : ""}`], ...items.statProblem(stat, ownStats(doc, name)?.[stat], v => edit("", (d, s) => put(d, s, `economy.permanentStats.stats.${name}.${stat}`, v)), gone(name, stat)) };
}
