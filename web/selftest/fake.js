// A backend in the page for the self-tests: the calls of DEVELOPING.md "The page's API" on made-up mods, with the
// compiler's rules that the page shows. What a test turns: delay (ms of a check), silent, supersede (the next checks
// refused so), only (the findings of every check), slow ([[pattern, ms]]), fail ([[pattern, status, code]]), hang (a pattern: such a call gets no answer until
// release()), and disk(id, change) for a file changed by another program. calls lists every call.
import { equal } from "../doc.js";
import { catalog, mods as made } from "./data.js";

const entries = new Map(catalog.scripts.flatMap(s => s.entries.map(e => [e.id.toLowerCase(), { ...e, script: s.script }])));
const hash = t => { let a = 7; for (const c of t) a = (a * 31 + c.charCodeAt(0)) >>> 0; return a.toString(16) + t.length; };

export function backend() {
  const f = { mods: made(), drafts: {}, deleted: {}, zips: {}, calls: [], delay: 0, silent: false, supersede: 0, off: "", checks: 0, slow: [], fail: [], hang: null, testState: { enabled: false }, play: () => null,
    folder: { maps: [{ tag: "sm", name: "SM_Map_v5", display: "The Dawngate" }, { tag: "mm", name: "MM_Map_v3", display: "Anshavar Pass" }, { tag: "pond", name: "T_Pond", display: "The Pond" }], own: [] } };
  const held = [];
  f.release = () => { f.hang = null; held.splice(0).forEach(r => r()); };
  f.disk = (id, change) => { const d = JSON.parse(f.mods[id].text); change(d); f.mods[id].text = JSON.stringify(d); };
  const refuse = (status, code, error) => Object.assign(new Error(error), { status, code });
  const info = id => { const m = f.mods[id]; let d = {}; try { d = JSON.parse(m.text); } catch { /* broken */ } return { id, title: d.title || id, description: d.description || "", own: m.own, server: m.server, reads: !m.problem, problem: m.problem, changed: m.time || "2026-01-02T10:00:00Z", draft: !!f.drafts[id] }; };
  const need = id => { if (!f.mods[id]) throw refuse(404, "gone", "This mod isn't there any more."); return f.mods[id]; };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  async function answer(path, body) {
    // as a server reads an address: nothing after a #, each part decoded
    const [, , call, id, sub] = path.split(/[?#]/)[0].split("/").map(decodeURIComponent);
    if (id && !/^[a-z0-9_]{2,24}$/.test(id)) throw refuse(400, "id", "There is no mod of this name.");
    if (call === "state") return { api: 1, version: "0", release: "test", compiler: { state: f.off ? "off" : "ready", message: f.off }, mods: Object.keys(f.mods).map(info), drafts: Object.entries(f.drafts).filter(([i]) => !f.mods[i]).map(([i, d]) => ({ id: i, title: d.doc.title, saved: d.saved })),
      templates: [{ id: "empty", title: "Empty", line: "Nothing." }, { id: "other", title: "Other", line: "Something." }], art: { ready: false, backdrop: false }, test: f.testState };
    if (call === "test" || call === "test-stop") return { test: f.play(call, id, body) }; // play.js
    if (call === "catalog") return structuredClone(catalog);
    if (call === "mod") { const m = need(id), d = m.own && f.drafts[id]; return { id, own: m.own, server: m.server, text: m.text, sha256: hash(m.text), problem: m.problem, ...(d && { draft: { ...d, title: d.doc.title }, stale: d.base !== hash(m.text) }) }; }
    if (call === "folder") { need(id); return structuredClone(f.folder); }
    if (call === "check") {
      f.checks++;
      const doc = structuredClone(body.doc);
      await wait(f.delay);
      if (f.supersede > 0) { f.supersede--; throw refuse(409, "superseded", "A newer check took its place."); }
      if (f.off) throw refuse(503, "compiler", f.off);
      return { inspect: inspect(doc, f), tooltips: body.scripts.map(s => tooltip(doc, s)) };
    }
    if (call === "save") {
      const m = need(id);
      if (!m.own) throw refuse(403, "server", "This mod is a server's.");
      if (body.base !== hash(m.text) && !body.overwrite) throw refuse(409, "changed", "This mod was changed outside the editor since you opened it.");
      const doc = structuredClone(body.doc);
      if (doc.abilities?.numbers && !(doc.interface >= 4)) doc.interface = 4;
      const written = !equal(doc, JSON.parse(m.text));
      if (written) m.text = JSON.stringify(doc);
      delete f.drafts[id];
      return { written, sha256: hash(m.text), text: m.text };
    }
    if (call === "zip") {
      const m = need(id);
      if (!m.own) throw refuse(403, "server", "This mod is a server's.");
      if (body.base !== hash(m.text)) throw refuse(409, "changed", "This mod was changed outside the editor since you opened it.");
      const finding = inspect(JSON.parse(m.text), f).findings.find(x => x.severity === "error");
      if (finding) throw Object.assign(refuse(422, "errors", "One thing has to be fixed before you can upload this."), { finding });
      f.zips[id] = m.text;
      return { file: id + ".zip", ...(f.left && { left: f.left }) };
    }
    if (call === "zip-show") { if (!f.zips[id]) throw refuse(404, "gone", "The zip isn't there any more. Press Upload again."); f.shown = id; return { shown: id + ".zip" }; }
    if (call === "new") { const n = "n" + Object.keys(f.mods).length; f.mods[n] = { own: true, text: JSON.stringify({ format: 1, id: n, title: body.title }) }; return { id: n }; }
    if (call === "copy") { const n = id + "_2"; f.mods[n] = { own: true, text: JSON.stringify({ ...JSON.parse(need(id).text), id: n, title: body.title }) }; return { id: n }; }
    if (call === "delete") { f.deleted[id] = need(id); delete f.mods[id]; return { deleted: id, where: "" }; }
    if (call === "undelete") { f.mods[body.deleted] = f.deleted[body.deleted]; return { id: body.deleted }; }
    if (call === "draft") {
      if (sub === "drop") { delete f.drafts[id]; return { draft: false }; }
      if (sub === "restore") { f.mods[id] = { own: true, text: JSON.stringify(f.drafts[id].doc) }; delete f.drafts[id]; return { id }; }
      if (f.mods[id] && equal(JSON.parse(f.mods[id].text), body.doc)) { delete f.drafts[id]; return { draft: false }; }
      f.drafts[id] = { base: body.base, saved: new Date().toISOString(), doc: structuredClone(body.doc) };
      return { draft: true };
    }
    throw refuse(404, "request", "no such call " + path);
  }
  f.send = async (path, body) => {
    f.calls.push({ path, body: body && structuredClone(body), at: performance.now() });
    if (f.silent) { await wait(5); throw new TypeError("Failed to fetch"); }
    if (f.hang?.test(path)) await new Promise(r => held.push(r));
    const slow = f.slow.find(x => x[0].test(path)), no = f.fail.find(x => x[0].test(path));
    if (slow) await wait(slow[1]);
    if (no) return { ok: false, status: no[1], json: async () => ({ ok: false, code: no[2], error: "The disk said no." }) };
    try { const v = await answer(path, body); return { ok: true, status: 200, json: async () => v }; } catch (e) { if (!e.code) throw e; return { ok: false, status: e.status, json: async () => ({ ok: false, code: e.code, error: e.message, finding: e.finding }) }; }
  };
  return f;
}

// ---- the compiler's part of it ------------------------------------------------------------------------------------
const linear = (v, n) => Array.from({ length: n }, (_, k) => { const p = k * (v.length - 1) / (n - 1), a = Math.floor(p); return Math.round(10 * (v[a] + (p - a) * ((v[a + 1] ?? v[a]) - v[a]))) / 10; });
// a script's name counts without its case, a table's with it; of two items the last one counts
const exceptionOf = (doc, e) => doc.abilities?.exceptions?.findLast(x => x.script.toLowerCase() === e.script.toLowerCase() && x.table === e.table);
function valuesOf(doc, e) {
  if (e.kind === "number") return [doc.abilities?.numbers?.findLast(x => x.script.toLowerCase() === e.script.toLowerCase() && x.name === e.name)?.value ?? e.values[0]];
  const own = exceptionOf(doc, e)?.values, usual = e.values.length, ranks = usual === 5 ? doc.levelling?.abilityRanks ?? 5 : usual === 3 ? doc.levelling?.ultimateRanks ?? 3 : usual;
  return own || (ranks !== usual && doc.abilities ? linear(e.values, ranks) : e.values);
}
function inspect(doc, f) {
  const findings = [], add = (rule, path, message = "the compiler's words", severity = "error") => findings.push({ rule, severity, path, message }), stat = m => catalog.shapers[0].stats.find(s => s.member === m);
  (doc.shapers?.edits || []).forEach((e, i) => {
    const s = stat(e.member), p = `shapers.edits[${i}]`;
    if (!s) { add("shapers.member", p + ".member"); return; }
    if ((e.set == null) === (e.scale == null)) add("shapers.edit", p);
    if (doc.shapers.health && /^(baseHealth|healthPerLevel)$/.test(e.member)) add("shapers.conflict", p + ".member", `${e.member} is the health block's: edit it there or drop the health block`);
    else if (e.set != null && (e.set < s.min || e.set > s.max)) add("shapers.range", p + ".set");
    else if (e.scale != null && s.value && (s.value * e.scale < s.min || s.value * e.scale > s.max)) add("shapers.range", p + ".scale");
  });
  if (f.only) return { api: 1, ok: false, findings: f.only, tables: [], numbers: [], left: [], levelling: plan(doc, () => {}), text: lines(doc) };
  const l1 = doc.shapers?.health?.level1;
  if (l1 != null && (l1 < 0.5 || l1 > 3)) add("shapers.health", "shapers.health.level1");
  (doc.abilities?.numbers || []).forEach((x, i) => {
    const e = entries.get(`${x.script}.${x.name}`.toLowerCase()), p = `abilities.numbers[${i}]`;
    if (e?.name !== x.name) add("abilities.number-unknown", p); else if (x.value === 0) add("abilities.number", p + ".value"); else if (x.value < e.min || x.value > e.max) add("abilities.number-range", p);
  });
  (doc.abilities?.exceptions || []).forEach((x, i, all) => { if (all.findIndex(y => y.script === x.script && y.table === x.table) < i) add("abilities.exception", `abilities.exceptions[${i}]`, "it is settled by abilities.exceptions[0] too"); });
  (doc.abilities?.exceptions || []).forEach((x, i) => { if (![...entries.values()].some(e => e.script.toLowerCase() === x.script.toLowerCase() && e.table === x.table)) add("abilities.exception-unknown", `abilities.exceptions[${i}]`, "no such table", "warning"); });
  const twice = new Set();
  (doc.shapers?.edits || []).forEach((e, i) => { for (const s of e.shapers || catalog.shapers.map(s => s.id)) { const k = s + "." + e.member; if (twice.has(k)) add("shapers.conflict", `shapers.edits[${i}].member`, k + " is set twice"); twice.add(k); } });
  const levelling = plan(doc, add), left = findings.some(x => x.path.startsWith("levelling")) ? ["levelling"] : [];
  blocks(doc, add);
  const tables = [];
  if (doc.abilities) for (const e of entries.values()) if (e.kind === "table") {
    const own = exceptionOf(doc, e)?.values, usual = e.values.length, ranks = usual === 5 ? doc.levelling?.abilityRanks ?? 5 : usual === 3 ? doc.levelling?.ultimateRanks ?? 3 : usual;
    if (own || ranks !== usual) tables.push({ id: e.id, script: e.script, table: e.table, classic: e.values, values: valuesOf(doc, e), from: own ? "exception" : "resampled", ...(own && ranks !== usual && { linear: linear(e.values, ranks) }) });
  }
  return { api: 1, ok: !findings.some(x => x.severity === "error"), findings, tables, numbers: [], left, levelling, text: lines(doc) };
}
// plan works the levels out as the compiler does: a rank of Q, W and E is open when it is at most (level + k) / every
const NOPOINT = [10, 20], rows = (ranks, ults, k, every, auto, points) => Array.from({ length: 20 }, (_, i) => ({ level: i + 1, points: points[i], abilityRank: Math.min(ranks, Math.floor((i + 1 + k) / every)), ultimateRank: auto ? auto(i + 1) : i >= 18 ? ults : Math.min(ults, Math.floor(i / 5)) }));
const usual = { abilityRanks: 5, ultimateRanks: 3, levels: rows(5, 3, 1, 2, null, Array.from({ length: 20 }, (_, i) => NOPOINT.includes(i + 1) ? 0 : 1)) };
function plan(doc, add) {
  const l = doc.levelling, normal = { ...structuredClone(usual), ultimateAuto: false, classic: structuredClone(usual) };
  if (!l) return normal;
  const ranks = l.abilityRanks ?? 5, ults = l.ultimateRanks ?? 3, k = l.gate?.k ?? 1, every = l.gate?.every ?? 2, st = { q: 0, w: 0, e: 0, r: 0, ...l.startRanks }, ul = l.ultimateLevels;
  if (ranks > 8) add("levelling.ranks", "levelling.abilityRanks", "9 ranks: 1 to 8");
  else if (every * ranks - k > 20) add("levelling.gate", "levelling.gate");
  if (ul && ul.length !== ults - st.r) add("levelling.ultimate", "levelling.ultimateLevels");
  let refused = false;
  if (st.r && !ul) add("levelling.start", "levelling", "the match host can't play this block: the ultimate's planned rank above its cap at level 1");
  const given = l.points || Array.from({ length: 20 }, (_, i) => ul?.includes(i + 1) || (!i && (st.q || st.w || st.e || st.r)) ? 0 : 1), levels = rows(ranks, ults, k, every, ul && (n => st.r + ul.filter(x => x <= n).length), given);
  const buy = i => ["q", "w", "e"].reduce((n, s) => n + Math.max(0, levels[i].abilityRank - st[s]), 0) + (ul ? 0 : levels[i].ultimateRank), all = 3 * ranks - st.q - st.w - st.e + (ul ? 0 : ults);
  let had = 0;
  if (!ul || ul.length === ults - st.r) given.some((p, i) => { had += p; if (had > buy(i) && had <= all) { add("levelling.points", `levelling.points[${i}]`); return refused = true; } return false; });
  if (!refused && had > all) { add("levelling.points", "levelling.points"); refused = true; }
  if (!refused && had < all) add("levelling.points", "levelling.points", "too few", "warning");
  return { abilityRanks: ranks, ultimateRanks: ults, ultimateAuto: !!ul, ...(refused && { refused }), levels, classic: structuredClone(usual) };
}
function blocks(doc, add) { // items, economy, rules and maps: a rule or two of each
  const price = i => doc.items?.find(x => x.item === i.item)?.price ?? i.price;
  (doc.items || []).forEach((x, i) => {
    const it = catalog.items.find(y => y.item === x.item);
    if (!it) add("items.unknown", `items[${i}].item`);
    if (x.price < 1) add("items.price", `items[${i}].price`);
    if (it) for (const up of catalog.items.filter(y => y.from.includes(it.item))) if (price(it) > price(up)) add("items.price-tree", `items[${i}].price`, `${it.item} costs ${price(it)} vim in all and ${up.item}, which is built from it, ${price(up)}: an item can't cost less than its component`);
  });
  const L = catalog.limits, range = (rule, path, v, l) => { if (v === undefined || v < l.min || v > l.max) add(rule, path); };
  for (const [p, l] of Object.entries(L.rules)) { const v = p.split(".").reduce((o, k) => o?.[k], doc.rules || {}); if (v !== undefined) range("rules." + p.split(".")[0], "rules." + p, v, l); }
  for (const [b, v] of Object.entries(doc.economy || {})) for (const [m, l] of Object.entries(L.economy[b] || {})) if (b !== "xp" || v[m] !== undefined) range("economy." + b, `economy.${b}.${m}`, v[m], l);
  if (doc.economy?.takedownVim && !doc.economy.powerLevel) add("economy.takedown-vim", "economy.takedownVim");
  if (Array.isArray(doc.maps) && !doc.maps.length) add("maps.mode", "maps");
}
const lines = doc => [doc.description, doc.levelling && "Levels differ.", doc.items?.length && `Changed items: ${doc.items.length}.`, "Played " + (Array.isArray(doc.maps) ? `only on: ${doc.maps.join(", ")}.` : "on every map.")].filter(Boolean);
function tooltip(doc, script) {
  const parts = d => catalog.scripts.find(s => s.script === script).entries.map(e => entries.get(e.id.toLowerCase())).filter(e => e.main).flatMap(e => [{ t: e.label + " " }, { t: valuesOf(d, e).map(v => +(v * (e.factor || 1)).toFixed(2)).join("/"), c: "#FFFF99", script, field: e.table || e.name }, { t: ". " }]);
  if (script === "ability_Ant_Basic") return { script, name: "", ranks: 1, parts: [], classic: { parts: [] } };
  return { script, name: script, ranks: 5, parts: parts(doc), classic: { parts: parts({}) } };
}
