// The shapers: the portraits to search in, the changed ones marked, and the way to All shapers.
import { h, picture, put } from "../ui.js";
import { cat } from "../catalog.js";
import { check } from "../check.js";
import { many } from "../format.js";
import { go, changeList } from "../shell.js";

let find = "";
export const screen = {
  id: "shapers", nav: "Shapers",
  draw(scope) {
    const search = h("input.in.search", { placeholder: "Find a shaper", "aria-label": "Find a shaper", value: find, spellcheck: false, oninput: () => { find = search.value; scope.run(); } });
    const none = h("p.note", null, "No shaper has this name.");
    const tiles = cat.shapers.map(s => {
      const u = h("u"), t = h("button.tile", { title: [s.name, s.title].filter(Boolean).join(", "), onclick: () => go({ page: "shaper", s: s.id, slot: "Q" }) }, picture(scope, s.portrait), h("span", null, s.name));
      scope.watch(() => {
        const n = changeList().filter(c => c.shaper === s.id).length, bad = check.list.some(p => p.severity === "error" && p.to.s === s.id);
        t.hidden = ![s.name, s.title, s.role].join(" ").toLowerCase().includes(find.trim().toLowerCase());
        t.classList.toggle("ch", n > 0);
        u.classList.toggle("bad", bad);
        put(u, bad ? "!" : String(n));
        u.title = bad ? "Something has to be fixed here" : many(n, "change", "changes");
        if (n || bad) t.append(u); else u.remove();
      });
      return t;
    });
    scope.watch(() => { none.hidden = tiles.some(t => !t.hidden); });
    const changed = h("span"), faces = ["alpha", "shadowassassin", "artist", "creature"].map(id => cat.byId.get(id)).filter(Boolean);
    changed.style.color = "var(--gold-up)";
    const bad = h("u.bad", { title: "Something has to be fixed here" }, "!");
    scope.watch(() => { put(changed, changeList().some(c => c.to.page === "all") ? "changed" : ""); bad.hidden = !check.list.some(p => p.severity === "error" && p.to.page === "all"); });
    return [h("div.head", null, h("h1", null, "Shapers"), h("span.gap"), search),
      h("button.allrow", { onclick: () => go({ page: "all" }) }, h("div.faces", null, faces.map(s => picture(scope, s.portrait))), h("div", null, h("b", null, "All shapers"), h("span", null, "Change everybody's health or speed at once")), h("span.gap"), changed, bad),
      h("div.grid", null, tiles), none];
  },
};
