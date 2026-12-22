// Made-up shapers, numbers and mods for the self-tests: nothing here is from the game.
const table = (script, field, values, label, group, more = {}) => ({ id: `${script}.${field}`, kind: "table", table: field, values, label, group, main: true, ...more });
const single = (script, field, value, label, group, more = {}) => ({ id: `${script}.${field}`, kind: "number", name: field, values: [value], label, group, main: true, min: Math.min(value / 4, value * 4), max: Math.max(value / 4, value * 4), ...more });
const more = { main: false };

const scripts = {
  ability_Ant_Q_Bite: [table("ability_Ant_Q_Bite", "damage", [60, 100, 140, 180, 220], "Damage", "damage"), single("ability_Ant_Q_Bite", "damageCoefficient", 0.6, "Damage: added from Power", "ratio", { unit: "%", factor: 100, of: "Power" }),
    table("ability_Ant_Q_Bite", "cooldown", [10, 9, 8, 7, 6], "Cooldown", "cooldown", { unit: "s" }), table("ability_Ant_Q_Bite", "range", [16.18], "Range", "range", { factor: 34 }),
    single("ability_Ant_Q_Bite", "projectileSpeed", 40, "Projectile speed", "range", { factor: 34, ...more }), single("ability_Ant_Q_Bite", "timeToHit", 0.1, "Time until the hit", "duration", { unit: "s", ...more }),
    single("ability_Ant_Q_Bite", "hits", 3, "Hits", "other", { min: undefined, max: undefined, locked: "This counts something, such as shots, ticks or stacks. A mod can only change amounts, not counts.", ...more }),
    single("ability_Ant_Q_Bite", "drop", -0.125, "Less damage for each enemy hit", "damage", { unit: "%", factor: -100, ...more }), single("ability_Ant_Q_Bite", "width", 2, "Width", "range", { factor: 34, ...more }),
    single("ability_Ant_Q_Bite", "linger", 2.5, "Time it stays", "duration", { unit: "s", ...more }),
    table("ability_Ant_Q_Bite", "stacks", [2, 2, 3, 3, 4], "Stacks", "other", { wholeFrom: 1, ...more }),
    single("ability_Ant_Q_Bite", "aim", 5, "Radius of the circle drawn while aiming (only the picture)", "range", { factor: 34, part: "A part with a name of its own", ...more })],
  ability_Ant_W_Shell: [table("ability_Ant_W_Shell", "shield", [50, 80, 110, 140, 170], "Shield", "healing"), table("ability_Ant_W_Shell", "cost", [20, 25, 30, 35, 40], "Cost", "cost")],
  ability_Ant_W_Shell2: [table("ability_Ant_W_Shell2", "shield", [10, 20, 30, 40, 50], "Shield", "healing")],
  ability_Ant_E_Dig: [table("ability_Ant_E_Dig", "speed", [0.1, 0.2, 0.3, 0.4, 0.5], "Movement Speed Bonus", "other", { unit: "%", factor: 100 })],
  ability_Ant_R_Swarm: [table("ability_Ant_R_Swarm", "damage", [100, 200, 300], "Damage", "damage"), table("ability_Ant_R_Swarm", "tick", [21.67, 36.67, 53.34], "Damage over 3 seconds", "damage", { factor: 3 })],
  ability_Ant_Basic: [table("ability_Ant_Basic", "damage", [54], "Damage", "damage")],
  passive_Ant: [single("passive_Ant", "power", 5, "Power", "other")],
};
const minmax = (min, max, usual) => ({ min, max, ...(usual !== undefined && { default: usual }) }), all = (names, min, max, usual) => Object.fromEntries(names.map(n => [n, minmax(min, max, usual)]));
const limits = {
  shapers: { scale: minmax(0, 100), "health.level1": minmax(0.5, 3), "health.sameAt": minmax(2, 20) },
  rules: { "bindings.respawn": minmax(30, 3600), "gold.from": minmax(0, 3600, 60), "gold.kills": minmax(0, 10, 1), "gold.perMinute": minmax(0, 5000, 100), "gold.start": minmax(0, 20000, 500), "minions.every": minmax(10, 300, 30), "minions.firstWave": minmax(0, 600, 60), "respawn.base": minmax(0, 120, 15), "respawn.perLevel": minmax(0, 10, 0.5), "respawn.perMinute": minmax(0, 10, 1.25),
    startLevel: minmax(1, 20, 1), "surrender.after": minmax(5, 60, 20), "victory.bindings": minmax(1, 12), "victory.kills": minmax(1, 200), "victory.minutes": minmax(3, 90), "wells.gold": minmax(0, 10, 1), "wells.opensAt": minmax(0, 3600, 900), "wells.relock": minmax(30, 3600, 240), "xp.speed": minmax(0.25, 5, 1) },
  economy: { xp: all(["majorCamps", "otherCamps", "minions", "workers", "takedowns"], 0, 10, 1), deathTimer: { shorterBy: minmax(1, 120), ...all(["until", "gone"], 0, 90) }, baseSpeed: { bonus: minmax(0.01, 2), ...all(["fade", "guardian"], 0, 60) }, powerLevel: { vim: minmax(50, 5000) }, takedownVim: { ...all(["base", "min", "max"], 0, 5000), ...all(["perLevelAbove", "perLevelBelow"], 0, 500), shutdown: minmax(1, 200) } },
  items: { price: minmax(1, 20000) }, permanentStats: { price: minmax(1, 20000), entries: ["Rock", "Leaf"] },
};
const itemStats = [{ stat: "Armor", label: "Armor", max: 200 }, { stat: "Drain", label: "Lifedrain", unit: "%", factor: 100, max: 0.4 }, { stat: "Haste", label: "Haste", max: 100 }];
const item = (id, price, from, stats) => ({ item: id, name: id.split("_")[1], tier: id.split("_")[0], price, from, stats: Object.entries(stats).map(([n, value]) => ({ ...itemStats.find(s => s.stat === n), value })) });
const items = [item("Basic_Rock", 400, [], { Armor: 20 }), item("Basic_Leaf", 380, [], { Haste: 10 }), item("Advanced_Wall", 1100, ["Basic_Rock", "Basic_Rock"], { Armor: 45 }), item("Advanced_Tree", 1000, ["Basic_Leaf"], { Haste: 25, Drain: 0.05 }), item("Legendary_Fort", 2600, ["Advanced_Wall"], { Armor: 80, Drain: 0.1 })];
const stat = (member, label, value, min, max, more = {}) => ({ member, label, value, min, max, main: true, ...more });
const stats = (hp, power) => [stat("baseHealth", "Health at level 1", hp, 110, 2160), stat("healthPerLevel", "Health per level", 70, 16.25, 332), stat("basePhysicalDamageReduction", "Armor at level 1", 15, 0, 84),
  stat("physicalDamageReductionPerLevel", "Armor per level", 3.1, 0, 13.6), stat("baseMovementSpeed", "Movement Speed", 11.18, 2.7226, 47.08, { factor: 34 }), stat("basePower", "Power at level 1", power, 0, 312), stat("powerPerLevel", "Power per level", 1, 0, 28),
  stat("attackSpeedPercentPerLevel", "Attack Speed per level", 0.016, 0, 0.1239, { unit: "%", factor: 100 }), stat("baseResourcePoints", "Resource at level 1", 0, 0, 1920), stat("resourcePointsPerLevel", "Resource per level", 0, 0, 300),
  stat("deathTimeBeforeFadeOut", "Time a body stays after death", 1.5, 0.375, 6, { unit: "s", main: false })];
