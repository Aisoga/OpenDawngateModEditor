// The self-tests of the way back: whatever a switch, a card or a step of the screens takes away is there again once it is
// set back; what a file says with null; edits that must not touch what they aren't about; the host's own refusals.
import { app } from "../shell.js";
import { edit } from "../store.js";
import { equal, clone } from "../doc.js";

const SCREENS = ["Items", "Levelling", "Experience and vim", "Match rules", "Where it's played", "Changes"], L = "v:levelling.";
// Files with values that no control starts from. Between them every switch, card and step has something to lose.
const POINTS = [0, 2, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0];
const FILES = {
  "ranks by hand": {
    levelling: { abilityRanks: 6, ultimateRanks: 4, gate: { k: 3 }, ultimateLevels: [6, 11, 16, 19], startRanks: { q: 2 }, points: POINTS },
    economy: { xp: { minions: 1.3 }, deathTimer: { shorterBy: 9, until: 5, gone: 12 }, baseSpeed: { bonus: 0.7, fade: 11, guardian: 2 }, powerLevel: { vim: 330 }, takedownVim: { base: 310, perLevelAbove: 21, perLevelBelow: 3, min: 90, max: 777, shutdown: 4 }, permanentStats: { price: 450, stats: { Rock: { Armor: 3 } } } },
    rules: { victory: { kills: 35, bindings: 4, minutes: 33 }, bindings: { respawn: 240 }, surrender: { allowed: true, after: 9 }, lobbyPreset: "pick=random" },
    maps: ["pond", "SM_Map_v5"], items: [{ item: "Basic_Rock", price: 333 }],
  },
  "a list of three": {
    levelling: { abilityRanks: 6, gate: { k: 2 }, ultimateLevels: [6, 11, 16], startRanks: { w: 1, e: 1 } },
    economy: { powerLevel: { vim: 90 }, permanentStats: { price: 123 } },
    rules: { victory: { minutes: 25, kills: 20 }, lobbyPreset: "brawl" }, maps: "own", // the Kill Race card, in another order
  },
  "known from the start": {
    levelling: { ultimateRanks: 4, gate: { k: 1, every: 1 }, ultimateLevels: [7, 13, 19], startRanks: { q: 1, r: 1 } },
    economy: { baseSpeed: { bonus: 1.5, fade: 1, guardian: 0 } }, rules: { surrender: { allowed: false }, lobbyPreset: "Draft" }, maps: "all", abilities: { resample: "linear" },
  },
  "by points": { levelling: { ultimateRanks: 5, gate: { k: 4, every: 3 }, points: [1, 2, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0] }, rules: {}, maps: ["mm"] },
};
const visible = e => e.getClientRects().length > 0, press = key => document.querySelector(`[data-k="${CSS.escape(key)}"]`)?.click();
const without = doc => { const { description, ...d } = doc; return d; };

