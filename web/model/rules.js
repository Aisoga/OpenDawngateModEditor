// The match rules a mod sets over the map's own ones: rules in mod.json (the map editor has the same block for a map).
// A member that isn't set leaves the map's own as it is, so a set one counts at any value.
import { equal, clone, memory } from "../doc.js";
import { text } from "../format.js";
import { get, put, num, outside, off, had, keep } from "./block.js";

const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);

export const PRESETS = [
  { id: "classic", title: "The map's own", line: "Your mod sets no match rules.", rules: null },
  { id: "brawl", title: "Brawl", line: "Level 6, 1500 vim, quick respawns, first to 25 kills (or most after 20 min), no surrender.",
    rules: { victory: { kills: 25, minutes: 20 }, startLevel: 6, respawn: { base: 6, perLevel: 0.25 }, gold: { start: 1500, kills: 1.5 }, surrender: { allowed: false } } },
  { id: "race", title: "Kill Race", line: "The first team to 20 kills wins, or the one with more after 25 minutes.", rules: { victory: { kills: 20, minutes: 25 } } },
  { id: "sudden", title: "Sudden Death 15", line: "15 minutes, then the team with more kills wins.", rules: { victory: { minutes: 15 } } },
  { id: "goldrush", title: "Vim Rush", line: "1500 vim, 300 a minute, double vim for kills, wells open at 5:00.", rules: { gold: { start: 1500, perMinute: 300, kills: 2 }, wells: { opensAt: 300 } } },
  { id: "siege", title: "Siege", line: "Bindings come back 4 min after they fall; a wave every 25 s.", rules: { bindings: { respawn: 240 }, minions: { every: 25 } } },
  { id: "late", title: "Late Game Now", line: "Everybody starts at level 10 with 4000 vim.", rules: { startLevel: 10, gold: { start: 4000 } } },
];
const cardRules = r => { if (!isObj(r)) return {}; const { lobbyPreset, ...o } = r; return o; };
// presetOf is the id of the card the rules are, "" when they are the player's own
export const presetOf = doc => { const r = cardRules(doc.rules); return PRESETS.find(p => equal(p.rules || {}, r))?.id || ""; };
export function setPreset(doc, saved, p) {
  const lobby = get(doc, "rules.lobbyPreset"), rules = presetOf(saved) === p.id ? saved.rules : p.rules; // the same rules as the file writes them
  if (rules) doc.rules = clone(rules); else delete doc.rules;
  put(doc, saved, "rules.lobbyPreset", lobby);
}

// ---- the numbers ---------------------------------------------------------------------------------------------------
let made = null;
export function numbers() {
  if (made) return made;
  const n = (path, name, o) => num("rules." + path, name, { own: true, limit: "rules." + path, ...o });
  return made = {
    kills: n("victory.kills", "Kills to win", { whole: true, unit: "kills" }), races: n("victory.bindings", "Bindings to destroy to win", { whole: true, unit: "Bindings" }), minutes: n("victory.minutes", "Time limit", { whole: true, unit: "minutes" }),
    level: n("startLevel", "Everybody's level at the start", { whole: true }),
    base: n("respawn.base", "Seconds a fallen player waits", { unit: "seconds" }), perLevel: n("respawn.perLevel", "Seconds more for each level", { unit: "seconds", step: 0.25 }), perMinute: n("respawn.perMinute", "Seconds more for each minute of the match", { unit: "seconds", step: 0.25 }),
    speed: n("xp.speed", "How fast levels come", { percent: true, step: 25 }),
    start: n("gold.start", "Vim at the start", { unit: "vim", step: 50, wide: true }), passive: n("gold.perMinute", "Vim a minute", { unit: "vim", step: 10 }), from: n("gold.from", "When the vim a minute begins", { unit: "seconds", step: 5 }), bounty: n("gold.kills", "Vim for killing a player", { percent: true, step: 25 }),
    first: n("minions.firstWave", "When the first minions come", { unit: "seconds", step: 5 }), every: n("minions.every", "Time between two waves", { unit: "seconds", step: 5 }),
    back: n("bindings.respawn", "When a destroyed Binding is back", { unit: "seconds", step: 10 }),
    opens: n("wells.opensAt", "When the spirit wells open", { unit: "seconds", step: 15 }), relock: n("wells.relock", "How long a captured well is locked", { unit: "seconds", step: 15 }), wells: n("wells.gold", "Vim from spirit wells", { percent: true, step: 25 }),
    after: n("surrender.after", "The first minute a team can surrender", { unit: "minutes" }),
  };
}
// The three ways to win that a mod can add, with what each starts from
export const WINS = [["kills", "Kill race", 20], ["races", "Binding race", 3], ["minutes", "Time limit", 25]];
export const BACK = 300; // seconds, when "come back" is ticked
// turn is such a tick: on, it has the number it had
export const turn = (doc, saved, n, on, start) => { if (on) put(doc, saved, n.path, had(saved, n.path) ?? start); else off(doc, saved, n.path); };

