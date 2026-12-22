// Every member a mod.json can have, with a value that isn't the normal game's, and the screen that shows it. The self-test
// "members" looks for each one's field; server/internal/modedit's TestMembers holds the list against the format itself, so
// a member that no screen shows is named by one of the two. [] stands for "an item of the list", * for a name.
const bite = { script: "ability_Ant_Q_Bite" };
export const members = [
  ["shapers.health.level1", "all", { shapers: { health: { level1: 1.5 } } }], ["shapers.health.sameAt", "all", { shapers: { health: { level1: 1.5, sameAt: 10 } } }],
  ["shapers.edits[].shapers", "shaper", { shapers: { edits: [{ shapers: ["ant"], member: "baseHealth", set: 500 }] } }], ["shapers.edits[].member", "shaper", { shapers: { edits: [{ shapers: ["ant"], member: "basePower", set: 9 }] } }],
  ["shapers.edits[].set", "shaper", { shapers: { edits: [{ shapers: ["ant"], member: "baseMovementSpeed", set: 12 }] } }], ["shapers.edits[].scale", "all", { shapers: { edits: [{ member: "baseMovementSpeed", scale: 1.1 }] } }],
  ["abilities.exceptions[].script", "shaper", { abilities: { exceptions: [{ ...bite, table: "damage", values: [1, 2, 3, 4, 5] }] } }], ["abilities.exceptions[].table", "shaper", { abilities: { exceptions: [{ ...bite, table: "cooldown", values: [5, 4, 3, 2, 1] }] } }],
  ["abilities.exceptions[].values", "shaper", { abilities: { exceptions: [{ ...bite, table: "range", values: [20] }] } }], ["abilities.exceptions[].keep", "shaper", { levelling: { abilityRanks: 6 }, abilities: { exceptions: [{ ...bite, table: "damage", keep: true }] } }],
  ["abilities.numbers[].script", "shaper", { abilities: { numbers: [{ ...bite, name: "damageCoefficient", value: 0.7 }] } }], ["abilities.numbers[].name", "shaper", { abilities: { numbers: [{ ...bite, name: "projectileSpeed", value: 30 }] } }], ["abilities.numbers[].value", "shaper", { abilities: { numbers: [{ ...bite, name: "timeToHit", value: 0.2 }] } }],
  ["levelling.abilityRanks", "levels", { levelling: { abilityRanks: 6 } }], ["levelling.ultimateRanks", "levels", { levelling: { ultimateRanks: 4 } }], ["levelling.gate.k", "levels", { levelling: { gate: { k: 2 } } }], ["levelling.gate.every", "levels", { levelling: { gate: { every: 3 } } }],
  ["levelling.ultimateLevels", "levels", { levelling: { ultimateLevels: [5, 10, 15] } }], ["levelling.points", "levels", { levelling: { points: [1, ...Array(19).fill(0)] } }],
  ...["q", "w", "e"].map(s => ["levelling.startRanks." + s, "levels", { levelling: { startRanks: { [s]: 1 } } }]), ["levelling.startRanks.r", "levels", { levelling: { ultimateLevels: [5, 10], startRanks: { r: 1 } } }],
  ...["majorCamps", "otherCamps", "minions", "workers", "takedowns"].map(m => ["economy.xp." + m, "eco", { economy: { xp: { [m]: 0.5 } } }]),
  ...Object.entries({ deathTimer: { shorterBy: 5, until: 4, gone: 8 }, baseSpeed: { bonus: 0.5, fade: 4, guardian: 3 }, powerLevel: { vim: 250 }, takedownVim: { base: 250, perLevelAbove: 10, perLevelBelow: 5, min: 100, max: 500, shutdown: 4 }, permanentStats: { price: 500 } })
    .flatMap(([b, v]) => Object.keys(v).map(m => [`economy.${b}.${m}`, "eco", { economy: { ...(b === "takedownVim" && { powerLevel: { vim: 250 } }), [b]: v } }])),
  ["economy.permanentStats.stats.*.*", "eco", { economy: { permanentStats: { price: 500, stats: { Rock: { Armor: 3 } } } } }],
  ["items[].item", "items", { items: [{ item: "Basic_Rock", price: 500 }] }], ["items[].price", "items", { items: [{ item: "Basic_Rock", price: 600 }] }], ["items[].stats.*", "items", { items: [{ item: "Basic_Rock", stats: { Armor: 30 } }] }],
  ...Object.entries({ victory: { kills: 20, minutes: 15, bindings: 2 }, respawn: { base: 5, perLevel: 1, perMinute: 2 }, minions: { firstWave: 30, every: 20 }, gold: { perMinute: 200, from: 30, kills: 2 }, xp: { speed: 2 }, bindings: { respawn: 100 }, wells: { opensAt: 100, relock: 100, gold: 2 }, surrender: { after: 10, allowed: false } })
    .flatMap(([b, v]) => Object.keys(v).map(m => [`rules.${b}.${m}`, "rules", { rules: { [b]: { [m]: v[m] } } }])),
  ["rules.startLevel", "rules", { rules: { startLevel: 5 } }], ["rules.gold.start", "eco", { rules: { gold: { start: 900 } } }], ["rules.lobbyPreset", "rules", { rules: { lobbyPreset: "draft" } }],
  ["maps", "maps", { maps: ["sm"] }],
];
// What the bar and the lobby's box show, and what only the file says: the page keeps it, and Advanced lets it be read.
export const beside = { title: "the bar", description: "the lobby's box", format: "Advanced", id: "Advanced", interface: "Advanced", "abilities.resample": "Advanced" };
// The same as a plain list, for TestMembers.
export const PATHS = `
shapers.health.level1 shapers.health.sameAt shapers.edits[].shapers shapers.edits[].member shapers.edits[].set shapers.edits[].scale
abilities.exceptions[].script abilities.exceptions[].table abilities.exceptions[].values abilities.exceptions[].keep abilities.numbers[].script
abilities.numbers[].name abilities.numbers[].value levelling.abilityRanks levelling.ultimateRanks levelling.gate.k levelling.gate.every
levelling.ultimateLevels levelling.points levelling.startRanks.q levelling.startRanks.w levelling.startRanks.e levelling.startRanks.r
economy.xp.majorCamps economy.xp.otherCamps economy.xp.minions economy.xp.workers economy.xp.takedowns economy.deathTimer.shorterBy
economy.deathTimer.until economy.deathTimer.gone economy.baseSpeed.bonus economy.baseSpeed.fade economy.baseSpeed.guardian economy.powerLevel.vim
economy.takedownVim.base economy.takedownVim.perLevelAbove economy.takedownVim.perLevelBelow economy.takedownVim.min economy.takedownVim.max
economy.takedownVim.shutdown economy.permanentStats.price economy.permanentStats.stats.*.* items[].item items[].price items[].stats.*
rules.victory.kills rules.victory.minutes rules.victory.bindings rules.respawn.base rules.respawn.perLevel rules.respawn.perMinute
rules.minions.firstWave rules.minions.every rules.gold.perMinute rules.gold.from rules.gold.kills rules.xp.speed rules.bindings.respawn
rules.wells.opensAt rules.wells.relock rules.wells.gold rules.surrender.after rules.surrender.allowed rules.startLevel rules.gold.start
rules.lobbyPreset maps title description format id interface abilities.resample`;
