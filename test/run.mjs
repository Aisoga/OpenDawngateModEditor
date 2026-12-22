// Runs the page's self-tests (web/selftest) in headless Edge: node test/run.mjs [name...] (ALL=1: a failed one's passed lines too). A small server of its own
// gives the page's files; the self-tests bring their own backend. Exit 1 when one fails. PORT=<n> runs them in a page that
// is open already, such as the editor's own window built with the browser argument --remote-debugging-port=<n>.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { edge, attach } from "./edge.mjs";

const web = join(fileURLToPath(import.meta.url), "../../web");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".ttf": "font/ttf" };
// the same rules as the real page server's, so an inline style or script fails here too
const POLICY = "default-src 'self'; img-src 'self' data:; style-src 'self'; font-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'";
const server = createServer(async (q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/^[\\/]+/, "") || "index.html";
  try {
    if (p.startsWith("..") || !TYPES[extname(p)]) throw new Error(p);
    const b = await readFile(join(web, p));
    r.writeHead(200, { "Content-Type": TYPES[extname(p)], "Content-Security-Policy": POLICY, "Cache-Control": "no-store" }).end(b);
  } catch { r.writeHead(404).end(); }
});
await new Promise(ok => server.listen(0, "127.0.0.1", ok));
const page = process.env.PORT ? await attach(process.env.PORT) : await edge();
const base = (process.env.PORT ? await page.eval("location.origin") : `http://127.0.0.1:${server.address().port}`) + "/?selftest=";
let bad = 0;
try {
  await page.open(base + "list");
  const names = process.argv.length > 2 ? process.argv.slice(2) : (await page.until("document.querySelector('#selftest')?.textContent")).split("\n");
  for (const n of names) {
    page.errors.length = 0;
    await page.open(base + n);
    let state = "failed", text = "";
    try { state = await page.until("document.body.dataset.selftest", 60000); text = await page.eval("document.querySelector('#selftest').textContent"); } catch (e) { text = "FAIL " + e.message; }
    const lines = text.split("\n"), fails = (process.env.ALL ? lines : lines.filter(l => !l.startsWith("ok "))).concat(page.errors.map(e => "FAIL in the console: " + e));
    if (state !== "passed" || page.errors.length) { bad++; console.log(`${n}: FAILED\n  ${fails.join("\n  ")}`); } else console.log(`${n}: passed (${lines.length})`);
  }
} finally { await (page.end || page.close)(); server.close(); }
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
