// One shaper: its stats and its abilities, a row for each number and beside them the text players read.
import { h, svg, ICON, picture, put, box, back, problemLines, problemList, light, litKey, onLight, stepOf } from "../ui.js";
import { mod, edit } from "../store.js";
import { cat, shaper } from "../catalog.js";
import { check, want, problemsAt } from "../check.js";
import { many, same, shown, stored, text, write, unitWords, unitTail } from "../format.js";
import * as stats from "../model/stats.js";
import * as abilities from "../model/abilities.js";
import { abilityProblem } from "../problems.js";
import { go, changeList, refresh } from "../shell.js";

let more = false, classic = false; // "More numbers" is open; the text shows the normal game's
export const openMore = () => { more = true; };

export const screen = {
  id: "shaper", under: "shapers",
  changes: (doc, tables) => abilities.changes(doc, tables),
  place: abilityProblem,
  draw(scope, route) {
    const s = shaper(route.s), tab = s.tabs.find(t => t.slot === route.slot);
    want(s.abilities.map(a => a.script));
    onLight(null);
    return [top(scope, s, tab ? tab.slot : "Stats"), tab ? ability(scope, tab) : statistics(scope, s)];
  },
};

function top(scope, s, slot) {
  const at = cat.shapers.indexOf(s), near = d => cat.shapers[(at + d + cat.shapers.length) % cat.shapers.length];
  const hop = (d, t) => { const b = h("button.btn.ghost.ico.hop", { title: near(d).name, "aria-label": near(d).name, onclick: () => go({ page: "shaper", s: near(d).id, slot }) }, t); b.dataset.k = "hop" + d; return b; };
  const tab = (name, pic) => {
    const u = h("u"), b = h("button.tab" + (name === slot ? ".on" : ""), { title: name, "aria-pressed": String(name === slot), onclick: () => go({ page: "shaper", s: s.id, slot: name }) }, pic, name, u);
    b.dataset.k = "tab-" + name;
    scope.watch(() => {
      const bad = check.list.some(p => p.severity === "error" && p.to.s === s.id && p.to.slot === name);
      u.hidden = !bad && !changeList().some(c => c.shaper === s.id && c.to.slot === name);
      u.classList.toggle("bad", bad);
      u.title = bad ? "Something has to be fixed here" : "Changed";
    });
    return b;
  };
  return h("div.sh", null, h("button.btn.small.ghost", { onclick: () => go({ page: "shapers" }) }, "\u2039 Shapers"), picture(scope, s.portrait),
    h("div", null, h("h1", null, s.name), h("p", null, [s.title, s.role].filter(Boolean).join(". "))), hop(-1, "\u2039"), hop(1, "\u203a"),
    h("div.tabs", null, tab("Stats", h("i", null, svg(ICON.stats))), s.tabs.map(t => tab(t.slot, t.icon ? picture(scope, t.icon) : h("i", null, svg(ICON.sword))))));
}

const small2 = words => words ? h("small", null, words) : null;

// "More numbers", closed at first; it says how many are changed and whether something in it has to be fixed. A long list
// has a small heading for each kind of number.
const KINDS = [["damage", "Damage"], ["healing", "Healing"], ["ratio", "Extra from stats"], ["duration", "Times"], ["range", "Distances"], ["cost", "Cooldown and cost"], ["cooldown", "Cooldown and cost"], ["other", "Other"]];
function moreRows(scope, rows, row, changed) {
  if (!rows.length) return null;
  const t = h("button", { onclick: () => { more = !more; refresh(); } }), n = h("span"), bad = h("u", { title: "Something has to be fixed here" }, "!"), list = h("div");
  t.dataset.k = "more";
  scope.watch(() => {
    put(t, `${more ? "\u25be" : "\u25b8"} More numbers (${rows.length})`);
    t.setAttribute("aria-expanded", String(more));
    const c = rows.filter(changed).length;
    put(n, c ? c + " changed" : "");
    bad.hidden = !rows.some(r => check.problems.get(r.key)?.some(p => p.severity === "error"));
  });
  scope.part(list, () => more, sc => {
    if (!more) return null;
    const titles = [...new Set(KINDS.map(k => k[1]))], kind = r => (KINDS.find(k => k[0] === r.group) || KINDS.at(-1))[1], groups = titles.map(g => [g, rows.filter(r => kind(r) === g)]).filter(g => g[1].length);
    if (rows.length <= 6 || groups.length < 2) return rows.map(r => row(sc, r));
    return groups.map(([g, l]) => [h("h4", null, g), l.map(r => row(sc, r))]);
  });
  return h("div.sec", null, h("h3", null, t, n, bad), list);
}

