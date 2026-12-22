// Where a mod is played: maps in mod.json is "all", "own" (the maps it brings) or a list of tags and names.
import { finder, equal, memory } from "../doc.js";
import { keep, had } from "./block.js";
import { folder } from "../folder.js";

export const mode = doc => Array.isArray(doc.maps) ? "list" : doc.maps === "own" ? "own" : doc.maps === undefined || doc.maps === "all" ? "all" : "";
export const listed = doc => Array.isArray(doc.maps) ? doc.maps : [];
// as the compiler: a tag counts as it is written, a name without its case
const means = (m, entry) => typeof entry === "string" && (entry === m.tag || entry.toLowerCase() === m.name.toLowerCase());
export const mapOf = entry => [...folder.maps, ...folder.own].find(m => means(m, entry));
export const nameOf = entry => mapOf(entry)?.display || String(entry);
// all maps to tick: this PC's, the mod's own, and what the mod lists that isn't here
export function choices(doc, saved) {
  const here = [...folder.maps, ...folder.own.filter(o => !folder.maps.some(m => m.name.toLowerCase() === o.name.toLowerCase()))];
  const gone = [...new Set([...listed(saved), ...listed(doc)].filter(e => typeof e === "string" && !here.some(m => means(m, e))))];
  return [...here.map(m => ({ ...m, own: folder.own.some(o => o.name === m.name) })), ...gone.map(e => ({ tag: e, name: e, display: e, gone: true }))];
}
export const ticked = (doc, m) => listed(doc).some(e => means(m, e));
export function setMode(doc, saved, id) {
  keep(doc, saved, "maps", mode(doc));
  const was = had(saved, "maps", id); // chosen before; else the saved file's
  if (was !== undefined && mode({ maps: was }) === id) doc.maps = was;
  else if (id === "all") { if (saved.maps === undefined) delete doc.maps; else doc.maps = "all"; } else doc.maps = id === "own" ? "own" : ["sm"];
}
export function tick(doc, saved, m, on) {
  const mem = memory(saved), key = "tick " + m.name, before = listed(doc), last = mem[key];
  if (last && equal(last.after, before) && ticked({ maps: last.before }, m) === on) doc.maps = structuredClone(last.before); // the way back
  else retick(doc, saved, m, on);
  mem[key] = { before, after: structuredClone(doc.maps) };
}
function retick(doc, saved, m, on) {
  const l = listed(doc).filter(e => !means(m, e));
  if (on) {
    const was = listed(saved).find(e => means(m, e)) ?? (m.tag || m.name);
    l.push(was);
    const order = listed(saved);
    if (l.every(e => order.includes(e))) l.sort((a, b) => order.indexOf(a) - order.indexOf(b)); // ticked again: as it was
  }
  doc.maps = l;
}
export function changes(doc) {
  if (mode(doc) === "all") return [];
  const own = mode(doc) === "own" ? "only on its own maps" : listed(doc).length ? "only on " + listed(doc).map(nameOf).join(", ") : "on no map";
  return [{ to: { page: "maps" }, key: "v:maps", title: "Where it's played", what: "Maps", from: "every map", now: own, undo: (d, saved) => { if (mode(saved) === "all" && saved.maps !== undefined) d.maps = saved.maps; else delete d.maps; } }];
}
export function place(f, doc, edit) {
  const m = /^maps\[(\d+)\]$/.exec(f.path), out = { to: { page: "maps" }, keys: ["v:maps"] };
  if (m) {
    const e = listed(doc)[+m[1]], find = finder(listed(doc), +m[1]), away = { fix: () => edit("", d => { const i = find(d.maps); if (i >= 0) d.maps.splice(i, 1); }), fixLabel: "Take it out" };
    return { ...out, text: /listed twice/.test(f.message) ? `${nameOf(e)} is in the list twice.` : `\u201c${String(e)}\u201d can't be a map's name.`, ...away };
  }
  if (f.rule === "maps.check" || f.rule === "maps.reserved") { // a map in the mod's folder
    const at = /^maps\/([^/]+)/.exec(f.path)?.[1] || /: map (\S+) \(/.exec(f.message)?.[1], name = folder.own.find(o => o.name === at)?.display || at;
    if (f.rule === "maps.reserved") return { ...out, text: `The mod's own map ${name} needs another name: \u201c_mod_\u201d can't be in it.` };
    return { ...out, text: name ? `The mod's own map ${name} has a mistake. Open it in the map editor.` : "One of the mod's own maps has a mistake. Open it in the map editor." };
  }
  if (f.path === "maps") {
    if (f.rule === "mod.limit") return { ...out, text: "These are too many maps. Let it be played on every map instead.", fix: () => edit("", d => { d.maps = "all"; }), fixLabel: "On every map" };
    if (f.rule === "build.maps") return { ...out, text: "This PC has none of these maps, so the mod can't be played here." };
    const every = { fix: () => edit("", d => { d.maps = "all"; }), fixLabel: "On every map" };
    return { ...out, text: mode(doc) === "list" ? "Tick at least one map." : mode(doc) === "own" ? "The mod brings no maps of its own." : "This isn't a way to choose maps.", ...every };
  }
  return /^maps\//.test(f.path) ? { ...out, text: f.message } : null;
}
