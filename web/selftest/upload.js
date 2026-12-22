// The self-tests of Upload (shell.js): the button in the bar, the saved mod in a zip, its dialog.
const Q = "n:ability_ant_q_bite.damage/0", HP = "s:ant.baseHealth/0";
const up = t => t.word(".bar .btn", "Upload"), off = t => up(t).classList.contains("off") && up(t).getAttribute("aria-disabled") === "true";
const at = (t, path) => t.f.calls.findIndex(c => c.path === path), said = t => t.$("#toast.on")?.firstChild.textContent;
const box = t => t.$("#eveil .dialog"), button = (t, word) => t.word("#eveil .btn", word);
async function change(t, value) { await t.shaper("Ant", "Q"); await t.type(Q, value); await t.checked(); }

export const cases = {
  async upload(t) { // grey without a change, saved first, off meanwhile, the dialog, Explorer only at a click
    await t.open("Mine");
    t.is("the bar", t.texts(".bar .btn").slice(1).filter(Boolean), ["Upload", "Save", "Test"]);
    if (!off(t)) { await t.click(t.word(".nav button", "Changes")); await t.click(t.word(".btn", "Undo all")); await t.click(t.word(".bar .btn", "Save")); await t.until("saved", () => !t.mod.dirty); }
    t.is("nothing is changed", [off(t), up(t).title], [true, "Nothing is changed yet"]);
    await t.click(up(t));
    t.is("a click says so", [said(t), at(t, "/api/zip/mine")], ["Nothing is changed yet.", -1]);
    await change(t, "90");
    t.is("ready", [off(t), up(t).title], [false, "Packs your mod into one file to give to somebody who runs a server"]);
    t.f.calls.length = 0;
    t.f.slow = [[/api\/save\/mine/, 80], [/api\/zip\/mine/, 80]];
    await t.click(up(t));
    await t.until("off during the save", () => off(t) && t.mod.saving);
    await t.until("off during the packing", () => off(t) && at(t, "/api/zip/mine") >= 0);
    await t.click(up(t));
    await t.until("the dialog", () => box(t));
    t.ok("saved first", at(t, "/api/save/mine") < at(t, "/api/zip/mine") && t.f.zips.mine.includes("[90,"));
    t.is("one zip, of what was saved", t.f.calls.filter(c => c.path === "/api/zip/mine").map(c => c.body), [{ base: t.mod.base }]);
    t.is("the heading", t.$("#eveil h2").textContent, "Ready to upload");
    t.is("the text", t.texts("#eveil .lead"), ["mine.zip has your whole mod in it. Nothing was sent yet: give the file to somebody who runs a server. They unpack it into the server's folder mods, and the players get your mod from there."]);
    t.is("the hint", t.$("#eveil .hint").textContent, "When you change your mod, make a new zip and send that one too.");
    t.is("the buttons", t.texts("#eveil .btn"), ["Close", "Show the file"]);
    t.ok("nothing opened by itself", !t.f.shown);
    await t.click(button(t, "Show the file"));
    await t.until("Explorer", () => t.f.shown === "mine");
    await t.click(button(t, "Close"));
    t.ok("closed, and ready again", !box(t) && !off(t));
  },
  async uploadleft(t) { // files that aren't in it, a mod with an error, a refusal, a server's mod
    await t.open("Mine");
    await change(t, "90");
    t.f.left = ["maps/Pond/sketch.txt", "maps/Pond/ideas.txt"];
    await t.click(up(t));
    await t.until("the dialog", () => box(t));
    t.is("what is left out", t.texts("#eveil .lead")[1], "Left out, because a server doesn't send such files: maps/Pond/sketch.txt, maps/Pond/ideas.txt.");
    await t.click(button(t, "Close"));
    delete t.f.zips.mine;
    t.f.calls.length = 0;
    await t.shaper("Ant", "Stats");
    await t.type(HP, "50");
    await t.checked();
    await t.click(t.word(".nav button", "Changes"));
    await t.click(up(t));
    t.is("an error: told, its field, no zip", [said(t), document.activeElement.dataset.k, at(t, "/api/zip/mine"), !!box(t)], ["One thing has to be fixed before you can upload this.", HP, -1, false]);
    await t.type(HP, "500");
    await t.checked();
    t.f.fail = [[/api\/zip\/mine/, 422, "limit"]];
    await t.click(up(t));
    await t.until("the refusal", () => box(t));
    t.is("a refusal", [t.$("#eveil h2").textContent, t.texts("#eveil .lead")], ["This mod can't be uploaded", ["The disk said no."]]);
    await t.click(button(t, "Close"));
    t.f.fail = [];
    t.f.slow = [[/api\/zip\/mine/, 80]];
    await t.click(up(t));
    await t.until("the packing", () => at(t, "/api/zip/mine") >= 0);
    await t.click(t.word(".bar .btn", "Your mods"));
    await t.until("told on the start screen", () => said(t)?.startsWith("mine.zip is ready.") && !box(t));
    await t.click(t.word("#toast button", "Show the file"));
    await t.until("Explorer", () => t.f.shown === "mine");
    const server = Object.values(t.f.mods).find(m => !m.own && !m.problem);
    await t.open(JSON.parse(server.text).title);
    t.is("a server's mod has none", t.texts(".bar .btn").slice(1), ["Make my own copy"]);
  },
};