// ---- stats --------------------------------------------------------------------------------------------------------
function statistics(scope, s) {
  const all = stats.rows(s), ro = !mod.own;
  const row = (scope, r, first) => {
    const see = stat => stats.look(mod.doc, s, stat), was = stat => { try { return stats.look(mod.saved, s, stat).value; } catch { return null; } };
    const lines = h("div"), bad = problemLines(scope, lines, r.key, ro), parts = [r.base, r.per].filter(Boolean);
    const one = (stat, i, head) => {
      const to = v => (d, saved) => stats.set(d, saved, s, stat, stored(stat, v, [was(stat), stat.value]));
      const step = i === 1 && Math.abs(shown(stat, stat.value)) < 20 ? 0.1 : stepOf(shown(stat, stat.value));
      return box(scope, { k: `${r.key}/${i}`, row: r.key, head, unit: stat.unit === "%" ? "%" : "", name: stat.label, bad,
        state: () => { const v = see(stat); return { value: shown(stat, v.value), normal: shown(stat, stat.value), changed: v.changed, auto: v.all, off: ro || v.locked, hint: v.all ? "As changed for all shapers" : "" }; },
        set: v => edit(`${r.key}/${i}`, to(v)), step: n => edit("", to(+(shown(stat, see(stat).value) + n * step).toFixed(4))) });
    };
    const total = () => {
      if (!r.base || !r.per) return null;
      const b = h("b.lvl"), small = h("small", { title: "The normal game's value" }), at20 = of => text(shown(r.base, of(r.base)) + 19 * shown(r.per, of(r.per)));
      scope.watch(() => { put(b, at20(x => see(x).value)); put(small, at20(x => x.value)); });
      return h("div.box", null, first && h("em", null, "Level 20"), b, small);
    };
    const e = h("div.vals" + (first ? ".first" : ""), null, h("div.lab" + (first ? ".low" : ""), null, r.label, small2(unitWords((r.base || r.per).unit) || (r.base ? "" : "each level"))),
      h("div.boxes", null, r.base ? one(r.base, 0, first && "Level 1") : h("div.box.void"), r.per && one(r.per, 1, first && "Each level"), total()));
    const locked = h("div.why2", null, "Health is changed for all shapers. Change it under ", h("button.link", { onclick: () => go({ page: "all" }) }, "All shapers"), ", or take the rule there away first.");
    scope.watch(() => { const v = parts.map(see); locked.hidden = ro || !v.some(x => x.locked); e.classList.toggle("ch", v.some(x => x.changed)); });
    e.append(locked);
    if (!ro) e.append(h("div.acts2", null, back(scope, () => parts.some(p => see(p).changed), () => edit("", (d, saved) => parts.forEach(p => stats.set(d, saved, s, p, null))))));
    return [e, lines];
  };
  return [problemList(scope, () => check.list.filter(p => p.to.s === s.id && p.to.slot === "Stats" && !p.keys.length), ro), // a stat the game hasn't
    h("div.sec", null, h("h3", null, "Stats"), all.filter(r => r.main).map((r, i) => row(scope, r, i === 0))),
    moreRows(scope, all.filter(r => !r.main), (sc, r) => row(sc, r, false), r => [r.base, r.per].some(p => p && stats.look(mod.doc, s, p).changed))];
}

