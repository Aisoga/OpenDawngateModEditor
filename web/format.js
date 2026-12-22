// Numbers as the game shows them and as mod.json holds them. Shown = value x the catalog's factor.

// the compiler keeps every number as a float32: two that become the same one are the same number
export const same = (a, b) => Math.fround(a) === Math.fround(b);
export const sameAll = (a, b) => a.length === b.length && a.every((x, i) => same(x, b[i]));

// text writes a shown number: two decimals, more for a small one that would lose its value
export function text(v) {
  const a = Math.abs(v);
  return String(+v.toFixed(a >= 1 || a === 0 ? 2 : a >= 0.1 ? 3 : 4));
}

// shown is an entry's value as a player knows it. A distance or a speed (factor 34)
// is whole in the game; a total that the game adds up
// from ticks (21.67 three times) is whole there too, so it isn't shown as 65.01.
export function shown(entry, value) {
  const f = entry.factor || 1, v = value * f;
  if (Math.abs(f) === 1 || Math.abs(f) === 100) return v;
  const whole = Math.round(Math.fround(value) * f); // of the number the game has: a typed 940.5 is 940.4999 there
  return f === 34 || Math.abs(v - whole) <= Math.abs(v) * 0.001 ? whole : v;
}
export const write = (entry, value) => text(shown(entry, value));

// stored is the number for mod.json behind a typed one. known: values the box stands for already (the saved one, the
// normal game's); when what is typed is how one of them is shown, it is that one with all its digits.
export function stored(entry, typed, known) {
  for (const k of known) if (k != null && write(entry, k) === text(typed)) return k;
  return +(typed / (entry.factor || 1)).toPrecision(12) || 0;
}

// read takes a typed text, with a point or a comma ("": null)
export function read(s) {
  const t = String(s).trim().replace(",", ".").replace(/%$/, "").trim();
  const v = /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? parseFloat(t) : NaN;
  return Number.isFinite(v) ? v : null; // hundreds of digits are no number a file can hold
}

export const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

const UNITS = { s: "seconds", m: "metres", "m/s": "metres a second", "\u00b0": "degrees" };
export const unitWords = u => UNITS[u] || (u && u !== "%" ? u : "");
export const unitTail = u => !u ? "" : u === "%" ? "%" : " " + u;
