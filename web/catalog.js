// What the game has (GET /api/catalog), indexed: a number by its id, and where the page shows it.
import { unitWords } from "./format.js";

export let cat = null;

export const low = (script, field) => (script + "." + field).toLowerCase();

const SECTION = { ratio: "ratio", cost: "cost", cooldown: "cost" };

export function setCatalog(c) {
  const entries = new Map(), scripts = new Map();
  for (const s of c.scripts || []) {
    scripts.set(s.script.toLowerCase(), s);
    for (const e of s.entries || []) {
      const x = { ...e, script: s.script, field: e.table || e.name || e.id.slice(s.script.length + 1), unreleased: !!s.unreleased };
      x.normal = e.values;
      const from = /^(?:(.*): )?added from (.+)$/i.exec(e.label), low1 = t => t[0].toLowerCase() + t.slice(1); // "Damage: added from Power"
      x.title = from ? "From " + from[2] : e.label;
      x.sub = [from?.[1] && "added to " + low1(from[1]), e.part, unitWords(e.unit)].filter(Boolean).join(", ");
      x.name2 = e.part ? `${e.label}, ${e.part}` : e.label; // its whole name, for a reader and the list of changes
      x.section = e.main === false ? "more" : SECTION[e.group] || "main";
      x.key = "n:" + e.id.toLowerCase();
      entries.set(e.id.toLowerCase(), x);
    }
  }
  const shapers = (c.shapers || []).map(s => {
    const o = { ...s, stats: s.stats || [], tabs: [] };
    o.abilities = (s.abilities || []).map(a => {
      const x = { ...a, rows: [] };
      for (const id of a.numbers || []) {
        const e = entries.get(id.toLowerCase());
        if (!e) continue;
        x.rows.push(e);
        e.home ||= { shaper: s.id, slot: a.slot, name: a.name, icon: a.icon };
      }
      let t = o.tabs.find(t => t.slot === a.slot);
      if (!t) o.tabs.push(t = { slot: a.slot, icon: a.icon, forms: [] });
      t.forms.push(x);
      return x;
    });
    return o;
  });
  cat = { raw: c, entries, scripts, shapers, byId: new Map(shapers.map(s => [s.id, s])), limits: c.limits || {}, items: c.items || [], itemStats: c.itemStats || [] };
  return cat;
}
export const shaper = id => cat?.byId.get(id);
export const entry = (script, field) => cat?.entries.get(low(String(script), String(field)));