// ---- an ability ----------------------------------------------------------------------------------------------------
const tableOf = e => check.tables.get(e.id.toLowerCase());
const seeIn = (e, a, doc = mod.doc) => abilities.look(doc, e, a, tableOf(e));

function ability(scope, tab) {
  const ro = !mod.own, forms = tab.forms, several = forms.length > 1, waiting = () => abilities.otherRanks(mod.doc) && !check.inspect;
  // the boxes are made anew only when a number of ranks changes
  const shape = () => [waiting(), ...forms.map(a => a.rows.map(e => seeIn(e, a).values.length).join(""))].join("|");
  const left = scope.part(h("div"), shape, sc => waiting() ? h("p.note", null, "The values of the ranks are being worked out\u2026") : forms.map(a => form(sc, a, several, ro)));
  const seg = [["Your mod", false], ["Normal game", true]].map(([t, on]) => {
    const b = h("button", { onclick: () => { classic = on; refresh(); } }, t);
    b.dataset.k = "seg-" + on;
    scope.watch(() => { b.classList.toggle("on", classic === on); b.setAttribute("aria-pressed", String(classic === on)); });
    return b;
  });
  const tips = forms.map(a => tooltip(scope, a));
  onLight(() => tips.forEach(t => t.light()));
  return h("div.two", null, left, h("div.side", null, h("div.cap", null, "What players read", h("div.seg", null, seg)), tips.map(t => t.node)));
}

function form(scope, a, several, ro) {
  const of = section => a.rows.filter(e => e.section === section);
  const sec = (section, title) => {
    const rows = of(section), first = rows.find(e => seeIn(e, a).values.length > 1);
    return rows.length ? h("div.sec", null, h("h3", null, title), rows.map(e => number(scope, a, e, e === first, ro))) : null;
  };
  const n = abilities.ranks(mod.doc, a.slot), filled = a.ranks && n !== a.ranks && a.rows.some(e => seeIn(e, a).values.length !== e.normal.length);
  const note = filled && h("p.note.fill");
  if (note) scope.watch(() => put(note, `Your mod gives this ability ${many(n, "rank", "ranks")} instead of ${a.ranks}.` + (a.rows.some(e => seeIn(e, a).auto) ? ` The dashed values are filled in between the normal ones${ro ? "" : "; type over any of them"}.` : "")));
  return [several && h("div.form", null, a.icon && picture(scope, a.icon), h("b", null, a.name), a.alternate && h("span", null, "the other form")),
    note,
    sec("main", "What it does"), sec("ratio", "Extra from stats"), sec("cost", "Cooldown and cost"),
    moreRows(scope, of("more"), (sc, e) => number(sc, a, e, false, ro), e => seeIn(e, a).changed),
    !a.rows.length && h("p.note", null, "This one has no numbers that can be changed.")];
}

const lights = (node, key) => { node.onmouseenter = () => light(key); node.onmouseleave = () => light(""); return node; };

