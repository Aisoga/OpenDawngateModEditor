// Where it's played: every map, or the ones that are ticked.
import { h, put as write } from "../ui.js";
import { mod, edit } from "../store.js";
import { cards, check, lines } from "../say.js";
import { folder, readFolder } from "../folder.js";
import { refresh } from "../shell.js";
import * as maps from "../model/maps.js";

const KEY = "v:maps";
export const screen = {
  id: "maps", nav: "Where it's played", changes: maps.changes, place: (f, doc) => maps.place(f, doc, edit),
  draw(scope) {
    readFolder(refresh);
    const how = h("div"), own = () => folder.own.length > 0 || maps.mode(mod.doc) === "own" || maps.mode(mod.saved) === "own";
    scope.part(how, () => String(own()), s => cards(s, KEY, [{ id: "all", title: "On every map", line: "Also on the maps a server adds later." }, { id: "list", title: "Only on the ones you tick", line: "The mod can't be chosen on any other map." },
      own() && { id: "own", title: "Only on its own maps", line: "The ones the mod brings along." }].filter(Boolean), () => maps.mode(mod.doc), id => edit("", (d, saved) => maps.setMode(d, saved, id)), ".cards"));
    const list = h("div.ticks");
    scope.part(list, () => maps.mode(mod.doc) + JSON.stringify(maps.choices(mod.doc, mod.saved)), s => maps.mode(mod.doc) !== "list" ? null
      : maps.choices(mod.doc, mod.saved).map(m => h("div.tick", null, check(s, h("span", null, h("b", null, m.display), h("small", null, m.gone ? "Not on this PC" : m.own ? "The mod brings it along" : "")), { key: `${KEY}.${m.name}`, on: () => maps.ticked(mod.doc, m), set: v => edit("", (d, saved) => maps.tick(d, saved, m, v)) }))));
    const ours = h("div.sec.after", null, h("h3", null, "The mod's own maps")), names = h("div.note");
    ours.append(names);
    scope.watch(() => { ours.hidden = !folder.own.length || maps.mode(mod.doc) === "list"; write(names, folder.own.map(m => m.display).join(", ")); });
    const sec = h("div.sec.after", null, h("h3", null, "The maps"), list);
    scope.watch(() => { sec.hidden = maps.mode(mod.doc) !== "list"; });
    return [h("h1", null, "Where it's played"), h("p.lead", null, "On every map, or only on the ones you tick."), how, lines(scope, KEY), sec, ours];
  },
};