// trips finds the controls of the screen that is open and gives for each what is done there and back: [name, [keys to press]]
function trips() {
  const out = [], all = css => [...document.querySelectorAll(".page " + css)].filter(e => visible(e.closest("label") || e) && !e.disabled);
  for (const b of all("input[type=checkbox][data-k]")) out.push([b.dataset.k, [[b.dataset.k, b.dataset.k]]]);
  for (const g of all(".pick")) {
    const on = g.querySelector("button.on")?.dataset.k, others = [...g.querySelectorAll("button[data-k]:not(.on)")].map(b => b.dataset.k);
    if (on) out.push([on, [...others.map(k => [k, on]), [...others, on]]]);
  }
  for (const g of all(".step")) {
    const [less, more] = ["less", "more"].map(w => g.querySelector(`button[data-k$="/${w}"]`).dataset.k), times = (k, n) => Array(n).fill(k);
    out.push([less.replace(/\/less$/, ""), [1, 2, 9].flatMap(n => [{ n, there: less, back: more }, { n, there: more, back: less }]).map(x => Object.assign([...times(x.there, x.n), ...times(x.back, x.n)], x))]);
  }
  for (const b of all(".strip20 button")) out.push([b.dataset.k, [Array(4).fill(b.dataset.k)]]);
  for (const s of all("select.sel[data-k]:not(.add)")) out.push([s.dataset.k, [[...s.options].filter(o => o.value !== s.value).map(o => [s.dataset.k, o.value]).concat([[s.dataset.k, s.value]])]]);
  return out;
}
// go presses the keys; a step that is at its end isn't taken, nor taken back
function walk(t, keys, between) {
  if (keys.there) {
    let n = 0;
    for (const at = t.mod; n < keys.n; n++) { const was = at.doc; press(keys.there); if (at.doc === was) break; }
    between?.();
    for (; n > 0; n--) press(keys.back);
    return;
  }
  keys.forEach((k, i) => {
    if (i === keys.length - 1) between?.();
    if (!Array.isArray(k)) { press(k); return; }
    const s = document.querySelector(`[data-k="${CSS.escape(k[0])}"]`);
    s.value = k[1];
    s.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
async function everyControl(t, name, where) {
  const bad = [], kinds = new Set();
  let n = 0;
  for (const s of SCREENS) {
    await t.click(t.word(".nav button", s));
    await t.checked();
    if (s === "Levelling") await t.until("the strip", () => t.$(".strip20 [data-k]")?.textContent);
    for (const [k, ways] of trips()) for (const way of ways) for (const between of [null, () => edit("", d => { d.description = "Words " + n; })]) {
      const before = clone(t.mod.doc);
      walk(t, way, between);
      n++;
      kinds.add(s + " " + k.replace(/\/[^/]*$/, ""));
      if (!equal(without(before), without(t.mod.doc))) bad.push([k, way.there ? `${way.there.split("/").at(-1)} x${way.n}` : way.map(x => String(x).split("/").at(-1)).join(" "), between ? "with another edit between" : "", ...Object.keys({ ...before, ...t.mod.doc }).filter(b => b !== "description" && !equal(before[b], t.mod.doc[b])).map(b => `${JSON.stringify(before[b])} -> ${JSON.stringify(t.mod.doc[b])}`)].join(" | "));
      edit("", d => { for (const b of Object.keys(d)) delete d[b]; Object.assign(d, clone(before)); });
    }
  }
  t.ok(`${name}, ${where}: ${n} ways there and back on ${kinds.size} controls${bad.length ? `, ${bad.length} of them lose something:\n  ` + bad.join("\n  ") : ""}`, !bad.length && kinds.size > 15);
}
const begin = async (t, file) => {
  t.f.folder.own = [{ tag: "tide", name: "T_Tide", display: "The Tide" }];
  t.f.disk("empty", d => Object.assign(d, clone(file)));
  await t.open("Empty");
};
export const cases = {
  async there(t) { // every switch, card and step of the six screens, there and back: what the file says is there again
    let first = true;
    for (const [name, file] of Object.entries(FILES)) {
      if (!first) { await t.click(".btn.small.ghost"); if (t.$(".dialog")) await t.click(t.word(".dialog .btn", "Don't save")); t.f.mods.empty.text = JSON.stringify({ format: 1, id: "empty", title: "Empty" }); }
      first = false;
      await begin(t, file);
      await everyControl(t, name, "from the file");
    }
  },
  async thereunsaved(t) { // the same for values that aren't in the file yet
    await begin(t, {});
    for (const [name, file] of Object.entries(FILES)) {
      edit("", d => { for (const b of ["levelling", "economy", "rules", "maps", "items", "abilities"]) delete d[b]; Object.assign(d, clone(file), { abilities: { resample: "linear" } }); if (d.levelling.gate.k === 1) delete d.levelling.gate.k; if (d.rules && !Object.keys(d.rules).length) delete d.rules; }); // as the page itself writes them
      await everyControl(t, name, "not saved yet");
    }
  },
  async theresaved(t) { // switched off, saved, and on again
    await begin(t, FILES["ranks by hand"]);
    const keys = { "Match rules": "v:rules.victory.kills/on", "Experience and vim": "v:economy.deathTimer/on", Levelling: L + "startRanks/q/on" }, first = clone(t.mod.doc);
    for (const back of [false, true]) {
      for (const [s, k] of Object.entries(keys)) { await t.click(t.word(".nav button", s)); press(k); }
      if (!back) { await t.click(t.word(".bar .btn", "Save")); await t.until("saved", () => !t.mod.dirty); t.ok("the file is without them", !/shorterBy|"kills"/.test(t.f.mods.empty.text)); }
    }
    t.ok("everything is there again", equal(t.mod.doc, first));
  },
  async filledin(t) { // the ranks are filled in by an edit that changes how many there are, and by no other
    await begin(t, { levelling: { abilityRanks: 6 } });
    await t.click(t.word(".nav button", "Levelling"));
    await t.until("the strip", () => t.$(".strip20 [data-k]").textContent);
    for (let i = 0; i < 4; i++) await t.click(`[data-k="${L}points/2"]`);
    t.is("a point clicked four times", [t.mod.doc.abilities, t.mod.dirty], [undefined, false]);
    await t.click(`[data-k="${L}gate/early/more"]`);
    t.is("another gate", t.mod.doc.abilities, undefined);
    await t.click(`[data-k="${L}gate/early/less"]`);
    await t.click(`[data-k="${L}abilityRanks/more"]`);
    t.is("one rank more", t.mod.doc.abilities, { resample: "linear" });
    await t.click(`[data-k="${L}abilityRanks/less"]`);
    t.is("and the file's again", [t.mod.doc.abilities, t.mod.dirty], [undefined, false]);
    edit("", d => { (d.abilities = { resample: "linear" }); });
    await t.click(`[data-k="${L}abilityRanks/more"]`);
    await t.click(`[data-k="${L}abilityRanks/less"]`);
    t.is("filled in at the player's word: it stays", t.mod.doc.abilities, { resample: "linear" });
  },
  async ultimate(t) { // the ultimate's levels follow its ranks
    await begin(t, { levelling: { ultimateRanks: 2, ultimateLevels: [4, 7] } });
    await t.click(t.word(".nav button", "Levelling"));
    const levels = () => t.mod.doc.levelling.ultimateLevels;
    await t.click(`[data-k="${L}ultimateRanks/more"]`);
    t.is("one more at the same distance", levels() || t.mod.doc.levelling, [4, 7, 10]);
    await t.click(`[data-k="${L}ultimateLevels/first/less"]`);
    await t.click(`[data-k="${L}ultimateRanks/less"]`);
    t.is("one less drops the last", levels(), [3, 6]);
    await t.click(`[data-k="${L}ultimateRanks/less"]`);
    t.is("and one more", levels(), [3]);
  },
  async nulls(t) { // a member that is null is left out for the compiler, and so for the page; the file keeps it
    const NULLS = { maps: null, levelling: null, economy: null, rules: null, items: null, shapers: null, abilities: null, description: null };
    const IN = { levelling: { gate: null, points: [1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0], ultimateLevels: null, startRanks: { q: null } }, economy: { xp: null, deathTimer: null, baseSpeed: null, powerLevel: null, takedownVim: null, permanentStats: null }, rules: { victory: null, bindings: { respawn: null }, surrender: { allowed: null }, lobbyPreset: null }, shapers: { edits: null, health: null }, abilities: { exceptions: null, numbers: null, resample: null } };
    for (const [what, extra, screen] of [["the blocks", NULLS], ["what is in them", IN]]) {
      const file = { format: 1, id: "empty", title: "Empty", ...extra };
      t.f.mods.empty.text = JSON.stringify(file);
      await t.open("Empty");
      for (const s of ["Shapers", ...SCREENS]) {
        await t.click(t.word(".nav button", s));
        await t.checked();
        if (s === "Where it's played") t.ok(what + ": On every map is lit", t.box("v:maps/all").classList.contains("on"));
        if (s === "Levelling" || s === "Experience and vim" || s === "Match rules") t.is(`${what}: nothing is on under ${s}`, t.$$(".page input[type=checkbox]:checked, .page .step.ch, .page .box.ch").length, 0);
      }
      t.is(what + ": the changes", [t.$("h1").textContent, t.mod.dirty], ["0 changes", false]);
      await t.click(t.word(".nav button", "Where it's played"));
      await t.click(`[data-k="v:maps/list"]`);
      await t.click(`[data-k="v:maps/all"]`);
      await t.click(t.word(".nav button", "Match rules"));
      t.box("v:rules.bindings.respawn/on").click();
      t.box("v:rules.bindings.respawn/on").click();
      t.is(what + ": there and back", t.mod.dirty, false);
      edit("", d => { d.title = "Empty again"; });
      await t.click(t.word(".bar .btn", "Save"));
      await t.until("saved", () => !t.mod.dirty && t.f.mods.empty.text.includes("again"));
      t.ok(what + ": the file keeps every null", equal(JSON.parse(t.f.mods.empty.text), { ...file, title: "Empty again" }));
      await t.click(".btn.small.ghost");
    }
  },
  async host(t) { // what only the match host refuses comes without a member: a true sentence, and a fix that works
    await begin(t, { levelling: { startRanks: { r: 1 }, points: [1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0] } });
    await t.click(t.word(".nav button", "Levelling"));
    await t.until("the problem", () => t.word(".prob", "it can't be known from the start"));
    await t.click(t.word(".prob .btn", "Not from the start"));
    t.is("taken away", t.mod.doc.levelling, undefined);
    await t.checked();
    t.is("nothing is left to fix", t.check.list.length, 0);
    for (const [rule, page] of [["levelling.gate", "levels"], ["levelling.ultimate", "levels"], ["levelling.other", "levels"], ["rules.other", "rules"], ["economy.other", "eco"], ["maps.other", "maps"], ["items.other", "items"]]) {
      const path = rule.split(".")[0];
      t.f.only = [{ rule, severity: "error", path, message: "The compiler's words." }];
      edit("", d => { d.description = rule; });
      await t.until(rule, () => t.check.list.some(p => p.finding.rule === rule));
      const p = t.check.list[0];
      t.is(rule + " leads to", p.to.page, page);
      t.$$(".nav button").find(b => b.textContent.startsWith({ levels: "Levelling", rules: "Match", eco: "Experience", maps: "Where", items: "Items" }[page])).click();
      t.ok(rule + " is said there", t.$$(".page .prob span").some(e => visible(e) && e.textContent === p.text));
    }
  },
  async nofield(t) { // a stat the game hasn't, an edit without a number: said at the top of the screen it leads to
    await begin(t, { shapers: { edits: [{ member: "nonsense", scale: 2 }, { shapers: [], member: "basePower" }, { shapers: ["ant"], member: "nonsense", set: 3 }] } });
    await t.checked();
    await t.click(t.word(".nav button", "Shapers"));
    await t.click(".allrow");
    const said = () => t.$$(".page .prob span").filter(visible).map(e => e.textContent);
    t.ok("a stat that isn't there", said().includes("The game has no stat of this name that a mod can change."));
    t.ok("an edit without a number", said().includes("This change isn't complete, or its number is far too large."));
    await t.click(".page .prob .btn");
    await t.checked();
    t.is("taken out", t.mod.doc.shapers.edits.length, 2);
    await t.shaper("Ant", "Stats");
    t.ok("one shaper's", said().includes("The game has no stat of this name that a mod can change."));
    t.is("the screen", app.route.page, "shaper");
  },
};