function number(scope, a, e, first, ro) {
  const see = () => seeIn(e, a), n = see().values.length, lines = h("div"), bad = problemLines(scope, lines, e.key, ro), lab = h("div.lab", null, e.title, small2(e.sub));
  if (e.locked) return [lights(h("div.vals", null, lab, h("div.fix2", null, write(e, e.normal[0]) + (e.unit === "%" ? "%" : "")), h("div.why2", null, e.locked)), e.key), lines];
  const normal = e.normal.map(x => shown(e, x)), step = stepOf(normal[0]);
  const known = i => { const v = seeIn(e, a, mod.saved); return [v.values.length === n ? v.values[i] : null, see().normal[i]]; };
  const to = (i, v) => (d, saved) => { const now = seeIn(e, a, d), l = now.values.slice(); l[i] = v; abilities.setAll(d, saved, e, l, now.normal); };
  const boxes = Array.from({ length: n }, (_, i) => box(scope, { k: `${e.key}/${i}`, row: e.key, unit: e.unit === "%" ? "%" : "", head: first && n > 1 ? "Rank " + (i + 1) : null, name: n > 1 ? `${e.name2}, rank ${i + 1}` : e.name2, bad,
    state: () => { const v = see(); return { value: shown(e, v.values[i]), normal: shown(e, v.normal[i]), changed: v.changed && !same(v.values[i], v.normal[i]), auto: v.auto, off: ro, hint: v.unfilled ? "This one isn't filled in: it stays as in the normal game until you type." : "" }; },
    set: v => edit(`${e.key}/${i}`, to(i, stored(e, v, known(i)))), step: d => edit("", to(i, stored(e, +(shown(e, see().values[i]) + d * step).toFixed(4), known(i)))) }));
  const scale = f => edit("", (d, saved) => {
    const v = see(), whole = normal.every(x => x === Math.round(x)) && Math.max(...normal.map(Math.abs)) >= 10;
    abilities.setAll(d, saved, e, v.values.map((x, i) => { const y = shown(e, x) * f; return stored(e, whole ? Math.round(y) : +y.toFixed(Math.abs(y) < 1 ? 3 : 2), known(i)); }), v.normal);
  });
  const ten = (f, t, word) => h("button.mini", { title: n > 1 ? `10% ${word} at every rank` : `10% ${word}`, "aria-label": `${e.name2}: 10% ${word}`, onclick: () => scale(f) }, t);
  const row = h("div.vals" + (first ? ".first" : ""), null, lab, h("div.boxes", null, boxes),
    !ro && h("div.acts2", null, ten(.9, "\u221210%", "less"), ten(1.1, "+10%", "more"), back(scope, () => see().changed, () => edit("", (d, saved) => abilities.setAll(d, saved, e, null, see().normal)))));
  scope.watch(() => row.classList.toggle("ch", see().changed));
  return [lights(row, e.key), lines];
}

// ---- the text players read -----------------------------------------------------------------------------------------
function tooltip(scope, a) {
  const line = h("span"), p = h("p"), node = h("div.tip", null, h("div.th", null, a.icon && picture(scope, a.icon), h("div", null, h("b", null, a.name), line)), p);
  const value = (group, word) => { const e = a.rows.find(e => e.group === group && e.section === "cost" && e.kind !== "number"); return e ? `${word} ${(classic ? e.normal : seeIn(e, a).values).map(v => write(e, v)).join("/")}${unitTail(e.unit)}` : null; };
  const keyOf = x => x.script && x.field ? "n:" + (x.script + "." + x.field).toLowerCase() : "";
  const now = x => { const e = !classic && keyOf(x) && cat.entries.get(keyOf(x).slice(2)); return !!e && seeIn(e, a).changed && !problemsAt(e.key).some(p => p.severity === "error"); }; // with an error the text has the normal number
  const hot = () => { const k = litKey(); for (const b of p.querySelectorAll("[data-r]")) b.classList.toggle("hot", b.dataset.r === k); };
  let was = "";
  scope.watch(() => {
    put(line, [value("cooldown", "Cooldown"), value("cost", "Cost")].filter(Boolean).join("\u2003"));
    const t = check.tips.get(a.script.toLowerCase()), parts = (classic ? t?.classic?.parts : t?.parts) || [];
    const sign = t ? JSON.stringify([classic, parts, parts.map(now)]) : "none" + check.error;
    if (sign === was) return;
    was = sign;
    if (!t) { p.replaceChildren(check.error || "\u2026"); return; } // the first answer isn't there yet
    p.replaceChildren(...(parts.length ? parts.map(x => {
      if (!x.c && !x.script) return x.t;
      const b = h("b" + (now(x) ? ".now" : ""), null, x.t);
      b.style.color = /^#[0-9a-f]{6}$/i.test(x.c || "") ? x.c : "#fff";
      if (keyOf(x)) b.dataset.r = keyOf(x);
      return b;
    }) : [a.slot === "Basic" ? "A basic attack has no text in the game." : "The game has no text for this one."]));
    hot();
  });
  return { node, light: hot };
}
