// Changes: everything the mod changes, in words, with the way to each number and back; and what players read about it.
import { h, picture, put as write, toast, problemList, back } from "../ui.js";
import { mod, edit, endVisit, undo } from "../store.js";
import { check } from "../check.js";
import { many } from "../format.js";
import { changeList, openFinding, refresh } from "../shell.js";
import { changesOf } from "./index.js";
import { folder, readFolder } from "../folder.js";
import { nameOf } from "../model/maps.js";

const MAX = 200, SHOWN = 8; // the description's letters; the lines the game's lobby has room for (client_ui/lobby/RulesPanel.as)
const GROUPS = [["Shapers", ["all", "shaper"]], ["Items", ["items"]], ["Levelling", ["levels"]], ["Experience and vim", ["eco"]], ["Match rules", ["rules"]], ["Where it's played", ["maps"]], ["Other numbers", ["changes"]]];

export const screen = {
  id: "changes", nav: "Changes",
  draw(scope) {
    readFolder(refresh);
    const ro = !mod.own, title = h("h1"), copy = h("button.btn.small", { onclick: copyList }, "Copy the list"), clear = !ro && h("button.btn.small.ghost", { onclick: undoAll }, "Undo all");
    copy.dataset.k = "copy-list";
    if (clear) clear.dataset.k = "undo-all";
    scope.watch(() => { const n = changeList().length; write(title, many(n, "change", "changes")); copy.hidden = !n; if (clear) clear.hidden = !n; });
    const probs = problemList(scope, () => check.list.filter(p => p.to.page === "changes"), ro);
    const list = scope.part(h("div"), () => changeList().map(c => [c.key, c.from, c.now].join("\t")).join("\n"), s => rows(s, ro));
    return [h("div.head", null, title, h("span.gap"), copy, clear), probs, h("div.two", null, list, h("div.side", null, h("div.cap", null, "What players read in the lobby"), lobby(scope, ro)))];
  },
};

function rows(scope, ro) {
  const list = changeList();
  if (!list.length) return h("div.done", null, "Nothing is changed yet. Your mod plays like the normal game.");
  return GROUPS.map(([t, pages]) => {
    const g = list.filter(c => pages.includes(c.to.page));
    return g.length ? h("div.sec", null, h("h3", null, t), g.map(c => {
      const show = c.to.page !== "changes" && h("button.btn.small.ghost", { onclick: () => openFinding({ to: c.to, keys: [c.key] }), "aria-label": `Show ${c.title}, ${c.what}` }, "Show");
      const e = h("div.chg", null, c.pic ? picture(scope, c.pic) : null, h("div.t", null, h("b", null, c.title), h("span", null, `${c.what}: ${c.from}  \u2192  `, h("em", null, c.now))), show,
        !ro && back(scope, () => true, () => { const i = [...document.querySelectorAll(".chg .back")].indexOf(e.querySelector(".back")); edit("", (d, s) => c.undo(d, s)); [...document.querySelectorAll(".chg .back")].at(i)?.focus({ preventScroll: true }); }, `${c.what}: ${c.tip || "back to the normal game's"}`));
      return e;
    })) : null;
  });
}
function undoAll() {
  if (!edit("", (d, s) => { for (let i = 0; i < 9; i++) { const l = changesOf(d, check.tables); if (!l.length) return; for (const c of l) c.undo(d, s); } })) return;
  const after = mod.doc;
  document.querySelector(".page")?.focus({ preventScroll: true });
  toast("Everything is as in the normal game again.", "Undo", () => { if (mod.doc === after) undo(); });
}
async function copyList() {
  const t = changeList().map(c => `${c.title}: ${c.what}: ${c.from} \u2192 ${c.now}`).join("\n");
  try { await navigator.clipboard.writeText(t); toast("The list is copied."); } catch { toast("The list couldn't be copied."); }
}

// ---- what players read ---------------------------------------------------------------------------------------------
const ONLY = "Played only on: ";
// the compiler's lines without the description, which has its own place here; a map it doesn't know by
// name gets the name this PC knows
function read() {
  const l = (check.inspect?.text || []).slice(check.about ? 1 : 0);
  return l.map(t => t.startsWith(ONLY) ? ONLY + t.slice(ONLY.length, -1).split(", ").map(nameOf).join(", ") + "." : t);
}
function lobby(scope, ro) {
  const name = h("b"), card = h("img.card", { alt: "The mod's picture", draggable: false }), text = h("textarea.in", { maxLength: MAX, disabled: ro, placeholder: "One sentence about your mod", "aria-label": "The mod's description", spellcheck: false });
  text.classList.add("scroll");
  const left = h("small.count"), lines = h("div"), more = h("p.hint");
  text.dataset.k = "description/0";
  text.oninput = () => { const v = text.value.replace(/\s*[\r\n]+\s*/g, " "); edit("description", (d, s) => { if (v.trim()) d.description = v; else if (s.description === "") d.description = ""; else delete d.description; }); };
  text.onkeydown = e => { if (e.key === "Enter") e.preventDefault(); };
  text.onblur = () => { endVisit(); text.value = mod.doc?.description || ""; };
  scope.watch(() => {
    const now = mod.doc.description || "";
    write(name, mod.doc.title || "");
    if (document.activeElement !== text || text.value.replace(/\s*[\r\n]+\s*/g, " ").trim() !== now.trim()) if (text.value !== now) text.value = now;
    write(left, `${[...now].length} / ${MAX}`);
    text.setAttribute("aria-invalid", String(check.list.some(p => p.keys[0] === "description")));
    card.hidden = !folder.card || folder.id !== mod.id;
    if (!card.hidden && card.src !== folder.card) card.src = folder.card;
  });
  scope.part(lines, () => read().join("\n"), () => read().map(t => h("p", null, t)));
  scope.watch(() => { const n = read().length + (mod.doc.description ? 1 : 0); more.hidden = n <= SHOWN; write(more, `The game's lobby has room for the first ${SHOWN} of these ${n} lines.`); });
  return [h("div.lobby", null, card, name, text, left, lines), more];
}
