// Levelling: how many ranks, when they open, and the points of each level. The strip is the compiler's schedule.
import { h, put as write, problem } from "../ui.js";
import { mod, edit } from "../store.js";
import { check, problemsAt } from "../check.js";
import { check as tick, cards, stepper, lines, lost } from "../say.js";
import * as levels from "../model/levels.js";

const K = "v:levelling.";
const change = fn => { // a step that has to spread the points anew says so when they were the player's own
  let gone = false;
  const act = () => edit("", (d, s) => { gone = levels.change(d, s, fn); });
  const L = levels.read(mod.doc);
  if (levels.byHand(L)) { const trial = structuredClone(mod.doc); if (levels.change(trial, mod.saved, fn)) { lost("The points were spread anew.", "levelling", act); return; } }
  act();
};

export const screen = {
  id: "levels", nav: "Levelling", changes: levels.changes, place: (f, doc) => levels.place(f, doc, edit),
  draw(scope) {
    const L = () => levels.read(mod.doc), N = levels.read({}), word = n => Math.abs(n) === 1 ? "level" : "levels";
    const step = (key, name, get, normal, can, set) => stepper(scope, { key: K + key, name, get: () => get(L()), normal, can: v => can(L(), v), set: v => change(set(v)) });
    const words = fn => { const e = h("span"); scope.watch(() => write(e, fn(L()))); return e; };
    const show = (e, when) => { scope.watch(() => { e.hidden = !when(L()); }); return e; };
    // known from the start: a box for each, and the rank where more than one is open at level 1
    const known = s => {
      const e = tick(scope, s === "r" ? "The ultimate too" : s.toUpperCase(), { key: `${K}startRanks${s === "r" ? ".r" : ""}/${s}`, on: () => L().start[s] > 0, off: () => !L().start[s] && (s === "r" ? L().ults < 2 : !levels.atOnce(L())), set: v => change(levels.setKnown(s, v)) });
      const at = h("span.at", null, "at rank", stepper(scope, { key: `${K}startRanks/${s}at`, name: `The rank ${s.toUpperCase()} starts at`, get: () => L().start[s], normal: 0, can: v => v >= 1 && v <= (s === "r" ? L().ults - 1 : levels.atOnce(L())), set: v => change(levels.setStart(s, v)) }));
      return [e, show(at, l => l.start[s] > 0 && (s === "r" ? l.ults > 2 : levels.atOnce(l) > 1) || l.start[s] > 1)];
    };
    const first = step("ultimateLevels/first", "The ultimate's first level", l => levels.even(l)?.first ?? 0, NaN, levels.canFirst, levels.setFirst), every = step("ultimateLevels/step", "Levels between the ultimate's ranks", l => levels.even(l)?.step ?? 0, NaN, levels.canStep, levels.setStep);
    const then = show(h("span.at", null, "and then one every", every, words(l => word(levels.even(l)?.step ?? 0) + ".")), l => (l.levels?.length || 0) > 1);
    const odd = show(h("div.say", null, words(l => l.levels?.length ? `It ranks up at levels ${l.levels.join(", ")}.` : "It never ranks up by itself.")), l => !!l.levels && !levels.even(l));
    return [h("h1", null, "Levelling"), h("p.lead", null, "How many ranks abilities have, when they open, and which levels give a point."), lines(scope, "v:levelling"),
      h("div.sec", null, h("h3", null, "Q, W and E"),
        h("div.say", null, "Each has", step("abilityRanks", "Ranks of Q, W and E", l => l.ranks, N.ranks, levels.canRanks, levels.setRanks), words(l => `${l.ranks === 1 ? "rank" : "ranks"}. The first opens at level ${Math.max(1, l.every - l.k)}, a new one every`), step("gate/every", "Levels between two ranks", l => l.every, N.every, levels.canEvery, levels.setEvery),
          words(l => word(l.every) + ","), step("gate/early", "Levels early", levels.early, levels.early(N), levels.canEarly, levels.setEarly), words(l => `${word(levels.early(l))} ${levels.early(l) < 0 ? "early (below 0 is late)." : "early."}`)),
        lines(scope, K + "abilityRanks"), lines(scope, K + "gate"), h("div.say", null, "Known from the start:", levels.SLOTS.map(known)), lines(scope, K + "startRanks")),
      h("div.sec", null, h("h3", null, "The ultimate"), h("div.say", null, "It has", step("ultimateRanks", "Ranks of the ultimate", l => l.ults, N.ults, levels.canUlts, levels.setUlts), words(l => l.ults === 1 ? "rank." : "ranks.")), lines(scope, K + "ultimateRanks"),
        cards(scope, K + "ultimateLevels", [{ id: "points", title: "Players spend a point on it", line: "As in the normal game, from level 6" }, { id: "auto", title: "It ranks up by itself", line: "At fixed levels, and costs no point" }], () => L().levels ? "auto" : "points", id => change(levels.setAuto(id === "auto"))),
        show(h("div.say", null, "The first rank comes at level", first, then), l => !!l.levels && !!levels.even(l)), odd, show(h("div", null, h("div.say", null, "Known from the start:", known("r"))), l => !!l.levels || l.start.r > 0), lines(scope, K + "ultimateLevels"), lines(scope, K + "startRanks.r")),
      h("div.sec", null, h("h3", null, "Level by level"), strip(scope), verdict(scope))];
  },
};

