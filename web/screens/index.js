// The editor's screens, in the order of the left column. A screen is an object:
//   id      its route: go({page: id})
//   nav     its entry in the left column (left out: none); under: the id of the entry that is lit instead
//   low     its entry stands at the bottom
//   draw(scope, route)      gives its elements; what can change is written by scope.watch (ui.js)
//   changes(doc, tables)    what the document changes, in words (model/abilities.js); it feeds every count and mark
//   place(finding, doc)     the problem for a finding of the compiler that belongs here, or null (problems.js)
// A new screen is a file here and a line below.
import * as shapers from "./shapers.js";
import * as all from "./all.js";
import * as shaper from "./shaper.js";
import * as rules from "./rules.js";
import * as maps from "./maps.js";
import * as levels from "./levels.js";
import * as items from "./items.js";
import * as eco from "./eco.js";
import * as changes from "./changes.js";
import * as advanced from "./advanced.js";

export const screens = [shapers, all, shaper, items, levels, eco, rules, maps, changes, advanced].map(s => s.screen || s);
export const screen = id => screens.find(s => s.id === id);

// changesOf is everything a document changes; tables: the compiler's filled-in ranks (check.tables), when it knows them
export const changesOf = (doc, tables = new Map()) => screens.flatMap(s => s.changes ? s.changes(doc, tables) : []);
