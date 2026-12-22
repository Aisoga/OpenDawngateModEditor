// Match rules: the map editor's cards and fields, for what a mod changes on every map it is played on.
import { h, put as write } from "../ui.js";
import { mod, edit } from "../store.js";
import { text, many } from "../format.js";
import { get, put } from "../model/block.js";
import { say, check, cards, lines, lost } from "../say.js";
import { refresh } from "../shell.js";
import { PRESETS, presetOf, setPreset, setLobby, turn, numbers, WINS, BACK, at, clock, respawnAt, wavesBy, vimBy, LOBBY, lobbyOf, lobbySpec, lobbyWords, winsItself, changes, place } from "../model/rules.js";

const MODES = [["none", "The server decides", "Usually Standard."], ["standard", "Standard"], ["draft", "Draft"], ["custom", "Your own", "You choose the lobby's settings here."], ["server", "A server's preset", "By its name, where a server has it."]];
let shows = null; // a choice the value alone can't tell: {mod, mode, value}, while the value is the one it was made with

export const screen = {
  id: "rules", nav: "Match rules", changes, place: (f, doc) => place(f, doc, edit),
  draw(scope) {
    const n = numbers(), doc = () => mod.doc, on = x => x.get(doc()) !== undefined;
    const usual = (...l) => () => { const x = l.filter(on).filter(y => y.normal !== undefined); return x.length ? "normally " + x.map(y => text(y.shown(y.normal))).join(" and ") : ""; };
    const line = fn => { const e = h("p.hint.works"); scope.watch(() => { const t = fn(); write(e, t); e.hidden = !t; }); return e; };
    const sec = (title, ...kids) => h("div.sec", null, h("h3", null, title), kids);
    const row = (...parts) => say(scope, parts, { normal: usual(...parts.filter(p => p.path)), back: "Back to the map's own" });
    // what a tick switches on, with its sentence
    const only = (when, ...kids) => { const e = h("div.more", null, kids); scope.watch(() => { e.hidden = !when(); }); return e; };
    const choose = id => { const p = PRESETS.find(x => x.id === id), act = () => edit("", (d, s) => setPreset(d, s, p)); if (presetOf(doc()) === "") lost(`${p.title}: the rules you had set are gone.`, "rules", act); else act(); };
    const own = h("p.hint.works");
    scope.watch(() => { const mine = presetOf(doc()) === ""; own.hidden = !mine; write(own, mine ? "Your own rules: none of these cards." : ""); });

    const win = WINS.map(([k, label, start]) => check(scope, label, { key: n[k].key, on: () => on(n[k]), set: v => edit("", (d, s) => turn(d, s, n[k], v, start)) }));
    const tail = h("span"), wins = [
      say(scope, ["The first team to", n.kills, "kills wins."], { reset: false }), say(scope, ["The first team to destroy", n.races, "enemy Bindings wins."], { reset: false }), say(scope, ["After", n.minutes, tail], { reset: false })];
    scope.watch(() => write(tail, `minutes the team ${on(n.races) ? "that destroyed more Bindings wins, then the one with more kills." : "with more kills wins."}`));

    const may = () => get(doc(), "rules.surrender.allowed");
    return [h("h1", null, "Match rules"), h("p.lead", null, "How a match is won, and what the map gives. What you don't set here stays as the map has it: those numbers are dashed and show The Dawngate's."), lines(scope, "v:rules"),
      sec("Start from a card", cards(scope, "rules-card", PRESETS, () => presetOf(doc()), choose, ".cards"), own),
      sec("How to win", h("p.hint.works", null, "Destroying the enemy Guardian always wins. Tick more ways to win: whichever comes first ends the match."),
        WINS.map(([k], i) => [win[i], only(() => on(n[k]), wins[i])]),
        line(() => winsItself(doc()) ? `The Guardian still wins at any time${on(n.minutes) ? `; a tie goes to sudden death, and the next ${on(n.races) ? "Binding or kill" : "kill"} wins` : ""}. A game with this isn't rated.` : "")),
      sec("Players", row("Everybody, bots too, starts at level", n.level), row("A fallen player waits", n.base, "seconds,", n.perLevel, "more for each level and", n.perMinute, "more for each minute of the match."), row("Levels come at", n.speed, "% of the normal speed."),
        line(() => { const l = Math.max(1, Math.min(20, at(doc(), n.level))), l2 = l < 10 ? 10 : Math.min(20, l + 5); return `Level ${l} at 0:00 waits ${text(respawnAt(doc(), l, 0))} s, level ${l2} at 20:00 waits ${text(respawnAt(doc(), l2, 1200))} s.`; })),
      sec("Vim", row("Everybody starts with", n.start, "vim."), row("After that everybody gets", n.passive, "vim a minute, from second", n.from, "on."), row("Killing a player gives", n.bounty, "% of the normal vim."),
        line(() => `About ${Math.round(vimBy(doc(), 600) / 10) * 10} vim by 10:00 without a kill.`)),
      sec("Minions", row("The first wave comes at second", n.first, "and then one every", n.every, "seconds."),
        line(() => { const t = (on(n.minutes) ? n.minutes.get(doc()) : 15) * 60; return `${many(wavesBy(doc(), t), "wave", "waves")} by ${clock(t)}.`; })),
      sec("Bindings", check(scope, "Destroyed Bindings come back", { key: n.back.key, on: () => on(n.back), set: v => edit("", (d, s) => turn(d, s, n.back, v, BACK)) }),
        only(() => on(n.back), say(scope, ["A Binding is back", n.back, "seconds after it fell."], { reset: false }))),
      sec("Spirit wells", row("They open at second", n.opens, "and are locked for", n.relock, "seconds after each capture."), row("They give", n.wells, "% of the normal vim."),
        line(() => `First open at ${clock(at(doc(), n.opens))}.`)),
      sec("Surrender", cards(scope, "v:rules.surrender.allowed", [{ id: "map", title: "The map's own" }, { id: "yes", title: "Teams may surrender" }, { id: "no", title: "No surrender", line: "Only when a player is gone for 5 minutes." }],
        () => may() === undefined ? "map" : may() ? "yes" : "no", id => edit("", (d, s) => put(d, s, "rules.surrender.allowed", { yes: true, no: false }[id])), ".cards"), lines(scope, "v:rules.surrender.allowed"),
        only(() => may() !== false || on(n.after), row("A team can vote for it from minute", n.after, "on, or sooner when the other team is far ahead."))),
      lobby(scope)];
  },
};

