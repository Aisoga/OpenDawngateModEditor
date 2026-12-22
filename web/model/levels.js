// The levelling block: how many ranks, when they open, and the points of each level. The page says it in sentences:
// "a new one every N levels, M levels early". The schedule that is shown is the compiler's (check.inspect.levelling).
import { equal, clone, memory } from "../doc.js";
import { many } from "../format.js";
import { get, put } from "./block.js";
import { refill } from "./abilities.js";

const LEVELS = 20, MOST = 8, TOP = 3; // the last level, the most ranks, the most points a level
const NORMAL = { ranks: 5, ults: 3, k: 1, every: 2, levels: null, start: { q: 0, w: 0, e: 0, r: 0 } };
const CLASSIC = Array.from({ length: LEVELS }, (_, i) => i === 9 || i === 19 ? 0 : 1); // the normal game's points
export const SLOTS = ["q", "w", "e"];

const int = (v, usual) => Number.isInteger(v) ? v : usual;
// read gives the block's meaning: what it leaves out is as in the normal game
export function read(doc) {
  const g = m => get(doc, "levelling." + m), l = g("ultimateLevels"), p = g("points");
  return { ranks: int(g("abilityRanks"), NORMAL.ranks), ults: int(g("ultimateRanks"), NORMAL.ults), k: int(g("gate.k"), NORMAL.k), every: int(g("gate.every"), NORMAL.every),
    levels: Array.isArray(l) ? l.slice() : null, start: Object.fromEntries(Object.keys(NORMAL.start).map(s => [s, int(g("startRanks." + s), 0)])), points: Array.isArray(p) ? p.slice() : null, block: get(doc, "levelling") !== undefined };
}
const shape = L => [L.ranks, L.ults, L.k, L.every, L.levels, L.start];
const plain = L => equal(shape(L), shape(NORMAL));

// ---- what a player reads: M levels early ---------------------------------------------------------------------------
export const early = L => L.k - (L.every - 1);
const opens = (L, r) => Math.max(1, L.every * r - L.k); // the level at which rank r of Q, W and E opens
export const opensAt = L => Array.from({ length: L.ranks }, (_, i) => opens(L, i + 1));
const fits = L => L.k >= 1 && L.k <= LEVELS && L.every >= 1 && L.every <= LEVELS && opens(L, L.ranks) <= LEVELS;
export const atOnce = L => Math.max(0, Math.min(L.ranks, Math.floor((1 + L.k) / L.every))); // the ranks open at level 1
// a step that makes things open sooner is always there; one that makes them later only while the last rank still opens
export const canRanks = (L, v) => v >= 1 && v <= MOST && (v < L.ranks || fits({ ...L, ranks: v }));
const keepEarly = (L, v) => Math.max(1, early(L) + v - 1); // k has to be 1 at least
export const canEvery = (L, v) => { const k = keepEarly(L, v); return v >= 1 && v <= LEVELS && k <= LEVELS && (v < L.every || fits({ ...L, every: v, k })); };
export const canEarly = (L, v) => { const k = v + L.every - 1; return k >= 1 && k <= LEVELS && (k > L.k || fits({ ...L, k })); };