const LEVELS = [...Array(20).keys()];
function strip(scope) {
  const own = mod.own, cells = (cls, tag = "div") => LEVELS.map(() => h(tag + cls)), label = (t, cls = "") => h("div.l" + cls, null, t);
  const points = cells("", own ? "button" : "div"), ranks = cells(".rk"), ranks0 = cells(".c"), ults = cells(".ul"), ults0 = cells(".c");
  const plan = () => check.inspect?.levelling, given = () => { const p = levels.read(mod.doc).points; return p?.length === 20 ? p : null; }; // points the document gives are shown at once
  points.forEach((b, i) => {
    b.dataset.k = `${K}points/${i + 1}`;
    if (own) b.onclick = () => edit("", (d, s) => levels.setPoint(d, s, i, (Math.max(0, levels.pointsOf(levels.read(d))[i] || 0) + 1) % 4));
  });
  scope.watch(() => {
    const p = plan(), mine = given();
    if (!p) return; // the first answer isn't there yet
    const up = (row, i, m) => row[i][m] > (i ? row[i - 1][m] : 0);
    LEVELS.forEach(i => {
      const now = p.levels[i], was = p.classic.levels[i], n = mine ? mine[i] : now.points;
      write(points[i], n ? String(n) : "\u2013");
      points[i].className = `p${n}` + (n !== was.points ? " diff" : "");
      points[i].title = (own ? "Click to change. " : "") + "Normal: " + was.points;
      points[i].setAttribute("aria-label", `Points at level ${i + 1}: ${n}`);
      const a = up(p.levels, i, "abilityRank"), u = up(p.levels, i, "ultimateRank");
      write(ranks[i], a ? String(now.abilityRank) : ""); ranks[i].className = "rk" + (a ? " up" : ""); ranks[i].title = a ? `Rank ${now.abilityRank} opens here` : "";
      write(ranks0[i], up(p.classic.levels, i, "abilityRank") ? String(was.abilityRank) : "");
      write(ults[i], u ? String(now.ultimateRank) : ""); ults[i].className = "ul" + (u ? " up" : now.ultimateRank ? " has" : ""); ults[i].title = u ? `Rank ${now.ultimateRank}` : "";
      write(ults0[i], up(p.classic.levels, i, "ultimateRank") ? String(was.ultimateRank) : "");
    });
  });
  return h("div.strip20", null, label("Level", ".n"), LEVELS.map(i => h("div.n", null, String(i + 1))), label("Points"), points, label("Q, W, E rank"), ranks, label("normal", ".c"), ranks0, label("Ultimate rank"), ults, label("normal", ".c"), ults0);
}

// verdict says whether the points fit: the compiler's problem with its way out, or that all is well
function verdict(scope) {
  const e = h("div"), other = h("p.note");
  let was = "";
  scope.watch(() => {
    const list = problemsAt(K + "points"), L = levels.read(mod.doc), left = !!check.inspect?.left?.includes("levelling") && !check.inspect.levelling.refused;
    write(other, left ? "The strip shows the normal game's levels until the problem above is fixed." : "");
    other.hidden = !left;
    const fine = !list.length && !left && check.rev === mod.rev ? levels.pointsWords(L) : null, all = list.length ? list : fine && !fine.bad && !fine.warn ? [{ severity: "fine", text: fine.text }] : null;
    if (!all) { if (left) e.replaceChildren(); return; }
    const sign = all.map(p => p.severity + p.text).join("\n");
    if (sign === was && e.firstChild) return;
    was = sign;
    e.replaceChildren(...all.map(p => { const n = problem(p, !mod.own); if (p.severity === "fine") n.className = "prob ok"; return n; }));
  });
  return [other, e];
}
