// The items: all of them to pick from, and beside them the picked one's price, stats and what it is built from.
import { h, picture, put as write, box, back, problemLines, stepOf } from "../ui.js";
import { mod, edit } from "../store.js";
import { cat } from "../catalog.js";
import { check } from "../check.js";
import { shown } from "../format.js";
import { lines } from "../say.js";
import * as items from "../model/items.js";

let chosen = "";
export const screen = {
  id: "items", nav: "Items", changes: items.changes, place: (f, doc) => items.place(f, doc, edit),
  draw(scope, route) {
    const at = items.item(route.item) || items.item(chosen) || cat.items[0];
    chosen = at?.item || "";
    if (!at) return h("p.note", null, "The game has no items that can be changed.");
    const choose = i => { chosen = i.item; scope.run(); };
    const tile = i => {
      const b = h("button", { onclick: () => choose(i) }, picture(scope, i.icon));
      b.dataset.k = "item-" + i.item;
      scope.watch(() => {
        const bad = check.list.some(p => p.severity === "error" && p.to.item === i.item), ch = items.changedItem(mod.doc, i), t = `${i.name}, ${items.priceOf(mod.doc, i)} vim`;
        b.className = [chosen === i.item && "on", ch && "ch", bad && "bad"].filter(Boolean).join(" ");
        b.setAttribute("aria-pressed", String(chosen === i.item));
        if (b.title !== t) b.title = t;
        b.setAttribute("aria-label", t + (bad ? ", something has to be fixed" : ch ? ", changed" : ""));
      });
      return b;
    };
    const tiers = [...new Set(cat.items.map(i => i.tier))];
    return [h("h1", null, "Items"), h("p.lead", null, "Pick an item to change its price and its stats."), lines(scope, "v:items"), h("div.two", null,
      h("div", null, tiers.map(t => h("div.sec", null, h("h3", null, t), h("div.igrid", null, cat.items.filter(i => i.tier === t).map(tile))))),
      scope.part(h("div.side"), () => chosen, s => one(s, items.item(chosen), choose)))];
  },
};

function one(scope, i, choose) {
  const ro = !mod.own;
  const row = p => {
    const key = items.keyOf(i, p), under = h("div"), bad = problemLines(scope, under, key, ro), see = () => items.look(mod.doc, i, p), step = p.stat ? stepOf(shown(p, p.value)) : 20;
    const to = v => (d, saved) => items.set(d, saved, i, p, items.typed(saved, i, p, v));
    const e = h("div.vals", null, h("div.lab", null, p.label), h("div.boxes", null, box(scope, { k: key + "/0", row: key, name: `${i.name}: ${p.label}`, unit: p.unit === "%" ? "%" : "", bad,
      state: () => { const v = see(); return { value: shown(p, v.value), normal: shown(p, v.normal), changed: v.changed, off: ro }; },
      set: v => edit(key, to(v)), step: n => edit("", to(Math.max(0, +(shown(p, see().value) + n * step).toFixed(4)))) })),
    !ro && h("div.acts2", null, back(scope, () => see().changed, () => edit("", (d, saved) => items.set(d, saved, i, p, null)))));
    scope.watch(() => e.classList.toggle("ch", see().changed));
    return [e, under];
  };
  const links = (title, l) => l.length ? [h("small.hint", null, title), h("div.links", null, l.map(x => {
    const t = h("span"), b = h("button", { onclick: () => choose(x) }, picture(scope, x.icon), t);
    b.dataset.k = `link-${title}-${x.item}`;
    scope.watch(() => write(t, `${x.name}, ${items.priceOf(mod.doc, x)}`));
    return b;
  }))] : null;
  return [h("div.sh", null, picture(scope, i.icon), h("div", null, h("h1", null, i.name), h("p", null, i.tier + " item"))), items.parts(i).map(row), lines(scope, "v:items." + i.item),
    links("Built from", items.madeFrom(i)), links("Used for", items.usedFor(i))];
}