// at: what a match on The Dawngate plays by, for the lines that work something out
export const at = (doc, n) => n.value(doc);
export const clock = s => Number.isInteger(+s) ? `${Math.trunc(s / 60)}:${String(s % 60).padStart(2, "0")}` : text(s) + " s";
const round1 = x => Math.round(x * 10) / 10;
export const respawnAt = (doc, level, seconds) => { const n = numbers(); return round1(at(doc, n.base) + at(doc, n.perLevel) * level + at(doc, n.perMinute) * seconds / 60); };
export const wavesBy = (doc, t) => { const n = numbers(), first = at(doc, n.first), every = at(doc, n.every); return first > t || !(every > 0) ? 0 : Math.floor((t - first) / every) + 1; };
export const vimBy = (doc, t) => { const n = numbers(); return at(doc, n.start) + at(doc, n.passive) * Math.max(0, t - at(doc, n.from)) / 60; };

// ---- the lobby setup a custom game with the mod starts from --------------------------------------------------------
// The lobby's choices as the server has them (server/internal/rules; mapedit/web/rules.js has the same list)
export const LOBBY = [
  { id: "pick", name: "Shaper pick", def: "blind", opts: [["blind", "Blind pick"], ["random", "All Random"], ["draft", "Draft"], ["army", "Army Pick"], ["clone", "Clone Pick"]] },
  { id: "shaperPool", name: "Shaper pool", def: "all", opts: [["all", "All shapers"], ["melee", "Melee shapers"], ["ranged", "Ranged shapers"], ["tank", "Tanks"], ["bruiser", "Bruisers"], ["carry", "Carries"], ["mage", "Mages"], ["support", "Supports"]] },
  { id: "shop", name: "Shop access", def: "normal", opts: [["normal", "Normal shop"], ["onDeath", "Shop on Death"]] },
  { id: "itemPool", name: "Item pool", def: "all", opts: [["all", "All items"], ["noLegendary", "No legendary items"], ["basics", "Basic items only"], ["lightning", "Lightning items only"]] },
  { id: "victory", name: "Win condition", def: "guardian", opts: [["guardian", "Guardian only"], ["race10", "Kill race 10"], ["race20", "Kill race 20"], ["race30", "Kill race 30"], ["time15", "Most kills after 15 min"], ["race20time20", "Race 20 or 20 min"], ["bind1", "First Binding"], ["bind3", "First to 3 Bindings"]] },
];
const BUILT_IN = { standard: {}, draft: { pick: "draft" }, aram: { pick: "random", shop: "onDeath" }, allrandom: { pick: "random" } };
// lobbyOf reads the value: {mode: none | standard | draft | custom | server, opts, id: a server's preset}
export function lobbyOf(v) {
  if (typeof v !== "string" || !v.trim()) return { mode: "none", opts: {} };
  v = v.trim();
  if (v.startsWith("{")) { let o = null; try { o = JSON.parse(v); } catch { /* the check says so */ } return { mode: "custom", opts: isObj(o) ? o : {} }; }
  if (v.includes("=")) return { mode: "custom", opts: Object.fromEntries(v.split(",").map(x => x.split("=").map(y => y.trim())).filter(x => x.length === 2 && x[0])) };
  const id = v.toLowerCase();
  if (id === "standard" || id === "draft") return { mode: id, opts: { ...BUILT_IN[id] } };
  return BUILT_IN[id] ? { mode: "custom", opts: { ...BUILT_IN[id] } } : { mode: "server", opts: {}, id: v };
}
const away = opts => LOBBY.filter(c => opts[c.id] && opts[c.id] !== c.def);
export const lobbySpec = opts => away(opts).map(c => c.id + "=" + opts[c.id]).join(",") || "standard";
export const lobbyWords = opts => away(opts).map(c => c.opts.find(o => o[0] === opts[c.id])?.[1] || `${c.name} ${opts[c.id]}`).join(", ") || "Standard";
export const lobbySays = v => { const l = lobbyOf(v); return l.mode === "none" ? "the server decides" : l.mode === "server" ? `the server's preset \u201c${l.id}\u201d` : lobbyWords(l.opts); };
// setLobby is a card of the lobby's setup: from is the one that was on. It brings back what was chosen there before; your
// own one starts with the choices of the one before it, a server's preset without a name.
export function setLobby(doc, saved, from, id) {
  const path = "rules.lobbyPreset", opts = lobbyOf(get(doc, path)).opts;
  keep(doc, saved, path, from);
  const was = had(saved, path, id), mine = was !== undefined && (lobbyOf(was).mode === id || id === "custom" && lobbyOf(was).mode === "standard" && memory(saved)[path + "/custom"] === was);
  put(doc, saved, path, mine ? was : id === "none" || id === "server" ? undefined : id === "custom" ? lobbySpec(opts) : id);
}
export const winsItself = doc => WINS.some(([k]) => numbers()[k].get(doc) !== undefined);

