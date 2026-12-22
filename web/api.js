// The calls of the backend (DEVELOPING.md "The page's API"). A refusal is thrown as a Refusal with its code and a
// sentence; no answer at all, or none in time, as one with the code "silent", and `silent` stays true until something
// answers again.
export class Refusal extends Error {
  constructor(code, message, status) { super(message); this.code = code; this.status = status; }
}
let send = (path, body) => window.modWindow.api(path, body);
export function setBackend(fn) { send = fn; } // the self-tests' own

// at makes a call's path: every name in it is encoded here, so a folder "a#b" is never taken for the mod "a"
export const at = (...parts) => "/api/" + parts.map(encodeURIComponent).join("/");
// canOpen says whether a mod's folder has a name that a mod can have: the calls refuse any other
export const canOpen = id => /^[a-z0-9_]{2,24}$/.test(id);

export let silent = false;
const hears = [];
export const onSilence = fn => hears.push(fn);
function mark(on) { if (silent !== on) { silent = on; hears.forEach(f => f()); } }

// How long a call may take, in ms. quick: what the backend answers from its own files, in some ms. long: what may wait
// for the compiler, whose start and answer have two minutes each in the backend. The state is asked all the time, so when
// that gets no answer the long calls from before it give up with it: a save doesn't wait four minutes for a dead launcher.
export const limits = { quick: 15e3, long: 250e3 };
const QUICK = /^\/api\/(state$|test$|test-stop$|mod\/|folder\/|draft\/[^/]+(\/drop)?$)/;
let count = 0;
const waiting = new Map(); // the long calls under way: their number -> give up

// ended() runs when the call is really over, also one that was given up before
function answered(path, body, ended) {
  return new Promise((ok, no) => {
    const n = ++count, long = !QUICK.test(path);
    const stop = () => { clearTimeout(timer); waiting.delete(n); };
    const late = () => { stop(); no(new Error("no answer in time")); };
    const timer = setTimeout(() => { late(); if (!long) for (const [i, giveUp] of [...waiting]) if (i < n) giveUp(); }, limits[long ? "long" : "quick"]);
    if (long) waiting.set(n, late);
    (async () => { const r = await send(path, body); return [r, await r.json().catch(() => null)]; })().then(ok, no).finally(() => { stop(); ended?.(); });
  });
}
export async function call(path, body, ended) {
  let r, v;
  try { [r, v] = await answered(path, body, ended); } catch { mark(true); throw new Refusal("silent", "The launcher doesn't answer.", 0); }
  mark(false);
  if (!r.ok) throw Object.assign(new Refusal(v?.code || "refused", v?.error || "The launcher refused that. Open the mod editor from the launcher again.", r.status), { finding: v?.finding });
  return v;
}
