// The start screen: the player's mods, the ones from servers, unsaved work whose mod is gone, and New mod.
import { h, svg, ICON, dialog, shut, toast, put } from "../ui.js";
import { call, at, canOpen, silent } from "../api.js";
import { cat } from "../catalog.js";
import { many } from "../format.js";
import { app, openMod, copyMod, bring, attempt, refresh } from "../shell.js";
import { changesOf } from "./index.js";
import { parse } from "../doc.js";

const counts = new Map(); // id -> {changed, n}: the changes in a mod's file, counted once for each time it was written
let counting = false;
async function count() {
  if (counting || !cat || silent) return;
  counting = true;
  for (const m of app.state?.mods || []) {
    if (!m.own || !m.reads || counts.get(m.id)?.changed === m.changed) continue;
    let n = null;
    try { n = changesOf(parse((await call(at("mod", m.id))).text).doc).length; } catch (e) { if (e.code === "silent") break; /* else the card goes without it */ }
    counts.set(m.id, { changed: m.changed, n });
    refresh();
  }
  counting = false;
}
export function when(t, now = new Date()) {
  const d = new Date(t), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), days = Math.round((day(now) - day(d)) / 864e5);
  if (isNaN(d)) return "";
  return "Edited " + (days <= 0 ? "today" : days === 1 ? "yesterday" : "on " + d.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(d.getFullYear() !== now.getFullYear() && { year: "numeric" }) }));
}

const again = async () => { try { app.state = await call("/api/state"); } catch { /* the page says so */ } refresh(); };

export function start(scope, body) {
  const s = h("div.start.scroll"), lead = h("p.lead"), list = h("div");
  scope.watch(() => {
    const c = app.state?.compiler;
    put(lead, silent ? "The launcher doesn't answer. Close this window and open the mod editor there again." : c?.state === "off" ? c.message : "A mod changes the rules of a game: shapers, items, levelling. The normal game stays as it is.");
    s.classList.toggle("art", !!app.state?.art?.backdrop);
    count();
  });
  s.append(h("h1", null, "Your mods"), lead, list);
  scope.part(list, () => JSON.stringify([app.state?.mods, app.state?.drafts, [...counts]]), () => cards(app.state || {}));
  body.replaceChildren(s);
}

function cards(state) {
  const mods = state.mods || [], mine = mods.filter(m => m.own), theirs = mods.filter(m => !m.own), gone = state.drafts || [];
  const text = m => m.reads ? h("p", null, m.description || "No description yet.") : h("p.why", null, m.problem);
  const bin = m => { const b = h("button.del", { title: "Delete", "aria-label": `Delete ${m.title}`, onclick: () => remove(m) }, svg(ICON.bin)); return b; };
  const own = m => {
    const n = counts.get(m.id)?.n, small = [n != null && many(n, "change", "changes"), when(m.changed)].filter(Boolean).join(". ");
    const inside = [h("b", null, m.title), text(m), h("small" + (m.draft ? ".un" : ""), null, m.draft ? "With changes that aren't saved" : small)];
    return h("div.wrap", null, m.reads ? h("button.mod", { onclick: () => openMod(m.id) }, inside) : h("div.mod", null, inside), canOpen(m.id) && bin(m)); // no call takes another folder's name
  };
  return [h("div.mods", null, h("button.mod.new", { onclick: newMod }, h("i", null, "+"), h("b", null, "New mod")), mine.map(own)),
    gone.length ? [h("h2.cap", null, "Unsaved work of mods that are gone"), h("div.mods", null, gone.map(d => h("div.mod.own", null, h("b", null, d.title), h("p", null, "This mod's folder isn't there any more, but your last changes are."), h("small", null, when(d.saved)),
      h("div.acts", null, h("button.btn.small", { onclick: () => bring("This couldn't be brought back", d.title, () => call(at("draft", d.id, "restore"), {})) }, "Make the mod anew"), h("button.btn.small.ghost", { onclick: () => throwAway(d) }, "Throw away")))))] : null,
    theirs.length ? [h("h2.cap", null, "From servers you played on"), h("div.mods", null, theirs.map(m => h("div.mod.own", null, h("b", null, m.title), text(m), h("small", null, "From the server " + m.server),
      h("div.acts", null, m.reads && [h("button.btn.small", { onclick: () => openMod(m.id) }, "Look"), h("button.btn.small", { onclick: () => copyMod(m.id, m.title) }, "Make my own copy")]))))] : null];
}

function throwAway(d) {
  dialog("", "Throw it away?", h("p.lead", null, "The unsaved changes of ", h("b", null, d.title), " are gone then. This can't be undone."),
    [h("span.gap"), h("button.btn", { onclick: shut }, "Cancel"), h("button.btn.primary", { onclick: async () => { shut(); await attempt("That didn't work", () => call(at("draft", d.id, "drop"), {})); again(); } }, "Throw away")]);
}
function remove(m) {
  dialog("", "Delete this mod?", h("p.lead", null, h("b", null, m.title), " leaves your mods. You can undo this right after."),
    [h("span.gap"), h("button.btn", { onclick: shut }, "Cancel"), h("button.btn.primary", { onclick: async () => {
      shut();
      const r = await attempt("This mod couldn't be deleted", () => call(at("delete", m.id), {}));
      await again();
      if (r) toast(`${m.title} is deleted.`, "Undo", async () => { await attempt("It couldn't be brought back", () => call("/api/undelete", { deleted: r.deleted })); again(); });
    } }, "Delete")]);
}

function newMod() {
  const all = app.state?.templates?.length ? app.state.templates : [{ id: "empty", title: "Empty", line: "Everything as in the normal game. You change what you like." }];
  let from = all[0].id;
  const name = h("input.in", { id: "newname", maxLength: 24, placeholder: "My first mod", spellcheck: false });
  const pick = h("div.pick", null, all.map(t => h("button", { onclick: () => { from = t.id; mark(); } }, h("b", null, t.title), h("span", null, t.line))));
  const mark = () => [...pick.children].forEach((b, i) => { b.classList.toggle("on", all[i].id === from); b.setAttribute("aria-pressed", String(all[i].id === from)); });
  const create = async () => { const title = name.value.trim() || "My first mod"; shut(); await bring("This mod can't be made", title, () => call("/api/new", { title, from })); };
  name.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); create(); } }; // else the same key would press the card that has the focus again
  mark();
  dialog("wide", "New mod", [h("label.lbl", { htmlFor: "newname" }, "Name"), name, h("label.lbl", null, "Start from"), pick], [h("span.gap"), h("button.btn", { onclick: shut }, "Cancel"), h("button.btn.primary", { onclick: create }, "Create")]);
}
