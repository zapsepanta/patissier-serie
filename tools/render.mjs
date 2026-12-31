// Draws an episode with headless Chrome (WebGL in software) and pipes the frames straight into ffmpeg, two halves at the same time.
//   node tools/render.mjs episodes/025 out.mp4            the whole picture (no sound)
//   node tools/render.mjs episodes/025 --snap 0.1,3.2     stills -> episodes/025/snaps/   ("cuts" = first and last moment of every cut)
//   node tools/render.mjs episodes/025 --check            is everybody the camera is on really visible? -> episodes/025/qa/check.json
import { createRequire } from 'module';
import { mkdirSync, readFile, readFileSync, writeFileSync, renameSync, rmSync } from 'fs';
import { spawn, execFileSync } from 'child_process';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
let chromium; for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright', '/usr/local/lib/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch {} }
if (!chromium) throw new Error('playwright not found (npm i -g playwright)');
const args = process.argv.slice(2), ep = args[0], opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.otf': 'font/otf' };
const server = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT + path.sep)) { r.writeHead(403); return r.end(); } readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => { try { require('fs').accessSync(p); return true; } catch { return false; } });
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const stop = async (code) => { await browser.close(); server.close(); process.exit(code); };
async function open() {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } }); page.on('pageerror', (e) => console.log('PAGE ERROR:', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/engine/${(JSON.parse(readFileSync(`${ep}/timeline.json`)).format || "stadt") === "stadt" ? "index" : "nacht"}.html?ep=${ep}`); await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
  const e = await page.evaluate(() => window.__error); if (e) { console.log('ERROR:', e); await stop(1); } return page;
}
const first = await open(), TL = await first.evaluate(() => window.__TL), FPS = TL.fps, N = Math.round(TL.dur * FPS);
const edge = (s) => [s.t0 + 0.03, s.t1 - 0.05];
if (opt('--snap')) {
  const v = opt('--snap'), ts = v === 'cuts' ? TL.shots.flatMap(edge) : v === 'mid' ? TL.shots.map((s) => s.t0 + (s.t1 - s.t0) * 0.62) : v.split(',').map(Number); rmSync(`${ep}/snaps`, { recursive: true, force: true }); mkdirSync(`${ep}/snaps`, { recursive: true });
  for (const t of ts) writeFileSync(`${ep}/snaps/${t.toFixed(2).padStart(5, '0')}.jpg`, Buffer.from(await first.evaluate((t) => window.jpegAt(t, 0.9), t), 'base64')); console.log(ts.length, 'stills'); await stop(0);
}
if (args.includes('--check')) { const r = await first.evaluate((ts) => window.check(ts), TL.shots.flatMap((s) => [...edge(s), (s.t0 + s.t1) / 2])); mkdirSync(`${ep}/qa`, { recursive: true }); writeFileSync(`${ep}/qa/check.json`, JSON.stringify(r)); r.forEach((b) => console.log(`${b.t.toFixed(2)}s ${b.id}: ${b.why}`)); await stop(0); }
const dst = args[1], pages = [first, await open()], per = Math.ceil(N / 2), t0 = Date.now(); let done = 0;
const parts = await Promise.all(pages.map(async (page, w) => {
  const f = `${dst}.${w}.mp4`, ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-profile:v', 'high', '-level', '4.2', '-maxrate', '20M', '-bufsize', '40M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', f], { stdio: ['pipe', 'inherit', 'inherit'] });
  const end = new Promise((ok, no) => ff.on('close', (c) => c ? no(new Error('ffmpeg ' + c)) : ok()));
  for (let i = w * per; i < Math.min(N, (w + 1) * per); i++) { const b = Buffer.from(await page.evaluate((t) => window.jpegAt(t), (i + 0.5) / FPS), 'base64'); if (!ff.stdin.write(b)) await new Promise((ok) => ff.stdin.once('drain', ok)); if (++done % 150 === 0) console.log(`${done}/${N} frames, ${((Date.now() - t0) / done).toFixed(0)} ms each`); }
  ff.stdin.end(); await end; return f;
}));
writeFileSync(`${dst}.txt`, parts.map((f) => `file '${path.resolve(f)}'`).join('\n')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dst}.txt`, '-c', 'copy', `${dst}.tmp.mp4`]); renameSync(`${dst}.tmp.mp4`, dst); [...parts, `${dst}.txt`].forEach((f) => rmSync(f)); console.log(`${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`); await stop(0);
