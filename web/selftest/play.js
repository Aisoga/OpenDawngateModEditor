// The self-tests of the Test dialog (test.js). t.f.play answers its calls: ("test", id, body) starts, ("test") asks,
// ("test-stop") stops.
const step = (step, more) => ({ id: "mine", title: "Mine", step, text: "Step " + step, pct: -1, running: step !== "done", ...more });
const lead = t => t.$("#eveil .lead")?.textContent, bar = t => t.$("#eveil .meter i")?.style.width;
const button = (t, word) => t.word("#eveil .btn", word);
const press = t => t.click(t.word(".bar .btn", "Test"));

// ready opens a mod whose Test can start; now is the test's status as the backend gives it, refuse its refusal
async function ready(t) {
  const w = { now: null, refuse: null };
  t.f.testState = { enabled: true };
  t.f.play = (call, id, body) => {
    if (call === "test" && id) {
      if (w.refuse) throw Object.assign(new Error("No."), w.refuse);
      w.sent = { id, ...body };
      w.now = step("building");
    }
    if (call === "test-stop") { w.stopped = true; w.now = step("ending", { stopped: true }); }
    return w.now;
  };
  await t.open("Mine");
  await t.until("Test", () => !t.word(".bar .btn", "Test").classList.contains("off"));
  return w;
}

export const cases = {
  async test(t) { // unsaved work is saved, each step, Escape and a click beside it change nothing, Stop, the end
    const w = await ready(t);
    await t.shaper("Ant", "Q");
    await t.type("n:ability_ant_q_bite.damage/0", "90");
    await t.checked();
    await press(t);
    const [level, vim] = t.$$("#eveil .in");
    t.is("the normal start", [level.value, vim.value], ["1", "500"]);
    level.value = "21";
    await t.click(button(t, "Save and start"));
    t.is("a wrong level", [t.$("#eveil .prob").textContent, !!w.sent], ["Start at a level from 1 to 20.", false]);
    level.value = "5";
    vim.value = "3000";
    await t.click(button(t, "Save and start"));
    await t.until("the steps", () => lead(t) === "Step building");
    const at = path => t.f.calls.findIndex(c => c.path === path);
    t.ok("saved first", at("/api/save/mine") >= 0 && at("/api/save/mine") < at("/api/test/mine") && t.f.mods.mine.text.includes("[90,"));
    t.is("what was sent", w.sent, { id: "mine", base: t.mod.base, level: 5, vim: 3000 });
    w.now = step("preparing", { pct: 50 });
    await t.until("a percentage", () => lead(t) === "Step preparing (50%)" && bar(t) === "35%");
    w.now = step("preparing", { note: "The first time takes longer." });
    await t.until("a note", () => t.$("#eveil .hint").textContent === "The first time takes longer.");
    w.now = step("running", { pct: 100 });
    await t.until("the game", () => button(t, "Stop the test"));
    t.key("Escape");
    t.$("#eveil").click();
    await t.sleep(500);
    t.ok("Escape and a click beside it leave it", button(t, "Stop the test") && !w.stopped);
    await t.click(button(t, "Stop the test"));
    await t.until("the stop", () => w.stopped && lead(t) === "Step ending");
    t.ok("one Stop is enough", button(t, "Stop the test").disabled);
    w.now = step("done", { stopped: true });
    await t.until("closed", () => !t.$("#eveil .dialog"));
    t.is("the mod is open as before", t.box("n:ability_ant_q_bite.damage/0").value, "90");
  },
  async testfails(t) { // a refusal, a step that fails, a finding only the start has, not now, a server's mod
    const w = await ready(t);
    await press(t);
    w.refuse = { status: 409, code: "test" };
    await t.click(button(t, "Save and start"));
    await t.until("the refusal", () => t.$("#eveil .prob")?.textContent === "No.");
    w.refuse = null;
    await t.click(button(t, "Save and start"));
    await t.until("the steps", () => lead(t) === "Step building");
    w.now = step("done", { error: "Preparing the game: no room. Then press Test again." });
    await t.until("why", () => t.$("#eveil .prob")?.textContent === w.now.error);
    t.key("Escape");
    t.ok("closed", !t.$("#eveil .dialog"));
    await press(t);
    w.refuse = { status: 422, code: "errors", finding: { rule: "shapers.range", severity: "error", path: "shapers.edits[0].set", message: "too much" } };
    await t.click(button(t, "Save and start"));
    await t.until("the field", () => !t.$("#eveil .dialog") && document.activeElement?.dataset.k?.startsWith("s:"));
    const why = "A game is running. Quit it, then press Test again.";
    t.f.testState = { enabled: false, reason: why };
    await t.until("grey", () => t.word(".bar .btn", "Test").title === why);
    await press(t);
    t.ok("and says why", t.$("#toast").textContent === why && !t.$("#eveil .dialog"));
    await t.click(".btn.small.ghost");
    await t.open(JSON.parse(Object.values(t.f.mods).find(m => !m.own).text).title);
    t.ok("a server's mod has no Test", !t.word(".bar .btn", "Test") && t.word(".bar .btn", "Make my own copy"));
  },
  async testagain(t) { // loaded again during a test, another dialog in between, a launcher that doesn't answer
    let now = step("running");
    t.f.play = call => { if (call === "test-stop") now = step("done", { stopped: true }); return now; };
    const { limits } = await import("../api.js"), { dialog, shut } = await import("../ui.js");
    t.f.testState = { enabled: false, reason: "A test is running already." }; // as after the page was loaded again
    await t.until("shown again", () => button(t, "Stop the test"));
    dialog("", "Something else", "", []);
    await t.sleep(900);
    t.is("the other one stays", t.$("#eveil h2").textContent, "Something else");
    shut();
    await t.until("it comes back", () => button(t, "Stop the test"));
    limits.quick = 100;
    t.f.hang = /^\/api\/test$/;
    await t.until("it can be closed", () => button(t, "Close")?.hidden === false);
    t.ok("Stop stays possible", !button(t, "Stop the test").disabled);
    await t.click(button(t, "Close"));
    t.ok("closed", !t.$("#eveil .dialog"));
    limits.quick = 15e3;
    t.f.release();
    await t.until("there again", () => button(t, "Stop the test"));
    await t.click(button(t, "Stop the test"));
    await t.until("stopped", () => now.step === "done" && !t.$("#eveil .dialog"));
  },
};