// ---- the ultimate by itself: the first at level F, then one every S --------------------------------------------------
// A list the game can play is evenly spread and starts at level S + 1 or before. One that starts there from no rank has
// everything from level 19 on, so its last one can come early.
function listOf(first, step, count, start) {
  const l = Array.from({ length: count }, (_, i) => first + step * i), end = l[count - 1];
  if (count < 1 || first < 1 || step < 1 || step > LEVELS || (count > 1 && first > step + 1)) return null;
  if (count > 1 && first === step + 1 && !start && end >= 20) return l[count - 2] < 19 ? [...l.slice(0, -1), 19] : null;
  return end <= LEVELS ? l : null;
}
// even gives {first, step} when the sentence can say the list, else null
export function even(L) {
  const l = L.levels, n = L.ults - L.start.r;
  if (!l || l.length !== n || !n) return null;
  const steps = n === 1 ? [Math.max(1, Math.min(LEVELS, l[0]))] : [l[1] - l[0], l[0] - 1];
  const step = steps.find(s => equal(listOf(l[0], s, n, L.start.r), l));
  return step ? { first: l[0], step } : null;
}
const spreadLevels = n => { const e = Math.floor(LEVELS / Math.max(1, n)); return Array.from({ length: n }, (_, i) => e * (i + 1)); };
export const canUlts = (L, v) => v >= 1 && v <= MOST && v > (L.levels ? L.start.r : 0);
export const canFirst = (L, v) => { const e = even(L); return !!e && !!listOf(v, e.step, L.levels.length, L.start.r); };
export const canStep = (L, v) => { const e = even(L); return !!e && L.levels.length > 1 && !!listOf(e.first, v, L.levels.length, L.start.r); };

// ---- points --------------------------------------------------------------------------------------------------------
const sum = l => l.reduce((a, b) => a + b, 0);
const openAt = (L, level) => Math.max(0, Math.min(L.ranks, Math.floor((level + L.k) / L.every)));
const ultAt = (L, level) => level >= 19 ? L.ults : Math.min(L.ults, Math.floor((level - 1) / 5)); // by points
const starts = L => L.start.q + L.start.w + L.start.e;
export const need = L => SLOTS.reduce((n, s) => n + Math.max(0, L.ranks - L.start[s]), 0) + (L.levels ? 0 : Math.max(0, L.ults - L.start.r));
const room = (L, level) => SLOTS.reduce((n, s) => n + Math.max(0, openAt(L, level) - L.start[s]), 0) + (L.levels ? 0 : Math.max(0, ultAt(L, level) - L.start.r));
const usual = L => Array.from({ length: LEVELS }, (_, i) => (L.levels || []).includes(i + 1) || (i === 0 && (starts(L) || L.start.r)) ? 0 : 1); // a block without points
// right: each point can be spent at its level, and none is missing or too many
function right(L, p) {
  let had = 0;
  return p.length === LEVELS && p.every((n, i) => Number.isInteger(n) && n >= 0 && n <= TOP && (had += n) <= room(L, i + 1)) && had === need(L);
}
export const pointsOf = L => L.points || (L.block ? usual(L) : CLASSIC.slice());
// spread gives one point a level where a rank is open, then a second one where they still fit
export function spread(L) {
  if (right(L, CLASSIC)) return CLASSIC.slice();
  if (right(L, usual(L))) return usual(L);
  const p = Array(LEVELS).fill(0), skip = L.levels || [10, 20], order = [...p.keys()];
  const free = i => { let had = 0; for (let x = 0; x < LEVELS; x++) { had += p[x] + (x === i ? 1 : 0); if (x >= i && had > room(L, x + 1)) return false; } return true; };
  let left = need(L);
  for (const list of [order.filter(i => !skip.includes(i + 1)), order.filter(i => skip.includes(i + 1)), order, order]) for (const i of list) if (left && p[i] < TOP && (p[i] === 0 || list === order) && free(i)) { p[i]++; left--; }
  return p;
}
export const byHand = L => !equal(pointsOf(L), spread(L));