// ---- changes and problems ------------------------------------------------------------------------------------------
const TO = { page: "rules" }, STARTVIM = { page: "eco" }; // Vim at the start has its home under Experience and vim
const usual = n => n.normal === undefined ? "the map's own" : `the map's own (normally ${n.words(n.normal)})`;
export function changes(doc) {
  const out = [];
  if (!isObj(doc.rules)) return out;
  const add = (to, key, what, from, now, undo) => out.push({ to, key, title: to === STARTVIM ? "Experience and vim" : "Match rules", what, from, now, undo });
  for (const n of Object.values(numbers())) if (n.get(doc) !== undefined) add(n.path === "rules.gold.start" ? STARTVIM : TO, n.key, n.name, usual(n), n.words(n.get(doc)), n.reset);
  const may = get(doc, "rules.surrender.allowed"), lobby = get(doc, "rules.lobbyPreset");
  if (may !== undefined) add(TO, "v:rules.surrender.allowed", "Surrender", "the map's own", may ? "allowed" : "only when a player is gone", (d, s) => put(d, s, "rules.surrender.allowed"));
  if (lobby !== undefined) add(TO, "v:rules.lobbyPreset", "Lobby setup", "the server decides", lobbySays(lobby), (d, s) => put(d, s, "rules.lobbyPreset"));
  return out;
}
// place gives a finding of the block its number and the words
export function place(f, doc, edit) {
  if (f.path !== "rules" && !f.path.startsWith("rules.")) return null;
  const n = Object.values(numbers()).find(x => x.path === f.path), key = "v:" + f.path, out = { to: f.path === "rules.gold.start" ? STARTVIM : TO, keys: [key] };
  if (f.path === "rules.lobbyPreset") {
    const l = lobbyOf(get(doc, f.path)), plain = { ...out, fix: () => edit("", (d, s) => put(d, s, f.path)), fixLabel: "Let the server decide" };
    if (f.severity === "error" && winsItself(doc) && l.opts.victory && l.opts.victory !== "guardian") return { ...out, text: "Your mod has a way to win of its own, so the lobby can't suggest another one.",
      fix: () => edit("", (d, s) => { const o = { ...lobbyOf(get(d, f.path)).opts }; delete o.victory; put(d, s, f.path, lobbySpec(o)); }), fixLabel: "Leave that to your mod" };
    if (l.mode === "server" && f.severity !== "error") return { ...out, text: "Only a server that has a preset of this name starts the lobby with it. On any other it starts as usual." };
    return { ...plain, text: f.severity === "error" ? "The lobby doesn't know this setup." : "The lobby can't play these choices together. It starts on Standard then." };
  }
  if (!n) return { ...out, text: f.message };
  const v = n.get(doc), to = outside(n, v), set = x => ({ fix: () => edit("", (d, s) => n.set(d, s, x)), fixLabel: "Set to " + text(n.shown(x)) });
  if (to != null) return { ...out, text: `${to === n.max ? "At most" : "At least"} ${n.words(to)}.`, ...set(to) };
  const minutes = numbers().minutes.get(doc);
  switch (f.path) {
    case "rules.victory.kills": return { ...out, text: "This race ends in the first fight or two. 5 kills or more give the teams a match." };
    case "rules.victory.bindings": return { ...out, text: "The enemy has fewer Bindings than that on one of the maps, and they don't come back." };
    case "rules.minions.every": return { ...out, text: "The waves come faster than they fight, so they pile up in the lanes. 15 seconds or more keep them apart." };
    case "rules.bindings.respawn": return { ...out, text: "It is back before the next wave of minions, so nobody can follow up on it." };
    case "rules.wells.opensAt": return { ...out, text: `The match ends after ${minutes} minutes, before the wells open.` };
    case "rules.surrender.after": return v !== undefined && v !== Math.round(v) ? { ...out, text: `Only whole minutes count: this is minute ${Math.round(v)}.`, ...set(Math.round(v)) }
      : { ...out, text: `The match ends after ${minutes} minutes, so nobody can surrender by time. A big lead or a player who is gone still allows it.` };
  }
  return { ...out, text: f.message };
}
