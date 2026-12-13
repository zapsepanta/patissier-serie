// Render an episode's frames with headless Chrome (WebGL via SwiftShader), several pages in parallel.
//   node tools/render.mjs <ep_dir> [--snap 1.0,4.2] [--port 8765] [--workers 2]
// Serves the repo root itself on 127.0.0.1:<port>.
import { createRequire } from 'module';
import { mkdirSync, readFile } from 'fs';
import http from 'http';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
let chromium;
for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright', '/usr/local/lib/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch {} }
if (!chromium) throw new Error('playwright not found (npm i -g playwright)');

const args = process.argv.slice(2);
const ep = args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const port = opt('--port', '8765'), snap = opt('--snap', null);
const workers = Number(opt('--workers', Math.max(1, Math.min(4, os.cpus().length))));
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => { try { require('fs').accessSync(p); return true; } catch { return false; } });
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  readFile(p, (err, data) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); res.end(data); });
}).listen(Number(port), '127.0.0.1');
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const url = `http://127.0.0.1:${port}/engine/index.html?ep=${ep}`;

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => { console.log('PAGE ERROR:', e.message); process.exitCode = 2; });
  page.on('console', (m) => { if (m.type() === 'error') console.log('page:', m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
  return page;
}

if (snap) {
  const page = await openPage();
  mkdirSync(`${ep}/snaps`, { recursive: true });
  for (const t of snap.split(',').map(Number)) {
    await page.evaluate((t) => window.renderAt(t), t);
    await page.screenshot({ path: `${ep}/snaps/snap-${t.toFixed(2)}.png` });
  }
  await browser.close(); server.close();
  console.log('snaps written');
  process.exit(process.exitCode || 0);
}

if (args.includes('--vis')) {   // visibility check per shot -> <ep>/qa/vis.json
  const page = await openPage();
  const TL = JSON.parse(require('fs').readFileSync(`${ep}/timeline.json`, 'utf8'));
  const res = [];
  // same thresholds as qa.py vis_errors
  const need = (p) => ({ fit: 0.5, custom: 0.6, wide: 0.7, two: 0.7 })[p] ?? 0.85;
  const passes = (rows) => rows.every((r) => r.preset === 'establish' || (r.subjects.some((v) => v.vis >= need(r.preset)) && r.subjects.every((v) => v.walking || v.vis >= need(r.preset))));
  let swapped = 0;
  for (const [i, s] of TL.shots.entries()) {
    const ts = [s.t0 + 0.04, s.t0 + 0.2, (s.t0 + s.t1) / 2, s.t1 - 0.08].filter((t) => t > s.t0 && t < s.t1);
    let rows = [];
    for (const [ai, c] of (s.alts || [s.cam]).entries()) {   // auto cuts: keep the first angle that shows its subject clearly
      if (s.alts) await page.evaluate(([i, c]) => window.__setCam(i, c), [i, c]);
      rows = [];
      for (const t of ts) rows.push({ shot: i + 1, t: +t.toFixed(2), preset: c?.preset, subjects: await page.evaluate((t) => window.__vis(t), t) });
      if (passes(rows)) { if (ai) swapped++; s.cam = c; break; }
    }
    res.push(...rows);
  }
  if (TL.shots.some((s) => s.alts)) {   // write the chosen angles back so the frame render uses them
    for (const s of TL.shots) delete s.alts;
    require('fs').writeFileSync(`${ep}/timeline.json`, JSON.stringify(TL));
    console.log(`auto cuts: ${swapped} angle(s) swapped for a clearer one`);
  }
  mkdirSync(`${ep}/qa`, { recursive: true });
  require('fs').writeFileSync(`${ep}/qa/vis.json`, JSON.stringify(res, null, 1));
  await browser.close(); server.close();
  console.log('vis written');
  process.exit(process.exitCode || 0);
}

const FPS = 30;
const first = await openPage();
const dur = await first.evaluate(() => window.__DUR);
const N = Math.round(dur * FPS);
mkdirSync(`${ep}/frames`, { recursive: true });
const pages = [first];
for (let i = 1; i < workers; i++) pages.push(await openPage());
const per = Math.ceil(N / pages.length);
let done = 0;
const t0 = Date.now();
await Promise.all(pages.map(async (page, w) => {
  for (let f = w * per; f < Math.min(N, (w + 1) * per); f++) {
    await page.evaluate((t) => window.renderAt(t), f / FPS);
    await page.screenshot({ path: `${ep}/frames/f${String(f).padStart(5, '0')}.png` });   // lossless: JPEG halved the colour resolution before the encode halved it again
    if (++done % 150 === 0) console.log(`${done}/${N} frames, ${((Date.now() - t0) / done).toFixed(0)} ms/frame`);
  }
}));
await browser.close(); server.close();
console.log(`done: ${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