function lobby(scope) {
  const PATH = "rules.lobbyPreset", KEY = "v:" + PATH, value = () => get(mod.doc, PATH), of = () => lobbyOf(value());
  const mode = () => {
    const l = of(), s = shows?.mod === mod.id && shows.value === (value() || "") ? shows.mode : "";
    return s === "custom" && (l.mode === "standard" || l.mode === "custom") || s === "server" && l.mode === "none" ? s : l.mode;
  };
  const set = (v, as) => { shows = as ? { mod: mod.id, mode: as, value: v || "" } : null; if (!edit("", (d, s) => put(d, s, PATH, v || undefined))) scope.run(); };
  const pick = id => {
    const from = mode(), done = edit("", (d, s) => setLobby(d, s, from, id));
    shows = id === "custom" || id === "server" ? { mod: mod.id, mode: id, value: value() || "" } : null;
    if (!done || shows) refresh(); // the choice alone changed, or came after the screen was drawn
  };
  const own = () => LOBBY.map(c => {
    const e = h("select.in.sel", { "aria-label": c.name, onchange: () => { const o = { ...of().opts, [c.id]: e.value }; if (winsItself(mod.doc)) delete o.victory; set(lobbySpec(o), "custom"); } }, c.opts.map(([id, t]) => h("option", { value: id }, t)));
    e.dataset.k = `${KEY}/${c.id}`;
    const why = h("small", null, "Your mod has a way to win of its own.");
    scope.watch(() => { const off = c.id === "victory" && winsItself(mod.doc), v = of().opts[c.id]; e.value = !off && c.opts.some(o => o[0] === v) ? v : c.def; e.disabled = !mod.own || off; e.classList.toggle("ch", !off && !!v && v !== c.def); why.hidden = !off; });
    return h("div.say", null, h("span.what", null, c.name), e, why);
  });
  const name = () => {
    const e = h("input.in.name", { maxLength: 24, spellcheck: false, placeholder: "such as brawl", "aria-label": "The preset's name on the server", oninput: () => { const v = e.value.trim(); shows = { mod: mod.id, mode: "server", value: v }; edit(PATH, (d, s) => put(d, s, PATH, v || undefined)); } });
    e.dataset.k = KEY + "/name";
    scope.watch(() => { e.disabled = !mod.own; if (document.activeElement !== e) e.value = of().id || ""; });
    return h("div.say", null, "The server's preset is called", e);
  };
  const two = [h("div", null, own()), h("div", null, name())];
  scope.watch(() => { two[0].hidden = mode() !== "custom"; two[1].hidden = mode() !== "server"; });
  const says = h("p.hint.works");
  scope.watch(() => write(says, mode() === "server" ? "" : mode() === "none" ? "The lobby starts as the server decides." : `The lobby starts on ${lobbyWords(of().opts)}.`));
  return h("div.sec", null, h("h3", null, "Lobby setup"), h("p.hint.works", null, "A custom game with your mod starts its lobby with this. The lobby's admin can still change it."),
    cards(scope, KEY, MODES.map(([id, title, line]) => ({ id, title, line })), mode, pick, ".cards"), two, lines(scope, KEY), says);
}
