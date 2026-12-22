// All shapers: what counts for everybody, before what is changed on a single shaper.
import { h, field, back, problemLines, problemList, dialog, shut } from "../ui.js";
import { check } from "../check.js";
import { mod, edit } from "../store.js";
import { shown, stored, text, unitTail } from "../format.js";
import * as stats from "../model/stats.js";
import { statProblem } from "../problems.js";
import { go } from "../shell.js";

const PCT = { factor: 100 };
export const screen = {
  id: "all", under: "shapers",
  changes: doc => stats.changes(doc),
  place: statProblem,
  draw(scope) {
    const ro = !mod.own, savedOf = get => { try { return get(mod.saved); } catch { return null; } };
    // one sentence with numbers: parts are texts and {name, get(doc), set(doc, saved, value), normal, entry}
    const say = (scope, key, parts, reset, extra) => {
      const lines = h("div"), bad = problemLines(scope, lines, key, ro);
      const changed = p => p.normal != null && text(shown(p.entry, p.get(mod.doc))) !== text(shown(p.entry, p.normal));
      const e = h("div.say", null, parts.map((p, i) => typeof p === "string" ? p : field(scope, { k: `${key}/${i}`, row: key, name: p.name, bad,
        state: () => ({ value: shown(p.entry, p.get(mod.doc)), changed: changed(p), off: ro }),
        set: v => edit(`${key}/${i}`, (d, s) => p.set(d, s, stored(p.entry, v, [savedOf(p.get), p.normal]))),
        step: n => edit("", (d, s) => p.set(d, s, stored(p.entry, Math.max(0, shown(p.entry, p.get(d)) + n * (p.step || 5)), [savedOf(p.get), p.normal]))) })));
      const nums = parts.filter(p => typeof p !== "string"), small = h("small");
      if (!ro) e.append(back(scope, () => reset.always || nums.some(changed), () => edit("", reset)));
      scope.watch(() => { small.textContent = nums.length === 1 && changed(nums[0]) ? "normal: " + text(shown(nums[0].entry, nums[0].normal)) : ""; });
      e.append(small);
      if (extra) e.append(extra);
      return [e, lines];
    };
    const percent = (name, get, set) => ({ name, get, set, normal: 1, entry: PCT });
    const health = scope => {
      if (stats.healthBlock(mod.doc)) {
        const get = m => d => stats.healthBlock(d)?.[m] ?? (m === "sameAt" ? 20 : 1), put = m => (d, s, v) => stats.setBlock(d, s, m, v);
        const reset = Object.assign((d, s) => stats.plain(d, s, null), { always: true });
        const ask = () => {
          const f = get("level1")(mod.doc);
          dialog("", "The same at every level?", h("p.lead", null, `Everybody then has ${text(f * 100)}% of their normal Health at every level, not only at level 1. A single shaper's Health can be changed again too. You can undo this.`),
            [h("span.gap"), h("button.btn", { onclick: shut }, "Cancel"), h("button.btn.primary", { onclick: () => { shut(); edit("", (d, s) => stats.plain(d, s, f)); } }, "Change it")]);
        };
        return say(scope, "a:health", ["At level 1 everybody has", percent("Health at level 1, in % of the normal one", get("level1"), put("level1")), "% of their normal Health. It is back to normal at level",
          { name: "The level with the normal Health", get: get("sameAt"), set: put("sameAt"), normal: 20, entry: {}, step: 1 }], reset, !ro && h("button.btn.small", { onclick: ask }, "Same at every level"));
      }
      return stats.health(mod.doc) == null ? null : say(scope, "a:health", ["Everybody has", percent("Everybody's Health, in % of the normal one", d => stats.health(d) ?? 1, (d, s, v) => stats.setHealth(d, s, v)), "% of their normal Health"], (d, s) => stats.setHealth(d, s, null));
    };
    const speed = scope => stats.factor(mod.doc, "baseMovementSpeed") == null ? null : say(scope, "a:baseMovementSpeed", ["Everybody moves at", percent("Everybody's speed, in % of the normal one", d => stats.factor(d, "baseMovementSpeed") ?? 1, (d, s, v) => stats.setFactor(d, s, "baseMovementSpeed", v)), "% of their normal speed"], (d, s) => stats.setFactor(d, s, "baseMovementSpeed", null));
    // a mod made by hand can change any stat for everybody: those have a line of their own
    const other = (scope, o) => {
      const reset = Object.assign((d, s) => stats.setFactor(d, s, o.member, null), { always: true }), get = d => stats.everyValue(d, o.member) ?? 1;
      return o.how === "scale" ? say(scope, "a:" + o.member, [`${o.label}: everybody has`, percent(o.label, get, (d, s, v) => stats.setFactor(d, s, o.member, v)), "% of their normal one"], reset)
        : say(scope, "a:" + o.member, [`${o.label}: everybody has`, { name: o.label, get, set: (d, s, v) => stats.setValue(d, s, o.member, v), normal: null, entry: o.stat, step: 1 }, unitTail(o.stat.unit).trim()], reset);
    };
    return [h("div.head", null, h("button.btn.small.ghost", { onclick: () => go({ page: "shapers" }) }, "\u2039 Shapers"), h("h1", null, "All shapers")),
      h("p.lead", null, "These count for everybody, before what you change on a single shaper."),
      problemList(scope, () => check.list.filter(p => p.to.page === "all" && !p.keys.some(k => stats.saidFor(mod.doc).includes(k))), ro),
      scope.part(h("div"), () => [!!stats.healthBlock(mod.doc), stats.health(mod.doc) == null, stats.factor(mod.doc, "baseMovementSpeed") == null, stats.others(mod.doc).map(o => o.member + o.how)].join(),
        s => [health(s), speed(s), stats.others(mod.doc).map(o => other(s, o))])];
  },
};
