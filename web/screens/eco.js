// Experience and vim, in sentences. What the normal game doesn't have at all is switched on.
import { h, field, back, picture, put as write, problemLines } from "../ui.js";
import { mod, edit } from "../store.js";
import { cat } from "../catalog.js";
import { shown, stored, unitTail } from "../format.js";
import { say, check, lines } from "../say.js";
import { put } from "../model/block.js";
import { numbers } from "../model/rules.js";
import * as eco from "../model/eco.js";
import * as items from "../model/items.js";

const KEY = "v:economy.";
export const screen = {
  id: "eco", nav: "Experience and vim", changes: eco.changes, place: (f, doc) => eco.place(f, doc, edit),
  draw(scope) {
    const n = eco.eco(), on = b => eco.isOn(mod.doc, b), said = (...p) => say(scope, p, { reset: false });
    const block = (b, ...kids) => {
      const [, label] = eco.BLOCKS.find(x => x[0] === b), more = h("div.more", null, kids);
      const without = b === "takedownVim" && h("span.at", null, h("small.hint", null, "This needs power levels."), mod.own && h("button.btn.small", { onclick: () => edit("", (d, s) => eco.turn(d, s, "powerLevel", true)) }, "Switch power levels on"));
      if (without) scope.watch(() => { without.hidden = on(b) || on("powerLevel"); });
      scope.watch(() => { more.hidden = !on(b); });
      return [h("div.switch", null, check(scope, label, { key: KEY + b, on: () => on(b), off: () => b === "takedownVim" && !on(b) && !on("powerLevel"), set: v => edit("", (d, s) => eco.turn(d, s, b, v)) }), without), lines(scope, KEY + b), more];
    };
    const d = n.deathTimer, b = n.baseSpeed, t = n.takedownVim;
    const levels = h("p.hint.works");
    scope.watch(() => { const v = n.powerLevel.vim.get(mod.doc); write(levels, v > 0 ? `Items for ${v * 5} vim are power level 5. Potions and spells don't count.` : ""); });
    return [h("h1", null, "Experience and vim"), h("p.lead", null, "What fights, creatures and minions give, and how fast a fallen player is back."), lines(scope, "v:economy"),
      h("div.sec", null, h("h3", null, "Experience"), n.xp.map(x => say(scope, [x.name, x, "% of the normal XP"]))),
      h("div.sec", null, h("h3", null, "Coming back faster"),
        block("deathTimer", said("Early deaths are", d.shorterBy, "seconds shorter, in full until minute", d.until, "then less and less until minute", d.gone)),
        block("baseSpeed", said("In their own base everybody is", b.bonus, "% faster, and that fades within", b.fade, "seconds outside it."), said("Damage ends it, and nobody has it when their Guardian fought in the last", b.guardian, "seconds."))),
      h("div.sec", null, h("h3", null, "Vim"), say(scope, ["Everybody starts with", numbers().start, "vim"], { back: "Back to the map's own", normal: () => "normally " + numbers().start.normal }),
        block("powerLevel", said("Players rise one power level for every", n.powerLevel.vim, "vim of the items they carry."), levels),
        block("takedownVim", said("A player of your own power level gives", t.base, "vim,", t.above, "more for each level above yours and", t.below, "less for each level below."), said("It is never less than", t.min, "and never more than", t.max, "vim. Kill streaks don't count."), said("It is a shutdown when the player is", t.shutdown, "or more levels above the attackers.")),
        block("permanentStats", said("A player with six Legendary items can buy a Basic item's stats for", n.permanentStats.price, "vim, again and again. They stay until the match ends."), h("div.perm", null, eco.entries().map(e => entry(scope, e)))))];
  },
};

// one of the six permanent stats: as its Basic item, or with stats of its own
function entry(scope, name) {
  const path = `economy.permanentStats.stats.${name}`, key = "v:" + path, ro = !mod.own, i = eco.basic(name), own = () => eco.ownStats(mod.doc, name);
  const e = h("div");
  scope.part(e, () => { const o = own(); return o ? Object.keys(o).join() + "/" : "basic"; }, s => {
    const o = own(), title = [i ? picture(s, i.icon) : null, h("b", null, "Extra " + (i?.name || name))];
    if (!o) {
      const says = h("span.dim"), b = !ro && h("button.btn.small.ghost", { onclick: () => edit("", (d, sv) => eco.setStats(d, sv, name, eco.basicStats(d, name))) }, "Give it other stats");
      if (b) b.dataset.k = key + "/own";
      s.watch(() => write(says, "gives what the Basic item gives: " + items.statsWords(eco.basicStats(mod.doc, name))));
      return h("div.say", null, title, says, b);
    }
    const under = [], rest = cat.itemStats.filter(x => !(x.stat in o));
    const boxes = Object.keys(o).map(n => {
      const st = items.statOf(n), p = `${path}.${n}`, k = "v:" + p, l = h("div");
      if (!st) return h("span", null, `${o[n]} ${n}`);
      under.push(l);
      const bad = problemLines(s, l, k, ro), now = () => own()?.[n] ?? 0, set = v => (d, sv) => { if (eco.ownStats(d, name)) put(d, sv, p, stored(st, v, [eco.ownStats(sv, name)?.[n], basicOf(n)])); };
      const f = field(s, { k: k + "/0", row: k, name: st.label, bad, state: () => ({ value: shown(st, now()), changed: true, off: ro }), set: v => edit(k, set(v)), step: x => edit("", set(Math.max(0, shown(st, now()) + x))) });
      return h("span.at", null, f, unitTail(st.unit).trim() + (st.unit === "%" ? " " : "") + st.label, !ro && Object.keys(o).length > 1 && h("button.mini", { title: `Without ${st.label}`, "aria-label": `Without ${st.label}`, onclick: () => edit("", (d, sv) => put(d, sv, p)) }, "\u00d7"));
    });
    const add = !ro && rest.length && h("select.in.sel.add", { "aria-label": "Add a stat", onchange: () => { const n = add.value; if (n) edit("", (d, sv) => { if (eco.ownStats(d, name)) put(d, sv, `${path}.${n}`, basicOf(n) || 1 / (items.statOf(n).factor || 1)); }); } }, h("option", { value: "" }, "Add a stat"), rest.map(x => h("option", { value: x.stat }, x.label)));
    if (add) add.dataset.k = key + "/add";
    return [h("div.say", null, title, "gives", boxes, add, !ro && back(s, () => true, () => edit("", (d, sv) => eco.setStats(d, sv, name, null)), "As the Basic item again")), under, lines(s, key)];
  });
  const basicOf = n => i?.stats.find(x => x.stat === n)?.value;
  return e;
}