// ---- writing -------------------------------------------------------------------------------------------------------
// write puts the block's meaning into the document: only what isn't as in the normal game, and what the saved file says
function write(doc, saved, L) {
  const file = get(saved, "levelling") && read(saved);
  if (file && equal(shape(L), shape(file)) && equal(L.points, pointsOf(file))) { doc.levelling = clone(saved.levelling); return; } // as the file writes it
  const one = (m, v, normal) => put(doc, saved, "levelling." + m, equal(v, normal) && !equal(get(saved, "levelling." + m), v) ? undefined : v);
  put(doc, saved, "levelling.points");
  one("abilityRanks", L.ranks, NORMAL.ranks); one("ultimateRanks", L.ults, NORMAL.ults);
  one("gate.k", L.k, NORMAL.k); one("gate.every", L.every, NORMAL.every);
  put(doc, saved, "levelling.ultimateLevels", L.levels || undefined);
  for (const s of Object.keys(NORMAL.start)) one("startRanks." + s, L.start[s], 0);
  const left = get(doc, "levelling") === undefined ? CLASSIC : usual(L); // the points of a document that gives none
  if (!equal(L.points, left) || equal(get(saved, "levelling.points"), L.points)) put(doc, saved, "levelling.points", L.points.slice());
}
// change edits the block: fn(L, file) changes its meaning (file: the saved file's); the points stay while they are still
// right for it, else they are the ones that were there with it before, else they are spread anew. It gives true when that
// threw away points the player had set by hand.
export function change(doc, saved, fn) {
  const L = read(doc), was = read(doc), before = { levelling: clone(doc.levelling), abilities: doc.abilities }, hand = byHand(L), had = pointsOf(L), mem = memory(saved), points = mem.points ??= {};
  points[JSON.stringify(shape(L))] = had;
  if (!goBack(L, fn, mem)) fn(L, read(saved));
  if (L.k < 1) L.k = 1;
  for (const s of SLOTS) L.start[s] = Math.min(L.start[s], atOnce(L));
  L.start.r = Math.min(L.start.r, L.ults - 1);
  const now = JSON.stringify(shape(L)), keep = hand && right(L, had); // what the editor spread is spread anew without a word
  const there = points[now] || (saved && now === JSON.stringify(shape(read(saved))) ? pointsOf(read(saved)) : null);
  L.points = keep ? had : there || spread(L);
  if (fn.of) remember(fn, was, L, mem);
  write(doc, saved, L);
  refill(doc, saved, before);
  return hand && !keep;
}

// ---- the way back ----
// A step can change more than its own value: a gate has to fit, the ultimate's levels follow its ranks. So each step of a
// control ({of: its name, now(L): what it shows, to: what it is set to}) is remembered with everything it changed. One that
// sets the control back to what it was takes all of that back, unless another step has changed it since.
const flat = L => ({ ranks: L.ranks, ults: L.ults, k: L.k, every: L.every, levels: L.levels, ...L.start });
const control = (of, now, to, fn) => Object.assign(fn, { of, now, to });
function remember(fn, was, L, mem) {
  const a = flat(was), b = flat(L), ks = Object.keys(a).filter(k => !equal(a[k], b[k])), of = o => Object.fromEntries(ks.map(k => [k, clone(o[k])]));
  if (ks.length) (mem.steps ??= []).push({ of: fn.of, from: fn.now(was), to: fn.now(L), was: of(a), is: of(b) });
}
function goBack(L, fn, mem) {
  const now = fn.of && flat(L), step = now && mem.steps?.findLast(s => s.of === fn.of && s.from === fn.to && s.to === fn.now(L) && Object.keys(s.is).every(k => equal(now[k], s.is[k])));
  if (!step) return false;
  const { q, w, e, r, ...rest } = { ...now, ...clone(step.was) }, to = { ...rest, start: { q, w, e, r } };
  if (!fits(to) || (to.levels && to.levels.length !== to.ults - r)) return false; // it doesn't fit what else has changed
  Object.assign(L, to);
  return true;
}
export const setRanks = v => control("ranks", L => L.ranks, v, L => { L.ranks = v; });
export const setEvery = v => control("every", L => L.every, v, L => { L.k = keepEarly(L, v); L.every = v; });
export const setEarly = v => control("early", early, v, L => { L.k = v + L.every - 1; });
export const setStart = (slot, v) => control(slot, L => L.start[slot], v, L => { L.start[slot] = v; if (slot === "r") relist(L, even({ ...L, start: { ...L.start, r: L.ults - (L.levels || []).length } })); });
// setKnown is the box of a rank known from the start: ticked again it has the rank it had
export const setKnown = (slot, on) => control(slot + "?", L => L.start[slot] > 0, on, (L, file) => setStart(slot, on ? Math.max(1, Math.min(file.start[slot], slot === "r" ? L.ults - 1 : atOnce(L))) : 0)(L));
function relist(L, e) { if (!L.levels) return; const n = L.ults - Math.min(L.start.r, L.ults - 1); L.levels = (e && listOf(e.first, e.step, n, L.start.r)) || spreadLevels(n); }
// one rank more keeps the levels and adds one at the same distance where that fits, one less drops the last
export const setUlts = v => control("ults", L => L.ults, v, L => {
  const l = L.levels, n = v - L.start.r, e = even(L), less = v < L.ults && l?.length >= n;
  L.ults = v;
  if (l) L.levels = less ? l.slice(0, n) : (e && listOf(e.first, e.step, n, L.start.r)) || spreadLevels(n);
});
export const setAuto = on => control("auto", L => !!L.levels, on, (L, file) => {
  const own = on && file.levels?.length && file.levels.length === L.ults - file.start.r;
  L.levels = own ? file.levels : on ? spreadLevels(L.ults) : null;
  L.start.r = own ? file.start.r : 0;
});
export const setFirst = v => control("first", L => even(L)?.first, v, L => { L.levels = listOf(v, even(L).step, L.levels.length, L.start.r); });
export const setStep = v => control("step", L => even(L)?.step, v, L => { L.levels = listOf(even(L).first, v, L.levels.length, L.start.r); });
export const evenOut = L => { L.start.r = Math.min(L.start.r, L.ults - 1); L.levels = spreadLevels(L.ults - L.start.r); };
export function setPoint(doc, saved, i, n) { const L = read(doc); L.points = pointsOf(L).slice(0, LEVELS); while (L.points.length < LEVELS) L.points.push(0); L.points[i] = n; write(doc, saved, L); }
export function setSpread(doc, saved) { const L = read(doc); L.points = spread(L); write(doc, saved, L); }
const gate = L => { L.k = NORMAL.k; L.every = NORMAL.every; };

