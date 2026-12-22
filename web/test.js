// The Test dialog: the saved mod, played in a practice game on this PC. Start-Client's launcher does the work
// (DEVELOPING.md "Test": POST /api/test/{id}, GET /api/test, POST /api/test-stop); this file asks, shows how
// far it is, and stops it. app.js calls:
//
//   testing(look)     once: the bar's Test button gets its dialog and the reason why it is grey; look asks for the state
//                     anew, after a test
//   showTest()        shows a test that runs already, if there is one (at every state that says Test can't start now)
//
// While a test runs its dialog stays: Escape doesn't close it, and when another one took its place it comes back. Only
// while the launcher doesn't answer can it be closed; with the next answer it is there again.
import { h, dialog, shut, toast, put, problem, dialogOpen } from "./ui.js";
import { call, at } from "./api.js";
import { mod } from "./store.js";
import { app, onTest, saveMod, openFinding } from "./shell.js";

const NORMAL = { level: 1, vim: 500 }; // the game's own
// how far the bar is at each step's beginning and end
const BAR = { building: [0, 15], preparing: [15, 55], starting: [55, 90], running: [100, 100], ending: [100, 100] };
const pause = ms => new Promise(r => setTimeout(r, ms));
let look = () => {}, following = false, question = null;

export function testing(lookAgain) {
  look = lookAgain;
  onTest(ask, () => app.state?.test?.enabled ? "" : app.state?.test?.reason || "");
}

function ask(id) {
  const rules = mod.doc?.rules || {};
  const box = (value, label, width) => h("input.in", { value: String(value), inputMode: "numeric", autocomplete: "off", "aria-label": label, style: width });
  const level = box(rules.startLevel ?? NORMAL.level, "Start at level"), vim = box(rules.gold?.start ?? NORMAL.vim, "Start with vim", "width:80px");
  const wrong = h("div");
  const say = t => wrong.replaceChildren(...(t ? [problem({ severity: "error", text: t })] : []));
  const go = h("button.btn.primary", { onclick: start }, "Save and start");
  async function start() {
    const num = b => /^\d+$/.test(b.value.trim()) ? +b.value : NaN, l = num(level), v = num(vim);
    if (!(l >= 1 && l <= 20)) { say("Start at a level from 1 to 20."); level.focus(); return; }
    if (!(v >= 0 && v <= 20000)) { say("Start with 0 to 20000 vim, without decimals."); vim.focus(); return; }
    say("");
    go.disabled = true;
    try {
      if (!await saveMod()) return; // the player has been told why
      const { test } = await call(at("test", id), { base: mod.base, level: l, vim: v });
      follow(test);
    } catch (e) { // "silent": it may have started all the same, then the next state brings its dialog
      if (e.code === "errors") { shut(); if (e.finding) openFinding(e.finding); toast(e.message); } else say(e.message);
    } finally { go.disabled = false; }
  }
  for (const b of [level, vim]) b.onkeydown = e => { if (e.key === "Enter" && !go.disabled) start(); };
  question = dialog("", "Test your mod", [
    h("p.lead", null, "Starts the game on this PC with your mod. You are logged in; choose Play, then Practice."),
    h("div.say", null, "Start at level", level, "with", vim, "vim"),
    h("p.hint", null, "Only for this test. Your mod, your results and your loadouts aren't changed by it."), wrong,
  ], [h("span.gap"), h("button.btn", { onclick: shut }, "Cancel"), go]);
}

export const showTest = () => follow(null);

// follow shows the running test until it is over; first: its status when it was just started. It takes the question's place
async function follow(first) {
  if (following) return;
  following = true;
  let seen = false, p = null;
  for (let t = first; ;) {
    if (t?.running) {
      seen = true;
      if (!p?.box.isConnected && (!dialogOpen() || question?.isConnected)) p = panel();
      p?.show(t);
      await pause(400);
    }
    try { t = (await call("/api/test")).test; } catch { t = null; if (p?.box.isConnected) p.quiet(); await pause(1000); continue; }
    if (!t?.running) { following = false; if (seen) end(t, p); return; }
  }
}
function end(t, p) {
  if (p?.box.isConnected) shut();
  if (t?.error && dialogOpen()) toast(t.error);
  else if (t?.error) dialog("", "Test", problem({ severity: "error", text: t.error }), [h("span.gap"), h("button.btn.primary", { onclick: shut }, "Close")]);
  look();
}

function panel() {
  const bar = h("i"), text = h("p.lead", { role: "status" }), note = h("p.hint", { hidden: true });
  const button = h("button.btn", { onclick: stop }, "Cancel"), close = h("button.btn.ghost", { hidden: true, onclick: shut }, "Close");
  const box = dialog("", "Test", [text, h("div.meter.big", { style: "margin-top:16px" }, bar), note], [close, h("span.gap"), button], () => {});
  let stopping = false;
  async function stop() {
    button.disabled = stopping = true;
    try { await call("/api/test-stop", {}); } catch { button.disabled = stopping = false; } // the next look says what is
  }
  const hint = s => { put(note, s || ""); note.hidden = !s; };
  return {
    box,
    show(t) {
      const [from, to] = BAR[t.step] || [0, 0], known = t.pct >= 0 && to > from;
      put(text, known ? `${t.text} (${t.pct}%)` : t.text);
      hint(t.note);
      close.hidden = true;
      bar.style.width = (known ? from + (to - from) * t.pct / 100 : to) + "%";
      put(button, t.step === "running" || t.step === "ending" ? "Stop the test" : "Cancel");
      button.disabled = stopping || t.step === "ending";
    },
    quiet() { hint("The launcher doesn't answer. This goes on when it does."); close.hidden = false; },
  };
}
