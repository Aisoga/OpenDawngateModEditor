// What stands beside a mod's mod.json, and the maps this PC has (GET /api/folder/{id}). Read when a screen shows it.
import { call, at } from "./api.js";
import { mod } from "./store.js";

export const folder = { id: "", maps: [], own: [], card: "", there: false };
export async function readFolder(then) {
  const id = mod.id;
  if (folder.id !== id) Object.assign(folder, { id, maps: [], own: [], card: "", there: false });
  try {
    const r = await call(at("folder", id));
    if (folder.id === id) Object.assign(folder, { maps: r.maps || [], own: r.own || [], card: r.card || "", there: true });
  } catch { /* the page's own line says that nothing answers */ }
  if (folder.id === id && mod.id === id) then();
}
