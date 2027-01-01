// Plays <ep>/timeline.json: window.renderAt(t) draws one finished frame (3D + captions) into #out.
import { THREE, clamp, lerp, smooth, out, back, rng, hash, tex, group, put, mat, box } from './core.js';
import { ART, Person, piece, coin } from './people.js';
import { place, PROPS } from './sets.js';

const W = 1080, H = 1920, EP = new URLSearchParams(location.search).get('ep'), J = (p) => fetch(p).then((r) => { if (!r.ok) throw new Error('missing ' + p); return r.json(); });
const IMG = (p) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + p)); i.src = p; });
const cv = document.getElementById('out'), G = cv.getContext('2d', { alpha: false });
const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
gl.setSize(W, H, false); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 220);
const hemi = new THREE.HemisphereLight('#ffffff', '#c9b8a8', 1.8), sun = new THREE.DirectionalLight('#ffffff', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 60 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(hemi, sun, sun.target);
let TL, CAST, POP = [];
const places = {}, people = {}, props = {}, live = group(); scene.add(live);
const words = [];   // every spoken word with its time: coins, counter, captions

const fitOf = (who, fit) => {
  const o = TL.outfits[who]; if (!o) throw new Error(`no outfit for "${who}" in episode.json`); const f = o[fit || Object.keys(o)[0]]; if (!f) throw new Error(`no fit "${fit}" for "${who}"`);
  const one = (x) => Array.isArray(x) ? piece(...x) : { kind: 'plain', c: '#888888', ...x }; return { top: one(f.top), bottom: one(f.bottom) };
};
function person(id, base, fit) { const k = id + '|' + (fit || ''); if (!people[k]) { const L = CAST[base]; if (!L) throw new Error(`"${base}" is not in cast.json`); people[k] = new Person(L.look, fitOf(base, fit)); live.add(people[k].g); } return people[k]; }
const merge = (a = {}, b = {}) => { const o = { ...a }; for (const k in b) if (b[k] === null) delete o[k]; else o[k] = { ...(a[k] || {}), ...b[k] }; return o; };

const SIZE = { eyes: 2.1, face: 3.5, bust: 4.7, half: 5.9, body: 8.4, wide: 12.5 };
function camera(c, S, P, k, t) {   // cam: {on, size, az:[from,to], el, dist, up, side, fov, roll}
  const C = c.cam || {}, two = (v, d) => v == null ? [d, d] : Array.isArray(v) ? v : [v, v], mix = (v, d) => { const q = two(v, d); return lerp(q[0], q[1], C.ease === 'out' ? out(k) : C.ease === 'in' ? k * k : k); };
  const on = C.on ?? Object.keys(P)[0], size = C.size || 'bust', ids = Array.isArray(on) && typeof on[0] === 'string' ? on : typeof on === 'string' ? [on] : null; let tgt = new THREE.Vector3(), rot = 0, dist = SIZE[size];
  if (ids) {
    for (const id of ids) { if (!P[id]) throw new Error(`cut at ${c.t0}s: camera on "${id}", but nobody by that name is in the cut`); const h = P[id].point('head'), b = P[id].g.position; tgt.add(new THREE.Vector3(lerp(b.x, h.x, 0.7), h.y, lerp(b.z, h.z, 0.7))); }
    tgt.multiplyScalar(1 / ids.length); rot = ids.length === 1 ? P[ids[0]].g.rotation.y : 0; if (ids.length > 1) dist += Math.max(...ids.map((i) => P[i].g.position.distanceTo(P[ids[0]].g.position))) * 1.55;
  } else tgt.set(...on);
  if (C.abs) rot = 0; const az = rot + mix(C.az, 0) * Math.PI / 180, el = mix(C.el, 6) * Math.PI / 180, d = dist * mix(C.dist, 1);
  // put the head where the size wants it, but always with its hair below the counter and labels
  if (ids) { const ppu = H / (2 * d * Math.tan(mix(C.fov, 38) * Math.PI / 360)), top = TL.hook && c.t0 < TL.hook.t1 ? 470 : TL.next && c.t1 > TL.dur - TL.next.dur + 0.1 ? 500 : TL.meter ? 310 : 200, hat = ids.some((i) => /tophat|santa|police/.test(P[i].state?.hat ?? P[i].L.hat ?? '')) ? 0.42 : 0; tgt.y -= (H / 2 - 170 - Math.max({ eyes: 800, face: 760, bust: 640, half: 560, body: 450, wide: 520 }[size], top + (0.72 + hat) * Math.max(...ids.map((i) => P[i].g.scale.y)) * ppu)) / ppu; }
  tgt.y += mix(C.up, 0); tgt.x += Math.cos(az) * mix(C.side, 0); tgt.z -= Math.sin(az) * mix(C.side, 0);
  const sh = (c.shake || 0) * 0.09, n = (f) => Math.sin(t * f) * Math.sin(t * f * 0.37 + 1); const hand = 0.012;
  cam.fov = mix(C.fov, 38); cam.setViewOffset(W, H, 0, 170, W, H);   // the stage is the band between counter and captions
  cam.updateProjectionMatrix(); cam.position.set(tgt.x + Math.sin(az) * Math.cos(el) * d + n(41) * sh + n(1.7) * hand, Math.max(0.18, tgt.y + Math.sin(el) * d + n(47) * sh + n(1.3) * hand), tgt.z + Math.cos(az) * Math.cos(el) * d);
  cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.rotateZ(mix(C.roll, 0) * Math.PI / 180); return tgt;
}

// ------------------------------------------------------------------ small effects in the scene
const coins = Array.from({ length: 40 }, () => { const c = coin(); c.visible = false; scene.add(c); return c; });
const flakes = (() => { const n = 420, I = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), mat('#ffffff', { glow: 1 }), n), r = rng(8); I.frustumCulled = false; I.userData.p = Array.from({ length: n }, () => [r() * 22 - 11, r() * 11, r() * 22 - 11, 0.8 + r() * 0.9, r() * 6]); scene.add(I); return I; })();
const labels = {};   // text over heads: always faces the camera
function label(id, text, color, s) {
  const k = text + color; if (!labels[k]) { const m = new THREE.SpriteMaterial({ map: tex(640, 200, (g, w, h) => { let f = 150; g.font = `900 ${f}px Town`; const mw = g.measureText(text).width; if (mw > w - 60) f *= (w - 60) / mw; g.font = `900 ${f}px Town`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#101014'; g.strokeText(text, w / 2, h / 2 + 6); g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 6); }), depthTest: false }); labels[k] = new THREE.Sprite(m); labels[k].renderOrder = 9; }
  const o = labels[k].clone(); o.scale.set(2.1 * s, 0.656 * s, 1); return o;
}

// ------------------------------------------------------------------ picture on top: captions, counter, cards
const FONT = (w, s) => `${w} ${s}px Town`;
function boxText(g, x, y, text, s, bg, fg, k = 1, rot = 0) { const L = text.split('\n'); g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k); g.font = FONT(900, s); const w = Math.max(...L.map((l) => g.measureText(l).width)) + s * 0.8, h = s * 1.22 * L.length + s * 0.34; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, s * 0.3); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; L.forEach((l, i) => g.fillText(l, 0, (i - (L.length - 1) / 2) * s * 1.22 + s * 0.05)); g.restore(); }
function overlay(g, t, c) {
  if (c.lines) { const r = rng(Math.floor(t * 15) + 3); g.save(); g.translate(W / 2, H * 0.44); g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 34; i++) { const a = r() * 6.283, q = 560 + r() * 330, w = 0.006 + r() * 0.014; g.beginPath(); g.moveTo(Math.cos(a) * q, Math.sin(a) * q); g.lineTo(Math.cos(a - w) * 1500, Math.sin(a - w) * 1500); g.lineTo(Math.cos(a + w) * 1500, Math.sin(a + w) * 1500); g.fill(); } g.restore(); }
  // counter
  const M = TL.meter; if (M) {
    let v, last = -9, lab = M.label, wide = ''; if (M.mode === 'words') { v = 0; for (const w of words) if (w.who === 'ich' && t >= w.t) { v++; last = w.t; } } else { v = M.start || 0; for (const s of TL.shots) { if (t < s.t0) break; lab = s.meterLabel ?? lab; if (s.meter == null) continue; const [a, b] = [].concat(s.meter, s.meter); if (a !== v) last = s.t0; v = Math.round(lerp(a, b, smooth((t - s.t0) / (s.t1 - s.t0) * 1.4))); wide = a !== b && v !== b ? String(Math.max(a, b)) : ''; } }   // [from, to] runs in step with "grow"
    const p = 1 + 0.16 * Math.max(0, 1 - (t - last) / 0.14), hot = M.max && v >= M.max, txt = `${M.pre || ''}${v}${M.unit || ''}`; g.save(); g.translate(W / 2, 214 + 150 * (TL.hook ? 1 - smooth((t - TL.hook.t1 + 0.1) / 0.2) : 0)); g.scale(0.86, 0.86); g.font = FONT(700, 34); const lw = g.measureText(lab).width; g.font = FONT(900, 104); const bw = Math.max(lw + 70, g.measureText(wide ? wide + (M.unit || '') : txt).width + 110);
    g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 26; g.shadowOffsetY = 8; g.fillStyle = 'rgba(16,17,22,.92)'; g.beginPath(); g.roundRect(-bw / 2, -92, bw, 184, 34); g.fill(); g.shadowColor = 'transparent'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#b9bdc8'; g.font = FONT(700, 34); g.fillText(lab, 0, -56); g.scale(p, p); g.fillStyle = hot ? '#ffd23f' : M.color || '#ff4d4d'; g.font = FONT(900, 104); g.fillText(txt, 0, 26); g.restore();
  }
  const h = TL.hook; if (h && t < h.t1) boxText(g, W / 2, M ? 205 : 250, h.text, M ? 66 : 74, '#ffffff', '#0d0d10', 1 - 0.7 * smooth((t - h.t1 + 0.14) / 0.14));
  // one word at a time
  const i = words.findIndex((w, k) => t >= w.t && t < (words[k + 1] && words[k + 1].t - w.e < 0.5 ? words[k + 1].t : w.e + 0.12)); if (i >= 0) {
    const w = words[i], q = clamp((t - w.t) / 0.1), s = 0.72 + 0.28 * back(q), x = W / 2, y = c.capY || 1335; let f = 138; g.save(); g.translate(x, y); g.scale(s, s); const T = w.w.toUpperCase().replace(/[„“"]/g, ''); g.font = FONT(900, f); const mw = g.measureText(T).width; if (mw > 900) { f *= 900 / mw; g.font = FONT(900, f); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = f * 0.24; g.strokeStyle = '#08080a'; g.strokeText(T, 0, 0); const key = w.w.replace(/[^\wäöüßÄÖÜ€]/g, '').toLowerCase(); g.fillStyle = w.who !== 'ich' ? CAST[w.who]?.color || '#ff9ad1' : (TL.gold || []).includes(key) ? '#ffd23f' : '#ffffff'; g.fillText(T, 0, 0); g.restore();
  }
  for (const p of POP) if (t >= p.t0 && t < p.t1) {   // the real piece from the shop
    const a = back((t - p.t0) / 0.22) * (1 - smooth((t - p.t1 + 0.16) / 0.16)), n = p.imgs.length, w = 150 + n * 210, x = W - w - 48, y = 470; g.save(); g.translate(x + w / 2 + (1 - Math.min(1, a)) * 620, y + 210); g.rotate((1 - a) * 0.12 + 0.012); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 34; g.shadowOffsetY = 12; g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-w / 2, -210, w, 420, 34); g.fill(); g.shadowColor = 'transparent';
    p.imgs.forEach((im, j) => { const s = Math.min(240 / im.width, 232 / im.height), cx = (j - (n - 1) / 2) * 230; g.drawImage(im, cx - im.width * s / 2, -72 - im.height * s / 2, im.width * s, im.height * s); }); g.fillStyle = '#0d0d10'; g.textAlign = 'center'; g.textBaseline = 'middle'; const fit = (T, y, w0, f, c) => { g.font = FONT(w0, f); const m = g.measureText(T).width; if (m > w - 44) g.font = FONT(w0, f * (w - 44) / m); g.fillStyle = c; g.fillText(T, 0, y); }; fit(p.name, 82, 900, 34, '#0d0d10'); fit(p.color, 122, 700, 28, '#6a6e78'); fit('patissierclo.com', 170, 900, 32, '#0d0d10'); g.restore();
  }
  if (c.tag) boxText(g, W * 0.46, 1492, c.tag[0], 62, c.tag[1] || '#ffd23f', '#0d0d10', back((t - c.t0) / 0.14));
  const nx = TL.next; if (nx && t > TL.dur - nx.dur) boxText(g, W / 2, M ? 385 : 250, nx.text, 66, '#ffd23f', '#0d0d10', back((t - TL.dur + nx.dur) / 0.2));
}

// ------------------------------------------------------------------ one frame
function setup(t) {
  const i = Math.max(0, TL.shots.findIndex((s) => t < s.t1)), c = TL.shots[t >= TL.dur ? TL.shots.length - 1 : i], S = TL.scenes[c.s]; if (!S) throw new Error(`cut at ${c.t0}s: no scene "${c.s}"`);
  const k = clamp((t - c.t0) / (c.t1 - c.t0)), lt = t - c.t0, o = { ...(S.opts || {}), ...(c.opts || {}) }, key = S.set + JSON.stringify(o); if (!places[key]) { places[key] = place(S.set, o); scene.add(places[key].g); }
  const Q = places[key]; for (const q in places) places[q].g.visible = q === key;
  for (const q in people) people[q].g.visible = false; const P = {}, who = merge(S.who, c.who);
  for (const id in who) {
    const s = { id, ...who[id] }, L = TL.lines.find((l) => t >= l.t0 && t < l.t1 && l.who === (s.as || id)); let m = 0;
    if (L && (c.talk === id || (c.talk == null && L.who !== 'ich'))) { const e = L.env[Math.min(L.env.length - 1, Math.floor((t - L.t0) * TL.fps))] || 0; m = e < 0.16 ? 0 : e < 0.42 ? 1 : e < 0.72 ? 2 : 3; }
    const p = person(id, s.as || id, s.fit); p.g.visible = lt >= (s.show || 0); p.pose(s, lt, t, k, m); p.state = s; P[id] = p;
  }
  for (const id in P) { const r = P[id].state.ride; if (!r) continue; const o = P[r.on]; if (!o) throw new Error(`cut at ${c.t0}s: "${id}" rides on "${r.on}", who is not in the cut`); o.g.updateMatrixWorld(true); const q = out(clamp(lt / (r.in || 0.01))), a = r.at, b = r.from || a; P[id].g.position.copy(o.tor.localToWorld(new THREE.Vector3(...a.map((v, i) => lerp(b[i], v, q))))); P[id].g.rotation.y += o.g.rotation.y; }   // sits in somebody's open hood
  for (const n in props) props[n].visible = false;
  for (const [n, p] of [...(S.props || []), ...(c.props || [])].entries()) { const kk = n + JSON.stringify(p); if (!props[kk]) { if (!PROPS[p.prop]) throw new Error(`unknown prop "${p.prop}" (have: ${Object.keys(PROPS).join(', ')})`); props[kk] = PROPS[p.prop](p); live.add(props[kk]); } const q = props[kk], a = p.at || [0, 0, 0], b = p.to || a; q.visible = true; q.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k) + (p.bob ? Math.sin(t * 5) * p.bob : 0) + (p.fall ? 6 * (1 - clamp(lt / p.fall)) : 0), lerp(a[2], b[2], k)); q.rotation.set((p.pitch || 0) + (p.tumble || 0) * lt, (p.rot || 0) * Math.PI / 180 + (p.spin || 0) * t, 0); q.scale.setScalar((p.scale || 1) * (p.pop ? Math.max(0.001, back(lt / 0.25)) : 1)); q.userData.tick?.(lt); }
  const tgt = camera(c, S, P, k, t);
  return { c, S, Q, P, k, lt, tgt, o };
}
window.renderAt = (t) => {
  const { c, Q, P, lt, tgt, o } = setup(t);
  gl.setClearColor(Q.sky[1]); scene.background = Q.bg ||= tex(4, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, Q.sky[0]); l.addColorStop(0.62, Q.sky[1]); g.fillStyle = l; g.fillRect(0, 0, w, h); }); scene.fog = Q.room ? null : (Q.fogo ||= new THREE.Fog(Q.sky[1], 26, 78));
  hemi.intensity = Q.amb; sun.intensity = Q.power; sun.color.set(Q.tint); sun.position.set(tgt.x + Q.sun[0], Q.sun[1] + 3, tgt.z + Q.sun[2]); sun.target.position.set(tgt.x, 0, tgt.z);
  // coins: one leaves the mouth with every word of the person named in the cut
  let n = 0; for (const q of coins) q.visible = false;
  if (c.coins) for (const id of [].concat(c.coins)) { const src = P[id]?.state.as || id; for (const w of [...(c.pre ? [0.08, 0.24, 0.42].map((d) => ({ who: src, t: c.t0 - d })) : []), ...words]) { const a = t - w.t; if (w.who !== src && !(c.coinsAll)) continue; if (a < 0 || a > 1.1 || n >= coins.length || w.t < c.t0 - 0.35) continue; const p = P[id].point('mouth'), dir = P[id].g.rotation.y, r = rng(hash(w.t)), sp = 0.25 + r() * 0.4, sx = (r() < 0.5 ? -1 : 1) * (1.5 + r() * 1.5), q = coins[n++]; q.visible = true; q.position.set(p.x + Math.sin(dir) * sp * a + Math.cos(dir) * sx * a, Math.max(0.1, p.y + (1.1 + r() * 0.9) * a - 5.6 * a * a), p.z + Math.cos(dir) * sp * a - Math.sin(dir) * sx * a); q.rotation.set(a * 9 + r() * 6, a * 7, 0); q.scale.setScalar(1.05 * Math.min(1, a * 14 + 0.3)); } }
  flakes.visible = !!o.snow && !Q.room; if (flakes.visible) { const M = new THREE.Matrix4(), ax = tgt.clone().sub(cam.position), D = ax.length(), fl = new THREE.Vector3(); ax.normalize(); flakes.userData.p.forEach(([x, y, z, v, q], i) => { const fx = tgt.x + x + Math.sin(t * 0.9 + q) * 0.4, fy = ((y - t * v) % 11 + 11) % 11, fz = tgt.z + z, q0 = fl.set(fx, fy, fz).sub(cam.position).length(), near = q0 < 3.2 || (q0 < D + 0.6 && fl.dot(ax) > q0 * 0.978); /* and none in front of a face */ M.makeTranslation(fx, near ? -9 : fy, fz); flakes.setMatrixAt(i, M); }); flakes.instanceMatrix.needsUpdate = true; }
  const tmp = []; for (const id in P) { const s = P[id].state; if (s.over) { const l = label(id, s.over, s.overColor || '#ffffff', s.overSize || 1), h = P[id].point('head'); l.position.set(h.x, h.y + 1.05 + ((s.hat ?? P[id].L.hat) === 'tophat' ? 0.62 : 0) + Math.sin(t * 4) * 0.04, h.z); scene.add(l); tmp.push(l); } }
  gl.render(scene, cam); tmp.forEach((l) => scene.remove(l));
  const z = 1 + (c.punch ?? 0.035) * (1 - out(lt / 0.16)) + (c.zoom || 0) * smooth(lt / (c.t1 - c.t0)); G.fillStyle = '#000'; G.fillRect(0, 0, W, H);
  if (c.trans === 'whip' && lt < 0.14) { const a = 1 - lt / 0.14, d = c.dir || 1; G.drawImage(gl.domElement, 0, 0, W, H); for (let i = 0; i < 9; i++) { G.globalAlpha = 1 / (i + 2); G.drawImage(gl.domElement, -d * a * 700 + d * i * a * 46 - 200, -120, W + 400, H + 240); } G.globalAlpha = 1; } else G.drawImage(gl.domElement, W / 2 - W * z / 2, H / 2 - H * z / 2, W * z, H * z);
  const v = G.createRadialGradient(W / 2, H * 0.46, 620, W / 2, H * 0.46, 1250); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,8,30,.30)'); G.fillStyle = v; G.fillRect(0, 0, W, H);
  if (c.gray) { G.globalCompositeOperation = 'saturation'; G.fillStyle = '#000'; G.globalAlpha = c.gray === true ? 1 : c.gray; G.fillRect(0, 0, W, H); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; }
  if (c.trans === 'flash' && lt < 0.14) { G.fillStyle = `rgba(255,255,255,${0.85 * (1 - lt / 0.14)})`; G.fillRect(0, 0, W, H); }
  overlay(G, t, c);
};
window.jpegAt = (t, q = 0.95) => { window.renderAt(t); return cv.toDataURL('image/jpeg', q).slice(23); };
// is everybody the camera is on really in the picture and not behind something?  -> [{t, id, why}]
window.check = (ts) => { const bad = [], ray = new THREE.Raycaster(); for (const t of ts) { const { c, Q, P } = setup(t); scene.updateMatrixWorld(true); cam.updateMatrixWorld(); const on = c.cam?.on ?? Object.keys(P)[0], ids = typeof on === 'string' ? [on] : Array.isArray(on) && typeof on[0] === 'string' ? on : []; for (const id of ids) { if (c.back) continue; const h = P[id].point('head'), s = h.clone().project(cam); if (Math.abs(s.x) > 0.97 || Math.abs(s.y) > 0.97 || s.z > 1) { bad.push({ t, id, why: 'head outside the picture' }); continue; } const d = h.clone().sub(cam.position); ray.set(cam.position, d.clone().normalize()); ray.far = d.length() - 0.75; const others = [Q.g, ...live.children.filter((o) => o.visible && o !== P[id].g)], hit = ray.intersectObjects(others, true).find((x) => x.object.visible && x.object.isMesh); if (hit) bad.push({ t, id, why: 'something stands in front of the head' }); } } return bad; };

(async () => {
  const [tl, cast, colors, p, script, khaki, gray] = await Promise.all([J(`/${EP}/timeline.json`), J('/cast.json'), J('/assets/art/colors.json'), IMG('/assets/art/p.png'), IMG('/assets/art/script.png'), IMG('/assets/art/camo-khaki.jpg'), IMG('/assets/art/camo-gray.jpg')]); TL = tl; CAST = cast; Object.assign(ART, { colors, p, script, 'camo-khaki': khaki, 'camo-gray': gray });
  await Promise.all([document.fonts.load('900 40px Town', 'Aä€'), document.fonts.load('700 40px Town', 'Aä€')]);
  for (const l of TL.lines) for (const w of l.words) words.push({ w: w[0], t: w[1], e: w[2], who: l.who }); words.sort((a, b) => a.t - b.t);
  POP = await Promise.all(TL.popups.map(async (q) => ({ ...q, imgs: await Promise.all(q.pics.map((u) => IMG('/' + u))) })));
  window.__TL = TL; window.__ready = true;
})().catch((e) => { window.__error = e.message; });