const ability = (slot, script, name, ranks, extra = {}) => ({ slot, script, name, ranks, numbers: scripts[script].map(e => e.id), ...extra });

export const catalog = {
  api: 1, format: 1, interface: 4,
  shapers: [
    { id: "ant", name: "Ant", title: "The Small", role: "Test Mage", stats: stats(450, 0), abilities: [ability("Passive", "passive_Ant", "Hard Work"), ability("Basic", "ability_Ant_Basic", "Basic attack"), ability("Q", "ability_Ant_Q_Bite", "Bite", 5),
      ability("W", "ability_Ant_W_Shell", "Shell", 5), ability("W", "ability_Ant_W_Shell2", "Hard Shell", 5, { alternate: true }), ability("E", "ability_Ant_E_Dig", "Dig", 5), ability("R", "ability_Ant_R_Swarm", "Swarm", 3)] },
    ...["Bee", "Cat", "Dog", "Elk"].map((n, i) => ({ id: n.toLowerCase(), name: n, title: "The Other", stats: stats(500 + 10 * i, 5), abilities: [] })),
  ],
  scripts: Object.entries(scripts).map(([script, entries]) => ({ script, shapers: ["ant"], entries })),
  items, itemStats, limits,
};

export const mods = () => ({
  mine: { own: true, text: JSON.stringify({ format: 1, id: "mine", title: "Mine", description: "Mine alone.", strange: { kept: [1, 2] }, abilities: { exceptions: [{ script: "ability_ant_q_bite", table: "damage", values: [80, 100, 140, 180, 220] }, { script: "ability_Ant_W_Shell", table: "shield", values: [55, 80, 110, 140, 170] }] },
    shapers: { edits: [{ shapers: ["bee", "cat"], member: "basePower", set: 9 }, { shapers: ["ant"], member: "basePhysicalDamageReduction", set: 21.2345 }] } }, null, 2) },
  theirs: { own: false, server: "Test Server", text: JSON.stringify({ format: 1, id: "theirs", title: "Theirs", levelling: { abilityRanks: 6, ultimateRanks: 4 }, shapers: { health: { level1: 1.2 } }, abilities: { resample: "linear" } }) },
  ranks: { own: true, text: JSON.stringify({ format: 1, id: "ranks", title: "Ranks", levelling: { abilityRanks: 6, ultimateRanks: 4 }, shapers: { health: { level1: 1.2 } }, abilities: { resample: "linear" } }) },
  empty: { own: true, text: JSON.stringify({ format: 1, id: "empty", title: "Empty" }) },
  broken: { own: true, text: "{ oops", problem: "Its file has a mistake at line 1." },
});