// ---- changes and problems ------------------------------------------------------------------------------------------
const TO = { page: "levels" }, K = "v:levelling.";
const said = L => SLOTS.filter(s => L.start[s]).map(s => s.toUpperCase() + (L.start[s] > 1 ? ` at rank ${L.start[s]}` : "")).join(", ");
export function changes(doc) {
  const out = [], L = read(doc), N = NORMAL;
  if (!L.block) return out;
  const add = (key, what, from, now, fn) => out.push({ to: TO, key: K + key, title: "Levelling", what, from: String(from), now: String(now), undo: (d, s) => { change(d, s, fn); } });
  if (L.ranks !== N.ranks) add("abilityRanks", "Ranks of Q, W and E", N.ranks, L.ranks, l => { l.ranks = N.ranks; if (!fits(l)) gate(l); });
  if (L.k !== N.k || L.every !== N.every) add("gate", "Q, W and E ranks open at level", opensAt(N).join(", "), opensAt(L).join(", "), l => { gate(l); if (!fits(l)) l.ranks = N.ranks; });
  if (starts(L)) add("startRanks", "Known from the start", "nothing", said(L), l => { for (const s of SLOTS) l.start[s] = 0; });
  if (L.ults !== N.ults) add("ultimateRanks", "Ranks of the ultimate", N.ults, L.ults, l => setUlts(N.ults)(Object.assign(l, { start: { ...l.start, r: Math.min(l.start.r, N.ults - 1) } })));
  if (L.start.r) add("startRanks.r", "The ultimate's rank at the start", 0, L.start.r, l => l.levels ? setStart("r", 0)(l) : (l.start.r = 0));
  if (L.levels) add("ultimateLevels", "The ultimate ranks up by itself at level", "by points", L.levels.join(", "), setAuto(false));
  if (byHand(L)) out.push({ to: TO, key: K + "points", title: "Levelling", what: "Points at each level", from: "spread by the editor", now: pointsOf(L).join(", "), undo: setSpread });
  return out;
}
export function place(f, doc, edit) {
  if (f.path !== "levelling" && !/^levelling[.[]/.test(f.path)) return null;
  const L = read(doc), out = key => ({ to: TO, keys: [K + key] }), set = fn => () => edit("", (d, s) => { change(d, s, fn); });
  if (f.rule === "levelling.ranks") { const ab = f.path.endsWith("abilityRanks"), v = ab ? L.ranks : L.ults, to = v > MOST ? MOST : 1; return { ...out(ab ? "abilityRanks" : "ultimateRanks"), text: `An ability has 1 to ${MOST} ranks.`, fix: set(l => { if (ab) { l.ranks = to; while (!fits(l) && l.ranks > 1) l.ranks--; } else setUlts(to)(l); }), fixLabel: "Set to " + to }; }
  if (f.rule === "levelling.gate") return { ...out("gate"), text: fits({ ...L, ranks: 1 }) ? `The last rank would open at level ${opens(L, L.ranks)}, but a match ends at level ${LEVELS}.` : "Ranks can't open like this in the game.", fix: set(gate), fixLabel: "As in the normal game" };
  // the host's own refusals name the block alone: one that is left is the ultimate, known before a point can buy it
  if (f.rule === "levelling.start" && f.path === "levelling" && L.start.r && !L.levels) return { ...out("startRanks.r"), text: "While players spend points on the ultimate, it can't be known from the start: its first rank opens at level 6.", fix: set(l => { l.start.r = 0; }), fixLabel: "Not from the start" };
  if (f.rule === "levelling.start") { const s = /startRanks\.([qwer])$/.exec(f.path)?.[1] || SLOTS.find(x => L.start[x] > atOnce(L)) || "r"; return { ...out(s === "r" ? "startRanks.r" : "startRanks"), text: s === "r" ? "The ultimate can't start with more ranks than it has." : `${s.toUpperCase()} can't start at rank ${L.start[s]}: ${atOnce(L) === 1 ? "only one rank is" : `${atOnce(L) || "no"} ranks are`} open at level 1.`, fix: set(l => { l.start[s] = s === "r" ? 0 : Math.min(l.start[s], atOnce(l)); }), fixLabel: "Make it fit" }; }
  if (f.rule === "levelling.ultimate") return { ...out("ultimateLevels"), text: `The ultimate can't rank up at ${L.levels?.length ? "levels " + L.levels.join(", ") : "no level"}: the game needs one level for each rank, evenly spread.`, fix: set(evenOut), fixLabel: "Spread them evenly" };
  if (f.rule === "levelling.points") return { ...out("points"), ...pointsWords(L), fix: () => edit("", setSpread), fixLabel: "Spread them for me" };
  return { to: TO, keys: ["v:levelling"], text: "The game can't play this levelling.", fix: () => edit("", (d, s) => { const was = { ...d }; put(d, s, "levelling"); refill(d, s, was); }), fixLabel: "As in the normal game" };
}
// pointsWords says what the points are like: {text, bad or warn}
export function pointsWords(L) {
  const p = pointsOf(L), all = need(L);
  if (p.length !== LEVELS) return { bad: true, text: `Each of the ${LEVELS} levels needs its number of points.` };
  let had = 0;
  for (const [i, n] of p.entries()) {
    if (!(n >= 0 && n <= TOP)) return { bad: true, text: `Level ${i + 1} gives 0 to ${TOP} points.` };
    had += n;
    if (had > room(L, i + 1) && had <= all) return { bad: true, text: `At level ${i + 1} players would get a point they can't spend: no rank is open yet.` };
  }
  if (had > all) return { bad: true, text: `Players would get ${had} points, but there are only ${all} ranks to buy.` };
  if (had < all) return { warn: true, text: `Players get ${had} points for ${all} ranks, so ${many(all - had, "rank stays", "ranks stay")} out of reach. That is allowed.` };
  return { text: `Players get ${had} points for ${all} ranks: every rank can be reached.` };
}
