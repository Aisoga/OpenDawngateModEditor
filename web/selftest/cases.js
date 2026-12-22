// The self-tests' cases. t: run.js (click, type, until, is, ok, ...), t.f: the made-up backend, t.mod: the open document.
import { onTest, saveMod, openFinding, app, changeList } from "../shell.js";
import { edit } from "../store.js";
import { members, beside, PATHS } from "./members.js";

const Q = "n:ability_ant_q_bite.", NOTSAVED = "Not saved";
const saved = t => t.$(".saved").textContent;
const tip = (t, n = 0) => t.$$(".tip p")[n].textContent;

export const cases = {
  async edit(t) { // a number, the text that follows, undo across screens, save
    await t.open("Mine");
    await t.shaper("Ant", "Q");
    await t.until("the text", () => tip(t).includes("80/100/140/180/220"));
    t.is("the ranks", t.texts(".sec:first-child .box em"), ["Rank 1", "Rank 2", "Rank 3", "Rank 4", "Rank 5"]);
    t.is("the class line", t.$(".sh p").textContent, "The Small. Test Mage");
    const box = await t.type(Q + "damage/1", "125");
    t.is("not saved at once", saved(t), NOTSAVED);
    t.ok("the box is the same element", box === t.box(Q + "damage/1") && document.activeElement === box);
    t.ok("the old text stays until the new one is there", tip(t).includes("80/100/140"));
    await t.until("the new text", () => tip(t).includes("80/125/140"));
    t.ok("the number edited is lit", t.$(".tip b.hot")?.textContent.startsWith("80/125"));
    t.ok("changed ones are marked", t.$(".tip b.now")?.textContent.startsWith("80/125"));
    await t.click("[data-k='seg-true']");
    t.ok("the normal game's text", tip(t).includes("60/100/140"));
    await t.click("[data-k='seg-false']");
    await t.click(t.word(".nav button", "Items"));
    t.key("z", { ctrlKey: true });
    t.is("undone on another screen", saved(t), "Saved");
    t.key("y", { ctrlKey: true });
    t.is("and again", t.mod.doc.abilities.exceptions[0].values, [80, 125, 140, 180, 220]);
    t.key("s", { ctrlKey: true });
    await t.until("saved", () => saved(t) === "Saved");
    const file = JSON.parse(t.f.mods.mine.text);
    t.is("in the file", file.abilities.exceptions[0].values, [80, 125, 140, 180, 220]);
    t.is("what the page doesn't know is still there", file.strange, { kept: [1, 2] });
    t.key("z", { ctrlKey: true });
    t.is("undo goes past a save", t.mod.doc.abilities.exceptions[0].values[1], 100);
  },
  async back(t) { // changed and changed back: the same document; back to normal: the item goes, and an empty block
    await t.open("Mine");
    const before = JSON.stringify(t.mod.saved);
    await t.shaper("Ant", "Stats");
    t.is("the digits stay hidden", t.box("s:ant.basePhysicalDamageReduction/0").value, "21.23");
    await t.type("s:ant.basePhysicalDamageReduction/0", "30");
    await t.type("s:ant.basePhysicalDamageReduction/0", "21.23");
    t.is("typed back: the same bytes", JSON.stringify(t.mod.doc), before);
    t.is("and no undo step", t.mod.past.length, 0);
    await t.shaper("Bee", "Stats");
    await t.type("s:bee.basePower/0", "12");
    t.is("a group's edit is split", t.mod.doc.shapers.edits.map(e => [e.shapers, e.set]), [[["cat"], 9], [["ant"], 21.2345], [["bee"], 12]]);
    await t.type("s:bee.basePower/0", "9");
    t.is("and joined again", JSON.stringify(t.mod.doc), before);
    await t.shaper("Ant", "Q");
    await t.click(t.box(Q + "damage/0").closest(".vals").querySelector(".back"));
    t.is("back to normal", t.mod.doc.abilities.exceptions.map(e => e.table), ["shield"]);
    await t.type(Q + "damage/0", "80");
    t.is("typed again: at its old place", t.mod.doc.abilities.exceptions.map(e => e.script), ["ability_ant_q_bite", "ability_Ant_W_Shell"]);
    t.is("nothing to save", saved(t), "Saved");
    await t.shaper("Ant", "Stats");
    await t.type("s:ant.baseMovementSpeed/0", "400");
    t.is("typed as shown, kept as the game's", Math.round(t.mod.doc.shapers.edits.at(-1).set * 34), 400);
    await t.type("s:ant.baseMovementSpeed/0", "380");
    t.is("380 is the normal 11.18", JSON.stringify(t.mod.doc), before);
    await t.click(".btn.small.ghost");
    await t.open("Empty");
    await t.shaper("Ant", "Q");
    await t.type(Q + "damageCoefficient/0", "90");
    t.is("a single number", t.mod.doc.abilities, { numbers: [{ script: "ability_Ant_Q_Bite", name: "damageCoefficient", value: 0.9 }] });
    await t.click(t.box(Q + "damageCoefficient/0").closest(".vals").querySelector(".back"));
    t.is("an emptied block goes", t.mod.doc, { format: 1, id: "empty", title: "Empty" });
  },
  async steps(t) { // 260 steps back and forth; one visit of a box is one step; an arrow key is one
    await t.open("Empty");
    await t.shaper("Ant", "Q");
    for (const v of ["1", "12", "120"]) await t.type(Q + "damage/0", v);
    t.is("one visit, one step", t.mod.past.length, 1);
    t.box(Q + "damage/0").blur();
    await t.type(Q + "damage/0", "130");
    t.is("the next visit is another", t.mod.past.length, 2);
    t.key("ArrowUp");
    t.is("an arrow key", [t.box(Q + "damage/0").value, t.mod.past.length], ["135", 3]);
    for (let i = 0; i < 260; i++) t.key("ArrowUp");
    t.is("many steps", t.mod.past.length, 263);
    for (let i = 0; i < 263; i++) t.key("z", { ctrlKey: true });
    t.is("all undone", t.mod.doc, { format: 1, id: "empty", title: "Empty" });
    for (let i = 0; i < 263; i++) t.key("y", { ctrlKey: true });
    t.is("all redone", t.mod.doc.abilities.exceptions[0].values[0], 1435);
    await t.click(t.word(".mini", "+10%"));
    t.is("ten percent more at every rank", t.mod.doc.abilities.exceptions[0].values, [1579, 110, 154, 198, 242]);
    const n = t.box(Q + "damage/0");
    n.focus();
    await t.type(Q + "damage/0", "");
    await t.type(Q + "damage/0", "abc");
    t.is("a text that is no number changes nothing", t.mod.doc.abilities.exceptions[0].values[0], 1579);
    n.blur();
    t.is("and goes when the box is left", n.value, "1579");
    await t.type(Q + "cooldown/0", "9,5");
    t.is("a comma is a point", t.mod.doc.abilities.exceptions[1].values[0], 9.5);
  },
  async problems(t) { // at the field, in plain words, with a fix; marks; typing is never blocked
    await t.open("Empty");
    await t.shaper("Ant", "Q");
    await t.type(Q + "damageCoefficient/0", "9");
    await t.checked();
    t.ok("not while it is being typed", !t.$(".two .prob"));
    await t.type(Q + "damageCoefficient/0", "900");
    await t.checked();
    await t.until("after a pause", () => t.$(".two .prob"));
    t.is("in plain words", t.$(".two .prob span").textContent, "At most 240%: four times the normal 60%.");
    t.ok("the box is marked and still in use", t.$(".box.bad .in") === document.activeElement);
    t.ok("the left column, the tab", t.word(".nav button", "Shapers").querySelector("u.bad:not([hidden])") && t.$("[data-k='tab-Q'] u.bad:not([hidden])"));
    await t.click(".two .prob .btn");
    t.is("Fix", [t.mod.doc.abilities.numbers[0].value, t.box(Q + "damageCoefficient/0").value], [2.4, "240"]);
    await t.checked();
    t.ok("gone", !t.$(".two .prob") && t.$("[data-k='tab-Q'] u").hidden === false);
    await t.click("[data-k='more']");
    t.ok("small headings in a long list", t.texts(".sec h4").length > 1);
    t.is("a locked number says why", t.texts(".why2").length, 1);
    t.ok("and has no box", !t.box(Q + "hits/0"));
    t.is("a number the game keeps negative", t.box(Q + "drop/0").value, "12.5");
    await t.type(Q + "drop/0", "1");
    t.box(Q + "drop/0").blur();
    await t.checked();
    await t.until("its problem", () => t.$(".two .prob"));
    t.is("its range the right way round", t.$(".two .prob span").textContent, "At least 3.13%: a quarter of the normal 12.5%.");
    await t.type(Q + "drop/0", "80");
    t.box(Q + "drop/0").blur();
    await t.checked();
    await t.until("its problem", () => /At most/.test(t.$(".two .prob")?.textContent));
    t.is("and its other end", t.$(".two .prob span").textContent, "At most 50%: four times the normal 12.5%.");
    await t.click(".two .prob .btn");
    t.is("Fix", t.mod.doc.abilities.numbers.at(-1).value, -0.5);
    await t.click("[data-k='more']");
    await t.shaper("Ant", "Stats");
    await t.type("s:ant.baseHealth/0", "50");
    t.box("s:ant.baseHealth/0").blur();
    await t.checked();
    t.is("a stat", t.$(".prob span").textContent, "At least 110.");
    let went = null;
    onTest(id => { went = id; });
    await t.click(t.word(".nav button", "Items"));
    await t.click(t.word(".bar .btn", "Test"));
    t.ok("Test leads to the field", document.activeElement === t.box("s:ant.baseHealth/0") && !went);
    await t.click(".prob .btn");
    await t.checked();
    await t.click(t.word(".bar .btn", "Test"));
    t.is("and starts without saving", [went, saved(t)], ["empty", NOTSAVED]);
    t.ok("the dialog can save", await saveMod() && saved(t) === "Saved");
  },
  async twice(t) { // a number set twice, a finding of another screen, openFinding with the compiler's own finding
    t.f.disk("empty", d => { d.levelling = { abilityRanks: 9 }; d.abilities = { exceptions: [1, 2].map(n => ({ script: "ability_Ant_W_Shell", table: "shield", values: [n, 2, 3, 4, 5] })), numbers: [{ script: "no_such", name: "thing", value: 1 }] }; });
    await t.open("Empty");
    await t.checked();
    openFinding({ rule: "abilities.exception", severity: "error", path: "abilities.exceptions[1]", message: "it is settled by abilities.exceptions[0] too" });
    t.is("where it leads", [app.route.slot, document.activeElement.dataset.k], ["W", "n:ability_ant_w_shell.shield/0"]);
    t.is("its words", t.$(".two .prob span").textContent, "These numbers are set twice. Only one of the two can count.");
    await t.click(".two .prob .btn");
    t.is("one is left", t.mod.doc.abilities.exceptions.map(e => e.values[0]), [1]);
    t.ok("the other screens are marked", ["Levelling", "Changes"].every(n => t.word(".nav button", n).querySelector("u.bad:not([hidden])")));
    await t.click(t.word(".nav button", "Changes"));
    t.is("a number the game doesn't have", t.$(".page .prob span").textContent, "The mod sets a single number the game doesn't have.");
    await t.click(".page .prob .btn");
    t.ok("taken out", !t.mod.doc.abilities.numbers);
  },
  async slow(t) { // a check of 3 s: typing stays smooth, no older answer after a newer one, "superseded" is never seen
    await t.open("Empty");
    await t.shaper("Ant", "Q");
    await t.until("the first text", () => tip(t).includes("60/100"));
    t.f.delay = 3000;
    const seen = [], watch = new MutationObserver(() => { const v = +/Damage (\d+)/.exec(tip(t))?.[1]; if (v !== seen.at(-1)) seen.push(v); });
    watch.observe(t.$(".tip p"), { childList: true, subtree: true, characterData: true });
    let longest = 0;
    for (let i = 0; i < 40; i++) {
      const at = performance.now();
      await t.type(Q + "damage/0", String(200 + i));
      longest = Math.max(longest, performance.now() - at);
      await t.sleep(100);
    }
    t.ok(`a key takes ${longest.toFixed(1)} ms at the longest`, longest < 50);
    t.is("the box has what was typed", t.box(Q + "damage/0").value, "239");
    await t.until("the last text", () => tip(t).includes("Damage 239/"), 9000);
    await t.sleep(300);
    t.ok("only forward: " + seen.join(" "), seen.every((v, i) => !i || v > seen[i - 1]) && seen.at(-1) === 239);
    t.ok("one question at a time", t.f.checks <= 5);
    t.f.delay = 50;
    t.f.supersede = 3;
    await t.type(Q + "damage/0", "77");
    await t.until("the answer after three refusals", () => tip(t).includes("Damage 77/"));
    t.ok("not a word about them", !/newer/.test(document.body.innerText) && !t.$("#say").textContent);
  },
  async ranks(t) { // other rank counts, an alternate form, all shapers' health block
    await t.open("Ranks");
    await t.shaper("Ant", "Q");
    await t.until("the filled-in ranks", () => t.box(Q + "damage/5"));
    t.is("six boxes", t.$$(`[data-k^="${Q}damage/"]`).map(e => e.value), ["60", "92", "124", "156", "188", "220"]);
    t.ok("in the lighter style, with the sentence", t.$$(".box.auto").length === 12 && /6 ranks instead of 5/.test(t.$(".fill").textContent));
    await t.type(Q + "damage/1", "95");
    t.is("typed over: the whole table is the mod's", t.mod.doc.abilities.exceptions[0].values, [60, 95, 124, 156, 188, 220]);
    await t.checked();
    t.ok("one is changed, none is filled in", t.$$(".sec:nth-of-type(1) .box.ch").length === 1 && t.box(Q + "damage/0").closest(".box").className === "box");
    await t.click(t.box(Q + "damage/1").closest(".vals").querySelector(".back"));
    t.is("back to the filled-in ones", t.mod.doc.abilities, { resample: "linear" });
    await t.click("[data-k='tab-R']");
    t.is("the ultimate has four", t.$$("[data-k^='n:ability_ant_r_swarm.tick/']").map(e => e.value).length, 4);
    await t.click("[data-k='tab-W']");
    t.is("both forms", t.texts(".form b"), ["Shell", "Hard Shell"]);
    t.is("and both texts", t.$$(".tip").length, 2);
    await t.shaper("Ant", "Stats");
    t.is("health from the block", [t.box("s:ant.baseHealth/0").value, t.box("s:ant.baseHealth/0").disabled], ["540", true]);
    t.ok("why it is locked", /Change it under All shapers, or take the rule there away first/.test(t.$(".why2").textContent));
    await t.click(".why2 .link");
    t.is("the block's sentence", t.$$(".say .in").map(e => e.value), ["120", "20", "100"]);
    await t.click(t.word(".say .btn", "Same at every level"));
    await t.click(".dialog .btn.primary");
    t.is("the plain sentence instead", t.mod.doc.shapers, { edits: [{ member: "baseHealth", scale: 1.2 }, { member: "healthPerLevel", scale: 1.2 }] });
    t.key("z", { ctrlKey: true });
    t.is("undone", t.mod.doc.shapers, { health: { level1: 1.2 } });
  },
  async all(t) { // one for all shapers, one shaper of its own, and back
    await t.open("Empty");
    await t.click(".allrow");
    await t.type("a:health/1", "110");
    await t.type("a:baseMovementSpeed/1", "95");
    t.is("three edits", t.mod.doc.shapers.edits, [{ member: "baseHealth", scale: 1.1 }, { member: "healthPerLevel", scale: 1.1 }, { member: "baseMovementSpeed", scale: 0.95 }]);
    const all = JSON.stringify(t.mod.doc);
    await t.shaper("Ant", "Stats");
    t.is("a shaper follows", [t.box("s:ant.baseHealth/0").value, t.$$(".box.auto").length > 0], ["495", true]);
    await t.type("s:ant.baseHealth/0", "600");
    t.is("its own value, the others' list", t.mod.doc.shapers.edits.map(e => [e.shapers, e.member]), [[["bee", "cat", "dog", "elk"], "baseHealth"], [undefined, "healthPerLevel"], [undefined, "baseMovementSpeed"], [["ant"], "baseHealth"]]);
    await t.click(".btn.small.ghost", 1);
    await t.click(".allrow");
    t.is("the player sees one sentence", t.$$(".say .in").map(e => e.value), ["110", "95"]);
    await t.type("a:health/1", "120");
    await t.type("a:health/1", "110");
    await t.shaper("Ant", "Stats");
    await t.click(t.box("s:ant.baseHealth/0").closest(".vals").querySelector(".back"));
    t.is("all of them again", t.mod.doc.shapers.edits.every(e => !e.shapers) && equalJSON(t.mod.doc, all), true);
    await t.click(".btn.small.ghost", 1);
    await t.click(".allrow");
    await t.type("a:health/1", "900");
    t.box("a:health/1").blur();
    await t.checked();
    t.is("one problem for the two edits", t.texts(".prob span"), ["At most 407%: more than that is outside what every shaper can have."]);
    await t.click(".prob .btn");
    t.is("fixed", t.box("a:health/1").value, "407");
    for (const b of t.$$(".say .back")) await t.click(b);
    t.is("and back to nothing", t.mod.doc, { format: 1, id: "empty", title: "Empty" });
  },
  async start(t) { // the cards, a new mod, deleting and its undo, a mod that can't be read, work of a mod that is gone
    t.f.drafts.gone = { base: "", saved: new Date().toISOString(), doc: { format: 1, id: "gone", title: "Gone" } };
    await t.until("the cards", () => t.word(".mods .mod", "Mine") && t.word(".mods .mod small", "5 changes"));
    t.ok("a mod that can't be read says why", t.word(".mod", "mistake at line 1") && !t.word("button.mod", "broken"));
    t.ok("a server's", t.word(".mod.own", "From the server Test Server"));
    await t.click(".mod.new");
    t.ok("the name has the keyboard", document.activeElement.id === "newname");
    t.key("Escape");
    t.ok("Escape closes", !t.$(".dialog"));
    await t.click(".mod.new");
    document.activeElement.value = "Fresh";
    t.key("Enter");
    await t.until("Enter makes it", () => t.$(".mtitle")?.value === "Fresh");
    await t.click(".bar .btn");
    const { look } = await import("../app.js");
    await look();
    await t.click(t.word(".wrap", "Mine").querySelector(".del"));
    t.key("Escape");
    t.ok("deleting asks", t.f.mods.mine);
    await t.click(t.word(".wrap", "Mine").querySelector(".del"));
    await t.click(".dialog .btn.primary");
    await t.until("deleted", () => !t.word(".wrap", "Mine"));
    await t.click("#toast button");
    await t.until("brought back", () => t.word(".wrap", "Mine"));
    await t.click(t.word(".btn", "Make the mod anew"));
    await t.until("the mod from its last changes", () => t.$(".mtitle")?.value === "Gone");
  },
  async look(t) { // a server's mod: only to look at, and a copy of it
    await t.open("Theirs");
    t.is("the bar", [saved(t), t.texts(".bar .btn").at(-1)], ["From a server: only to look at", "Make my own copy"]);
    await t.shaper("Ant", "Q");
    await t.until("the ranks", () => t.box(Q + "damage/5"));
    t.ok("no box takes anything", t.$$(".page .in").length > 0 && t.$$(".page .in").every(e => e.disabled) && !t.$(".mini"));
    t.key("z", { ctrlKey: true });
    await t.click(t.word(".bar .btn", "Make my own copy"));
    await t.until("the copy", () => t.$(".mtitle").value === "Theirs 2" && !t.$(".mtitle").disabled);
    t.ok("nothing was written to the server's", !t.f.calls.some(c => /\/(save|draft)\/theirs$/.test(c.path)));
  },
  async leave(t) { // leaving with unsaved work: keep editing, save, don't save
    await t.open("Mine");
    await t.shaper("Ant", "Q");
    await t.type(Q + "damage/0", "90");
    await t.click(".bar .btn");
    t.is("the question", t.texts(".dialog .btn"), ["Don't save", "Keep editing", "Save"]);
    t.key("Escape");
    t.ok("Escape keeps editing", t.box(Q + "damage/0").value === "90" && !t.$(".dialog"));
    await t.sleep(50);
    await t.click(".bar .btn");
    await t.click(t.word(".dialog .btn", "Don't save"));
    await t.until("the start screen", () => t.$(".start"));
    t.is("the file and the draft", [JSON.parse(t.f.mods.mine.text).abilities.exceptions[0].values[0], t.f.drafts.mine], [80, undefined]);
    await t.open("Mine");
    t.ok("nothing to go on with", !t.$(".dialog"));
    await t.shaper("Ant", "Q");
    await t.type(Q + "damage/0", "95");
    let left = false;
    window.modWindow.leave = () => { left = true; };
    t.ok("the window asks too", window.modWindow.hooks.unsaved());
    window.modWindow.hooks.ask();
    await t.click(".dialog .btn.primary");
    await t.until("saved, then closed", () => left);
    t.is("in the file", JSON.parse(t.f.mods.mine.text).abilities.exceptions[0].values[0], 95);
  },
  async drafts(t) { // kept at most every 2 s, offered at the next open, in the page's own storage when nothing answers
    await t.open("Mine");
    await t.shaper("Ant", "Q");
    for (let i = 0; i < 50; i++) { await t.type(Q + "damage/0", String(100 + i)); await t.sleep(100); }
    const at = t.f.calls.filter(c => c.path === "/api/draft/mine").map(c => c.at), gaps = at.slice(1).map((v, i) => v - at[i]);
    t.ok("at most every 2 s: " + gaps.map(Math.round).join(" "), at.length >= 3 && gaps.every(g => g > 1950 && g < 2500));
    await t.until("the last one", () => t.f.drafts.mine?.doc.abilities.exceptions[0].values[0] === 149, 2500);
    t.f.silent = true;
    await t.type(Q + "damage/0", "160");
    await t.until("the page says that nothing answers", () => /doesn't answer/.test(t.$("#say").textContent));
    await t.until("kept in the page", () => /160/.test(localStorage.getItem("dg-mod-draft:mine")), 3000);
    t.is("typing goes on", t.box(Q + "damage/0").value, "160");
    t.key("s", { ctrlKey: true });
    await t.until("a save says so", () => /(nothing was|may not be) saved/.test(t.$("#toast").textContent));
    const { open, closeMod } = await import("../store.js");
    t.f.silent = false;
    await t.until("it answers again", () => !t.$("#say").textContent, 3000);
    await t.until("the text caught up", () => tip(t).includes("Damage 160/"));
    localStorage.setItem("dg-mod-draft:mine", JSON.stringify({ base: t.mod.base, saved: new Date(Date.now() + 5000).toISOString(), doc: { ...t.mod.doc, title: "Newest" } }));
    closeMod();
    const d = await open("mine");
    t.is("the newer of the two", d.doc.title, "Newest");
    const { go, openMod } = await import("../shell.js");
    go({ page: "start" });
    await openMod("mine");
    t.ok("offered", /Go on where you were/i.test(t.$(".dialog h2").textContent));
    await t.click(".dialog .btn.primary");
    t.is("taken, and undo leads to the file", [t.$(".mtitle").value, saved(t), t.mod.past.length], ["Newest", NOTSAVED, 1]);
    await t.until("the backend has it", () => t.f.drafts.mine?.doc.title === "Newest", 3000);
    t.f.disk("mine", x => { x.description = "Other words."; });
    await openMod("mine");
    t.ok("a file changed since is told", /changed since then/.test(t.$(".dialog").textContent));
    await t.click(t.word(".dialog .btn", "Throw them away"));
    await t.until("dropped", () => !t.f.drafts.mine && !localStorage.getItem("dg-mod-draft:mine"));
    t.is("the file's words", t.mod.doc.description, "Other words.");
  },
  async disk(t) { // another program changes the file
    const { lookAtDisk } = await import("../shell.js");
    await t.open("Mine");
    t.f.disk("mine", d => { d.title = "Outside"; });
    await lookAtDisk();
    t.is("nothing of mine to lose: the new file", t.$(".mtitle").value, "Outside");
    await t.shaper("Ant", "Q");
    await t.type(Q + "damage/0", "99");
    t.f.disk("mine", d => { d.title = "Again"; });
    t.key("s", { ctrlKey: true });
    await t.until("asked at a save", () => t.$(".dialog"));
    await t.click(t.word(".dialog .btn", "Take the file's"));
    t.is("the file's", [t.$(".mtitle").value, t.box(Q + "damage/0").value, saved(t)], ["Again", "80", "Saved"]);
    t.key("z", { ctrlKey: true });
    t.is("undo brings mine back", t.box(Q + "damage/0").value, "99");
    t.f.disk("mine", d => { d.title = "Third"; });
    await lookAtDisk();
    await t.click(t.word(".dialog .btn", "Keep mine"));
    t.is("mine, and not written yet", [t.box(Q + "damage/0").value, saved(t), JSON.parse(t.f.mods.mine.text).title], ["99", NOTSAVED, "Third"]);
    t.ok("the next save writes it", await saveMod() && JSON.parse(t.f.mods.mine.text).title === "Outside");
    await t.type(Q + "damage/0", "98");
    delete t.f.mods.mine;
    await saveMod();
    t.ok("a folder that is gone", /folder is gone/i.test(t.$(".dialog h2").textContent));
  },
  async advanced(t) { // the JSON, only to read; the name; the interface a save raises
    await t.open("Empty");
    const n = t.$(".mtitle");
    n.focus(); n.value = "Better"; n.dispatchEvent(new Event("input"));
    n.value = ""; n.dispatchEvent(new Event("input"));
    n.blur();
    t.is("a name is never empty", [n.value, t.mod.doc.title, t.mod.past.length], ["Better", "Better", 1]);
    await t.shaper("Ant", "Q");
    await t.type(Q + "damageCoefficient/0", "70");
    await saveMod();
    t.is("the number the compiler needs", [t.mod.doc.interface, saved(t)], [4, "Saved"]);
    t.key("z", { ctrlKey: true });
    t.key("y", { ctrlKey: true });
    t.is("undo and redo: nothing to save", saved(t), "Saved");
    await t.click(t.box(Q + "damageCoefficient/0").closest(".vals").querySelector(".back"));
    await saveMod();
    t.is("and it goes with the number that needed it", JSON.parse(t.f.mods.empty.text), { format: 1, id: "empty", title: "Better" });
    await t.click(t.word(".nav button", "Advanced"));
    t.is("the text", JSON.parse(t.$(".json").textContent), t.mod.doc);
  },
  async taken(t) { // "Take it out" clicked twice while the next check runs: only what it was made for goes
    const good = { script: "ability_Ant_Q_Bite", name: "damageCoefficient", value: 0.9 }, twin = { script: "ability_Ant_W_Shell", table: "shield", values: [1, 2, 3, 4, 5] };
    t.f.disk("empty", d => { d.abilities = { numbers: [{ script: "no_such", name: "thing", value: 1 }, good] }; });
    await t.open("Empty");
    await t.checked();
    t.f.delay = 3000;
    await t.click(t.word(".nav button", "Changes"));
    const fix = t.$(".page .prob .btn");
    fix.click(); fix.click();
    t.is("the good one stays", t.mod.doc.abilities, { numbers: [good] });
    t.f.delay = 0;
    await t.until("checked", () => !t.$(".page .prob"), 9000);
    t.f.disk("ranks", d => { d.abilities = { exceptions: [twin, twin] }; delete d.levelling; });
    await t.click(".bar .btn");
    await t.click(t.$(".dialog") ? t.word(".dialog .btn", "Don't save") : "h1");
    await t.open("Ranks");
    await t.checked();
    t.f.delay = 3000;
    await t.shaper("Ant", "W");
    const one = t.$(".two .prob .btn");
    one.click(); one.click();
    t.is("of two alike one stays", t.mod.doc.abilities, { exceptions: [twin] });
  },
  async folder(t) { // a folder that can't be a mod's: its name never reaches another mod
    t.f.mods["mine#2"] = { own: true, text: "{}", problem: 'The folder "mine#2" can\'t be a mod\'s.' };
    await (await import("../app.js")).look();
    const card = await t.until("its card", () => t.word(".wrap", "mine#2")), bin = card.querySelector(".del");
    t.ok("its line", /can't be a mod's/.test(card.textContent));
    t.ok("no bin", !bin);
    if (bin) { await t.click(bin); await t.click(".dialog .btn.primary"); await t.sleep(100); }
    t.ok("mine is untouched", !!t.f.mods.mine);
    const { at } = await import("../api.js");
    t.is("an address", at?.("mod", "a#b/c"), "/api/mod/a%23b%2Fc");
  },
  async refused(t) { // the file was changed outside: never written over without the player's word on that very version
    await t.open("Mine");
    await t.shaper("Ant", "Q");
    await t.type(Q + "damage/0", "91");
    const title = () => JSON.parse(t.f.mods.mine.text).title;
    t.f.disk("mine", d => { d.title = "Outside"; });
    t.f.fail = [[/\/api\/mod\/mine/, 500, "failed"]];
    t.is("not saved", await saveMod(), false);
    t.is("a file that can't be read isn't written over", title(), "Outside");
    t.ok("and the player is told", /couldn't be saved.*The disk said no/is.test(t.$(".dialog")?.textContent));
    await t.click(".dialog .btn");
    t.f.fail = [];
    await saveMod();
    await t.until("the question", () => t.word(".dialog .btn", "Keep mine"));
    t.f.disk("mine", d => { d.title = "Third"; });
    await t.click(t.word(".dialog .btn", "Keep mine"));
    await t.until("asked again about a third version", () => t.word(".dialog .btn", "Keep mine"));
    t.is("which is still there", title(), "Third");
    await t.click(t.word(".dialog .btn", "Keep mine"));
    await t.until("then mine", () => saved(t) === "Saved");
    t.is("in the file", [title(), JSON.parse(t.f.mods.mine.text).abilities.exceptions[0].values[0]], ["Mine", 91]);
    await t.type(Q + "damage/0", "92");
    t.f.mods.mine.text = JSON.stringify(JSON.parse(t.f.mods.mine.text), null, 4);
    t.ok("the same words in another layout: no question", await saveMod() && !t.$(".dialog"));
  },
  async group(t) { // out of a group, into everybody's, back into the group
    t.f.disk("empty", d => { d.shapers = { edits: [{ shapers: ["cat", "dog", "elk"], member: "basePower", scale: 1.5 }, { shapers: ["ant", "bee"], member: "basePower", set: 9 }] }; });
    await t.open("Empty");
    await t.shaper("Bee", "Stats");
    await t.click(t.box("s:bee.basePower/0").closest(".vals").querySelector(".back"));
    t.is("as everybody", t.box("s:bee.basePower/0").value, "7.5");
    await t.type("s:bee.basePower/0", "9");
    t.is("the saved document again", t.mod.doc, t.mod.saved);
    await t.checked();
    t.is("named once", t.check.list.map(p => p.rule), []);
  },
  async filled(t) { // the last item taken out of a mod with other rank counts: the ranks stay filled in
    t.f.disk("ranks", d => { d.abilities = { exceptions: [{ script: "no_such", table: "thing", values: [1] }] }; });
    await t.open("Ranks");
    await t.checked();
    await t.click(t.word(".nav button", "Changes"));
    await t.click(".page .prob .btn");
    t.is("the block stays", t.mod.doc.abilities, { resample: "linear" });
    await t.checked();
    await t.shaper("Ant", "Q");
    t.is("a sixth box", (await t.until("the boxes", () => t.box(Q + "damage/5"))).value, "220");
  },
  async spelling(t) { // a script's name counts without its case, a table's with it, and the last of two items
    const it = (script, table, n) => ({ script, table, values: [n, n, n, n, n] });
    t.f.disk("empty", d => { d.abilities = { exceptions: [it("ability_Ant_W_Shell", "shield", 1), it("ABILITY_ANT_W_SHELL", "shield", 2), it("ability_Ant_Q_Bite", "Damage", 7)] }; });
    await t.open("Empty");
    await t.shaper("Ant", "W");
    await t.until("the text", () => tip(t).includes("2/2/2/2/2"));
    t.is("the box has the one that counts", t.box("n:ability_ant_w_shell.shield/0").value, "2");
    await t.type("n:ability_ant_w_shell.shield/0", "3");
    await t.checked();
    await t.until("and changes it", () => tip(t).includes("3/2/2/2/2"));
    await t.click(t.box("n:ability_ant_w_shell.shield/0").closest(".vals").querySelector(".back"));
    await t.checked();
    await t.until("back to normal is the normal game's", () => tip(t).includes("50/80/110/140/170"));
    await t.click("[data-k='tab-Q']");
    t.is("a table that isn't there changes nothing", t.box(Q + "damage/0").value, "60");
  },
  async saving(t) { // undone while a save is under way: not "Saved", and leaving asks
    await t.open("Mine");
    await t.shaper("Ant", "Q");
    await t.type(Q + "damage/0", "90");
    t.f.slow = [[/\/save\//, 1000]];
    t.key("s", { ctrlKey: true });
    await t.sleep(100);
    t.key("z", { ctrlKey: true });
    t.is("the page has the old number, the file will have the new one", [t.box(Q + "damage/0").value, saved(t)], ["80", NOTSAVED]);
    await t.click(".bar .btn");
    t.ok("leaving asks", !!t.$(".dialog"));
    if (t.$(".dialog")) await t.click(".dialog .btn.primary");
    await t.until("the start screen", () => t.$(".start"));
    t.is("the file has what the page showed", JSON.parse(t.f.mods.mine.text).abilities.exceptions[0].values[0], 80);
  },
  async late(t) { // a mod that takes long to be made doesn't push away the one opened meanwhile
    t.f.drafts.gone = { base: "", saved: new Date().toISOString(), doc: { format: 1, id: "gone", title: "Gone" } };
    await (await import("../app.js")).look();
    t.f.slow = [[/restore|copy/, 1000]];
    for (const [what, button] of [["from a draft", "Make the mod anew"], ["a copy", "Make my own copy"]]) {
      const b = await t.click(await t.until(button, () => t.word(".mods .btn", button)));
      b.click();
      await t.open("Mine");
      await t.shaper("Ant", "Q");
      await t.type(Q + "damage/0", "93");
      await t.sleep(1300);
      t.is(what + ": the open mod stays", [t.$(".mtitle").value, t.box(Q + "damage/0")?.value], ["Mine", "93"]);
      t.key("z", { ctrlKey: true });
      if (saved(t) !== "Saved") t.key("z", { ctrlKey: true });
      await t.click(".bar .btn");
      if (t.$(".dialog")) await t.click(t.word(".dialog .btn", "Don't save"));
      await t.until("the start screen", () => t.$(".start"));
    }
    t.is("a double click makes one", t.f.calls.filter(c => /restore|copy/.test(c.path)).length, 2);
    const { open } = await import("../store.js");
    await t.open("Mine");
    await t.shaper("Ant", "Q");
    await t.type(Q + "damage/0", "94");
    await open("empty");
    t.ok("whatever opens another one, the work is kept", /94/.test(localStorage.getItem("dg-mod-draft:mine") || JSON.stringify(t.f.drafts.mine)));
  },
  async level(t) { // the health block's level is a whole number, and a number is never too long for the file
    await t.open("Ranks");
    await t.click(".allrow");
    await t.type("a:health/3", "10.5");
    t.ok("a whole level: " + t.mod.doc.shapers.health.sameAt, Number.isInteger(t.mod.doc.shapers.health.sameAt));
    t.box("a:health/3").blur();
    t.is("and the box says it", t.box("a:health/3").value, String(t.mod.doc.shapers.health.sameAt));
    await t.type("a:health/3", "9".repeat(30));
    t.ok("no number the compiler can't read", t.mod.doc.shapers.health.sameAt < 1000);
    await t.type("a:health/1", "9".repeat(400));
    t.ok("nor an endless one", Number.isFinite(t.mod.doc.shapers.health.level1));
    const { stored, write } = await import("../format.js"), far = { factor: 34 };
    t.is("half a unit is rounded as the game has the number", write(far, stored(far, 940.5, [])), "940");
  },
  async hang(t) { // calls that never get an answer: a save isn't held up, the page says so, and nothing older comes back
    const api = await import("../api.js"), kept = () => JSON.parse(localStorage.getItem("dg-mod-draft:mine") || "{}").doc?.abilities.exceptions[0].values[0], first = d => d?.abilities.exceptions[0].values[0];
    if (api.limits) Object.assign(api.limits, { quick: 4000, long: 6000 });
    await t.open("Mine");
    await t.shaper("Ant", "Q");
    t.f.hang = /\/draft\//;
    await t.type(Q + "damage/0", "101");
    await t.until("the draft is on its way", () => t.f.calls.some(c => c.path === "/api/draft/mine"), 3000);
    await t.type(Q + "damage/0", "102");
    const at = performance.now();
    t.ok("a save isn't held up", await Promise.race([saveMod(), t.sleep(3500)]) === true);
    t.ok(`it took ${Math.round(performance.now() - at)} ms`, performance.now() - at < 3000);
    t.f.release();
    await t.sleep(300);
    t.is("the late draft is gone again", first(t.f.drafts.mine), undefined);
    t.f.hang = /./;
    await t.type(Q + "damage/0", "103");
    await t.sleep(2200);
    await t.type(Q + "damage/0", "104");
    await t.until("kept in the page before anybody knows", () => kept() === 104, 2600);
    await t.until("the page says that nothing answers", () => /doesn't answer/.test(t.$("#say").textContent), 9000);
    await t.type(Q + "damage/0", "105");
    await t.until("the last one too", () => kept() === 105, 3000);
    t.is("a save gives up", await Promise.race([saveMod(), t.sleep(7000)]), false);
    t.is("and typing goes on", t.box(Q + "damage/0").value, "105");
    t.f.release();
    await t.until("it answers again", () => !t.$("#say").textContent, 4000);
    await t.until("the newest draft, or it is in the file", () => first(t.f.drafts.mine) === 105 || first(JSON.parse(t.f.mods.mine.text)) === 105, 5000);
    await t.sleep(2500);
    t.ok("and nothing older after it", [105, undefined].includes(first(t.f.drafts.mine)));
    t.is("the next save", [await saveMod(), first(JSON.parse(t.f.mods.mine.text)), !!t.$(".dialog")], [true, 105, false]);
    // the page is killed while an old draft hangs, which arrives after it
    const { open, closeMod } = await import("../store.js");
    localStorage.setItem("dg-mod-draft:mine", JSON.stringify({ base: t.mod.base, saved: "2026-01-01T00:00:00Z", doc: { ...t.mod.doc, title: "Newer" }, late: [JSON.stringify({ ...t.mod.doc, title: "Older" })] }));
    t.f.drafts.mine = { base: t.mod.base, saved: new Date().toISOString(), doc: { ...t.mod.doc, title: "Older" } };
    closeMod();
    t.is("an older draft that came last isn't the one offered", (await open("mine"))?.doc.title, "Newer");
  },
  // ---- items, levelling, experience and vim, match rules, where it's played, changes ------------------------------
  async members(t) { // every member the format has is shown by a screen, counted, found again and undone
    await t.open("Empty");
    const first = JSON.stringify(t.mod.doc), miss = [];
    for (const [path, page, block] of members) {
      edit("", d => { Object.assign(d, structuredClone(block)); });
      const c = changeList().filter(c => c.to.page === page);
      if (!c.length) { miss.push(path + ": not in Changes"); t.key("z", { ctrlKey: true }); continue; }
      openFinding({ to: c[0].to, keys: [c[0].key] });
      await t.sleep(0);
      const e = document.activeElement;
      if (!e.dataset.k?.startsWith(c[0].key + "/") || !(e.closest("label") || e).getClientRects().length || app.route.page !== page) miss.push(`${path}: Show leads to ${e.dataset.k || e.tagName}`);
      edit("", (d, saved) => { for (let i = 0; i < 3; i++) c.forEach(x => x.undo(d, saved)); });
      if (changeList().some(x => x.key === c[0].key)) miss.push(path + ": its way back leaves it");
      while (t.mod.past.length) t.key("z", { ctrlKey: true });
    }
    t.is("members no screen shows", miss, []);
    t.is("the list for TestMembers is this one", PATHS.trim().split(/\s+/), [...members.map(m => m[0]), ...Object.keys(beside)]);
    t.is("nothing is left of it", JSON.stringify(t.mod.doc), first);
  },
  async items(t) { // price, stats, what is built from what, the price problem and its way out
    await t.open("Empty");
    await t.click(t.word(".nav button", "Items"));
    t.is("the tiers", t.texts(".two h3"), ["Basic", "Advanced", "Legendary"]);
    await t.click('[data-k="item-Basic_Rock"]');
    t.is("the item's stats, no other", t.texts(".side .vals .lab"), ["Price", "Armor"]);
    t.is("used for, with prices", t.texts(".side .links button"), ["Wall, 1100"]);
    await t.type("v:items.Basic_Rock.price/0", "1300.4");
    t.is("a whole price", t.mod.doc.items, [{ item: "Basic_Rock", price: 1300 }]);
    await t.until("the problem", () => t.$(".side .prob"));
    t.is("in words", t.$(".side .prob span").textContent, "Wall is built from it and costs only 1100.");
    await t.until("the mark in the grid", () => t.$('[data-k="item-Basic_Rock"]').className.includes("bad"));
    await t.click('.side .links button');
    t.is("the other side of it", t.texts(".side .links button"), ["Rock, 1300", "Fort, 2600"]);
    await t.click('[data-k="item-Basic_Rock"]');
    await t.click(".side .prob .btn");
    t.is("set to that", t.mod.doc.items, [{ item: "Basic_Rock", price: 1100 }]);
    await t.until("solved", () => !t.$(".side .prob"));
    await t.click('[data-k="item-Advanced_Tree"]');
    await t.type("v:items.Advanced_Tree.Drain/0", "7.5");
    t.is("a share as a share", t.mod.doc.items[1], { item: "Advanced_Tree", stats: { Drain: 0.075 } });
    await t.type("v:items.Advanced_Tree.Drain/0", "5");
    t.is("typed back: the entry goes", t.mod.doc.items.length, 1);
    await t.click('[data-k="item-Basic_Rock"]');
    await t.click(".side .vals .back");
    t.ok("nothing is left", !("items" in t.mod.doc) && saved(t) === "Saved");
  },
  async levels(t) { // the sentences, the compiler's strip, points by hand and their loss, a refused spread
    await t.open("Empty");
    await t.click(t.word(".nav button", "Levelling"));
    await t.until("the strip", () => t.$(".strip20 .up"));
    const row = c => t.$$(".strip20 ." + c).map(e => e.textContent || "."), K = "v:levelling.";
    t.is("the ranks open", row("rk").join(""), "1.2.3.4.5...........");
    t.is("the ultimate", row("ul").join(""), ".....1....2....3....");
    t.is("the verdict", t.$(".prob.ok span").textContent, "Players get 18 points for 18 ranks: every rank can be reached.");
    await t.click(`[data-k="${K}gate/early/more"]`);
    t.is("one level early", t.mod.doc.levelling.gate, { k: 2 });
    await t.checked();
    t.is("the compiler's strip", row("rk").join(""), "12.3.4.5............");
    await t.click(`[data-k="${K}ultimateLevels/auto"]`);
    await t.click(`[data-k="${K}ultimateRanks/more"]`);
    await t.click(`[data-k="${K}ultimateRanks/more"]`);
    t.is("by itself, evenly", t.mod.doc.levelling.ultimateLevels, [4, 8, 12, 16, 20]);
    t.is("the new ranks are filled in", t.mod.doc.abilities, { resample: "linear" });
    await t.checked();
    t.is("its ranks", row("ul").join(""), "...1...2...3...4...5");
    t.ok("no problem", !t.$(".prob:not(.ok)"));
    t.ok("the ultimate from the start can be ticked", t.box(K + "startRanks.r/r/on").getClientRects().length > 0);
    await t.click(`[data-k="${K}ultimateLevels/step/less"]`);
    t.is("closer together", t.mod.doc.levelling.ultimateLevels, [4, 7, 10, 13, 16]);
    t.box(K + "startRanks/q/on").click();
    t.is("Q from the start", t.mod.doc.levelling.startRanks, { q: 1 });
    // points by hand
    await t.checked();
    await t.click(`[data-k="${K}points/1"]`);
    await t.until("refused", () => t.$(".prob:not(.ok)"));
    t.ok("the strip still shows the mod's", t.$(`[data-k="${K}points/1"]`).textContent !== "\u2013" && row("ul").join("").includes("5"));
    await t.click(t.word(".prob .btn", "Spread them for me"));
    await t.until("right again", () => t.$(".prob.ok"));
    await t.click(`[data-k="${K}points/19"]`);
    await t.click(`[data-k="${K}points/19"]`);
    await t.click(`[data-k="${K}points/19"]`);
    const mine = JSON.stringify(t.mod.doc.levelling.points);
    await t.click(`[data-k="${K}abilityRanks/more"]`);
    t.ok("points by hand are lost: it is said", t.$("#toast").textContent.startsWith("The points were spread anew."));
    await t.click("#toast button");
    t.is("and brought back", [JSON.stringify(t.mod.doc.levelling.points), t.mod.doc.levelling.abilityRanks], [mine, undefined]);
    for (let i = 0; i < 9 && changeList().length; i++) edit("", (d, s) => changeList()[0].undo(d, s));
    t.ok("everything taken back: nothing is left", !("levelling" in t.mod.doc) && !("abilities" in t.mod.doc));
    // a list the sentence can't say
    edit("", d => { d.levelling = { ultimateRanks: 3, ultimateLevels: [5, 9, 15] }; });
    t.ok("it is shown as it is", t.word(".say", "It ranks up at levels 5, 9, 15.")?.getClientRects().length > 0);
    edit("", d => { d.levelling = { ultimateRanks: 4, ultimateLevels: [5, 10, 15] }; });
    await t.until("its problem", () => t.word(".prob", "evenly spread"));
    await t.click(t.word(".prob .btn", "Spread them evenly"));
    t.is("spread", t.mod.doc.levelling.ultimateLevels, [5, 10, 15, 20]);
  },
  async eco(t) { // sentences, switches, what needs what, the permanent stats
    await t.open("Empty");
    await t.click(t.word(".nav button", "Experience and vim"));
    await t.type("v:economy.xp.minions/0", "150");
    t.is("a share", t.mod.doc.economy, { xp: { minions: 1.5 } });
    t.ok("the normal one beside it", t.word(".say small", "normal: 100"));
    await t.type("v:economy.xp.minions/0", "100");
    t.ok("back: the block goes", !("economy" in t.mod.doc));
    const on = b => t.box(`v:economy.${b}/on`), tick = async b => { on(b).click(); await t.sleep(0); };
    t.ok("vim by power level waits for power levels", on("takedownVim").disabled && t.word(".switch", "This needs power levels."));
    await t.click(t.word(".switch .btn", "Switch power levels on"));
    await tick("takedownVim");
    t.is("both on", Object.keys(t.mod.doc.economy), ["powerLevel", "takedownVim"]);
    await tick("powerLevel");
    await t.until("told where it is", () => t.word(".prob", "This needs power levels, and they are off."));
    await t.click(t.word(".prob .btn", "Switch power levels on"));
    await t.until("solved", () => !t.$(".prob"));
    await tick("deathTimer");
    await t.type("v:economy.deathTimer.shorterBy/0", "500");
    await t.until("its limit", () => t.word(".prob", "At most 120 seconds."));
    await t.click(t.word(".prob .btn", "Set to 120"));
    t.is("inside", t.mod.doc.economy.deathTimer.shorterBy, 120);
    await tick("permanentStats");
    await t.click('[data-k="v:economy.permanentStats.stats.Rock/own"]');
    t.is("starts from the Basic item's", t.mod.doc.economy.permanentStats.stats, { Rock: { Armor: 20 } });
    const add = t.box("v:economy.permanentStats.stats.Rock/add");
    add.value = "Drain"; add.dispatchEvent(new Event("change"));
    await t.type("v:economy.permanentStats.stats.Rock.Drain/0", "3");
    t.is("another stat", t.mod.doc.economy.permanentStats.stats, { Rock: { Armor: 20, Drain: 0.03 } });
    await t.type("v:rules.gold.start/0", "900");
    t.is("the vim at the start is a match rule", [t.mod.doc.rules, changeList().at(-1).title], [{ gold: { start: 900 } }, "Experience and vim"]);
    await t.click(t.word(".nav button", "Match rules"));
    t.is("and the same there", t.box("v:rules.gold.start/0").value, "900");
    t.ok("no gold anywhere", !/gold/i.test(t.$(".page").textContent));
  },
  async rules(t) { // the cards and what they throw away, what isn't set stays the map's, the lobby
    await t.open("Empty");
    await t.click(t.word(".nav button", "Match rules"));
    const level = t.box("v:rules.startLevel/0");
    t.ok("not set: dashed, with The Dawngate's", level.classList.contains("auto") && level.value === "1");
    await t.type("v:rules.startLevel/0", "1");
    t.is("typed the same: it is set", t.mod.doc.rules, { startLevel: 1 });
    t.ok("and coloured", level.classList.contains("ch") && !level.classList.contains("auto"));
    await t.click('[data-k="rules-card/race"]');
    t.is("a card", t.mod.doc.rules, { victory: { kills: 20, minutes: 25 } });
    t.ok("rules of the player's own are lost: it is said", t.$("#toast.on").textContent.includes("the rules you had set are gone"));
    await t.click("#toast button");
    t.is("and brought back", t.mod.doc.rules, { startLevel: 1 });
    await t.click('[data-k="rules-card/classic"]');
    await t.click('[data-k="rules-card/brawl"]');
    t.ok("from card to card: nothing to say", !t.$("#toast.on")?.textContent.includes("Brawl"));
    t.is("the card is on", t.$(".pick button.on b").textContent, "Brawl");
    t.box("v:rules.victory.kills/on").click();
    t.is("a way to win taken out", t.mod.doc.rules.victory, { minutes: 20 });
    await t.type("v:rules.respawn.perMinute/0", "99");
    await t.until("its limit", () => t.word(".prob", "At most 10 seconds."));
    await t.click('[data-k="v:rules.surrender.allowed/map"]');
    t.ok("the map's own surrender", !("surrender" in t.mod.doc.rules));
    await t.click('[data-k="v:rules.lobbyPreset/custom"]');
    t.is("the lobby's own", t.mod.doc.rules.lobbyPreset, "standard");
    const pick = t.box("v:rules.lobbyPreset/pick");
    pick.value = "random"; pick.dispatchEvent(new Event("change"));
    t.is("a choice", t.mod.doc.rules.lobbyPreset, "pick=random");
    t.ok("the win condition is the mod's", t.box("v:rules.lobbyPreset/victory").disabled);
    await t.click('[data-k="rules-card/classic"]');
    t.is("a card keeps the lobby's", t.mod.doc.rules, { lobbyPreset: "pick=random" });
  },
  async maps(t) { // every map, ticked ones, one this PC hasn't, the mod's own
    t.f.folder.own = [{ tag: "den", name: "T_Den", display: "The Den" }];
    await t.open("Empty");
    await t.click(t.word(".nav button", "Where it's played"));
    await t.until("the mod's own maps", () => t.word(".sec .note", "The Den")?.getClientRects().length);
    await t.click('[data-k="v:maps/list"]');
    t.is("a list", [t.mod.doc.maps, t.texts(".tick b")], [["sm"], ["The Dawngate", "Anshavar Pass", "The Pond", "The Den"]]);
    t.box("v:maps.T_Pond/on").click();
    t.box("v:maps.SM_Map_v5/on").click();
    t.is("by their tags", t.mod.doc.maps, ["pond"]);
    t.box("v:maps.T_Pond/on").click();
    await t.until("none", () => t.word(".prob", "Tick at least one map."));
    await t.click(t.word(".prob .btn", "On every map"));
    edit("", d => { d.maps = ["t_pond", "far"]; });
    await t.sleep(0);
    t.is("one that isn't here stays in the list", t.texts(".tick b").at(-1), "far");
    t.ok("a name counts without its case", t.box("v:maps.T_Pond/on").checked && t.box("v:maps.far/on").checked);
    await t.checked();
    await t.click(t.word(".nav button", "Changes"));
    await t.until("the maps by their names in the lobby's text", () => t.word(".lobby p", "Played only on: The Pond, far."));
  },
  async changes(t) { // the list, Show, one and all taken back, the lobby's text and the description
    t.f.folder.card = Object.assign(document.createElement("canvas"), { width: 64, height: 64 }).toDataURL();
    await t.open("Mine");
    edit("", d => { d.items = [{ item: "Basic_Rock", price: 500 }]; d.economy = { xp: { workers: 2 } }; });
    const first = JSON.stringify(t.mod.doc);
    await t.click(t.word(".nav button", "Changes"));
    const n = changeList().length;
    t.is("the count", [t.$(".head h1").textContent, t.$$(".chg").length, t.$(".nav .on u").textContent], [n + " changes", n, String(n)]);
    t.is("the groups", t.texts(".two h3"), ["Shapers", "Items", "Experience and vim"]);
    await t.until("the picture", () => t.$(".card:not([hidden])"));
    await t.click(t.word(".chg", "Rock").querySelector(".btn"));
    t.is("Show", [app.route.page, document.activeElement.dataset.k], ["items", "v:items.Basic_Rock.price/0"]);
    await t.click(t.word(".nav button", "Changes"));
    await t.click(t.word(".chg", "Rock").querySelector(".back"));
    t.is("one taken back", [t.$$(".chg").length, "items" in t.mod.doc], [n - 1, false]);
    t.ok("the keyboard stays in the list", document.activeElement.closest(".chg"));
    const text = t.$(".lobby textarea");
    text.focus(); text.value = "Two\nlines"; text.dispatchEvent(new Event("input", { bubbles: true }));
    t.is("the description, in one paragraph", [t.mod.doc.description, t.$(".count").textContent], ["Two lines", "9 / 200"]);
    await t.click('[data-k="undo-all"]');
    t.is("all taken back", [changeList().length, t.$(".head h1").textContent, t.mod.doc.description, t.mod.doc.strange], [0, "0 changes", "Two lines", { kept: [1, 2] }]);
    t.ok("and it is said", t.$(".done"));
    while (t.mod.past.length > 1) t.key("z", { ctrlKey: true });
    t.is("undone", JSON.stringify(t.mod.doc), first);
  },
  async counts(t) { // a table that counts something takes whole numbers only; typing is never blocked
    await t.open("Empty");
    await t.shaper("Ant", "Q");
    await t.click('[data-k="more"]');
    await t.type(Q + "stacks/1", "2.5");
    t.is("typed as it is", t.mod.doc.abilities.exceptions[0].values, [2, 2.5, 3, 3, 4]);
    await t.until("its problem", () => t.word(".prob", "This counts something: a whole number, at least 1."));
    await t.click(t.word(".prob .btn", "Set to 3"));
    t.is("whole", t.mod.doc.abilities.exceptions[0].values, [2, 3, 3, 3, 4]);
  },
  async leads(t) { // Test with something to fix leads to that very field, on every screen, and starts nothing
    t.f.testState = { enabled: true };
    await t.open("Empty");
    await t.until("Test", () => !t.word(".bar .btn", "Test").classList.contains("off"));
    const wrong = {
      "v:rules.victory.kills/0": { rules: { victory: { kills: 900 } } }, "v:rules.gold.start/0": { rules: { gold: { start: 90000 } } }, "v:items.Basic_Rock.price/0": { items: [{ item: "Basic_Rock", price: 1500 }] },
      "v:economy.deathTimer.until/0": { economy: { deathTimer: { shorterBy: 4, until: 200, gone: 9 } } }, "v:levelling.points/0": { levelling: { points: Array(20).fill(3) } }, "v:maps/all": { maps: [] },
      [Q + "stacks/0"]: { abilities: { exceptions: [{ script: "ability_Ant_Q_Bite", table: "stacks", values: [2, 2.5, 3, 3, 4] }] } },
    };
    for (const [key, block] of Object.entries(wrong)) {
      await t.click(t.word(".nav button", "Shapers"));
      edit("", d => { Object.assign(d, structuredClone(block)); });
      await t.checked();
      await t.click(t.word(".bar .btn", "Test"));
      await t.until("led to " + key, () => document.activeElement.dataset.k?.startsWith(key.replace(/\/[^/]*$/, "/")) && document.activeElement.getClientRects().length).catch(() => t.ok(`led to ${key}, not ${document.activeElement.dataset.k}`, false));
      if (!t.ok("no dialog for " + key, !t.$(".dialog"))) return;
      while (t.mod.past.length) t.key("z", { ctrlKey: true });
      await t.checked();
    }
    t.is("nothing was started", t.f.calls.filter(c => c.path.startsWith("/api/test/")).length, 0);
  },
};
const equalJSON = (doc, text) => JSON.stringify(doc.shapers.edits.map(e => [e.member, e.scale])) === JSON.stringify(JSON.parse(text).shapers.edits.map(e => [e.member, e.scale]));
