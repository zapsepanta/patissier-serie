// Plays a timeline.json: sets, characters, camera presets, overlays. Stateless per frame: renderAt(t).
import { THREE, RW, RH, V, clamp, smooth, lerp, renderer } from './core.js';
import { makeChar, poseChar } from './chars.js';
import { SETS } from './sets.js';

const q = new URLSearchParams(location.search);
const EP = q.get('ep') || 'episodes/001';
await Promise.all(['700 40px Inter', '800 40px InterTight', '700 40px Pixel', '20px Script'].map((f) => document.fonts.load(f)));
const TL = await (await fetch(`/${EP}/timeline.json`)).json();
const CAST = await (await fetch('/cast.json')).json();
const FPS = TL.fps || 30;
window.__DUR = TL.dur;

// ---------------------------------------------------------------- build
const sets = {};
for (const sh of TL.shots) if (!sets[sh.set]) { if (!SETS[sh.set]) throw new Error('unknown set ' + sh.set); sets[sh.set] = SETS[sh.set](); }
const chars = {};
for (const id of new Set(TL.shots.flatMap((s) => Object.keys(s.actors || {})))) {
  if (!CAST[id]) throw new Error('unknown character ' + id);
  chars[id] = await makeChar(id, CAST[id], TL.cast?.[id]?.outfit, `/${EP}/`);
}
const cam = new THREE.PerspectiveCamera(50, RW / RH, 0.05, 250);

// ---------------------------------------------------------------- helpers
const shotAt = (t) => { for (const s of TL.shots) if (t >= s.t0 && t < s.t1) return s; return TL.shots[TL.shots.length - 1]; };
function talkOf(id, t) {
  for (const L of TL.lines) if (!L.vo && L.who === id && t >= L.t0 && t < L.t1) { const i = Math.floor((t - L.t0) * FPS); return L.env[clamp(i, 0, L.env.length - 1)] || 0; }
  return 0;
}
const FILM = TL.style === 'film';   // gangster film: hard side light, dark rooms, freeze frames with a name, place cards, quiet subtitles
const STORY = TL.style === 'story';   // narrated episode: one-word captions, goal counter, speed lines on every bam
document.body.classList.toggle('story', STORY); document.body.classList.toggle('film', FILM);
const speakerAt = (t, shot) => { let best = null; for (const L of TL.lines) if (!L.vo && L.t0 - 0.25 <= t && L.t0 >= shot.t0 - (shot.off || 0) - 0.01 && L.t0 < shot.t1) best = L; return best && t < best.t1 + 1.2 ? best.who : null; };
const markOf = (set, name) => { const m = set.marks[name]; if (!m) throw new Error(`mark ${name} missing`); return m; };
const facing = (ry) => V(Math.sin(ry), 0, Math.cos(ry));

// actor placement for this frame
function place(id, A, shot, set, t) {
  const C = chars[id], st = t - shot.t0 + (shot.off || 0), m = markOf(set, A.at);   // off: auto sub-shot keeps the original staging clock
  let x = m.x, z = m.z, ry = A.ry ?? m.ry, y = m.y || 0, walk = null;
  if (A.to) {
    const m2 = markOf(set, A.to), [w0, w1] = A.walk || [0.2, 2.0];
    const k = smooth(w0, w1, st), dx = m2.x - m.x, dz = m2.z - m.z, dist = Math.hypot(dx, dz);
    x = lerp(m.x, m2.x, k); z = lerp(m.z, m2.z, k); y = lerp(m.y || 0, m2.y || 0, k);
    const moving = st > w0 && st < w1, dir = Math.atan2(dx, dz);
    const endRy = A.ry ?? m2.ry;
    ry = st <= w0 ? lerp(m.ry, dir, smooth(w0 - 0.3, w0, st)) : st < w1 ? dir : lerp(dir, endRy, smooth(w1, w1 + 0.4, st));
    walk = { amt: moving ? Math.min(smooth(w0, w0 + 0.25, st), 1 - smooth(w1 - 0.25, w1, st)) : 0, phase: (k * dist) / 0.34 * Math.PI };
  }
  if (A.dx) { x += A.dx; } if (A.dz) { z += A.dz; }
  C.g.position.set(x, y, z); C.g.rotation.set(0, ry, 0);
  C.g.visible = !(A.enter != null && st < A.enter) && !(A.exit != null && st >= A.exit);
  C.sit = !!m.seat && !A.to; C.drop = C.sit ? 0.95 * (C.L.h || 1) - 0.5 : 0;   // seated: hips on the chair, 0.5 m up; head, camera and light follow
  return walk;
}
const headOf = (id) => { const C = chars[id]; return V(0, 1.68 * (C.L.h || 1) - C.drop, 0).add(C.g.position); };
const heldProp = (id) => { const C = chars[id]; if (!C) return null; for (const k in C.props) if (k !== 'phone' && C.props[k].visible) return C.props[k]; return null; };

// ---------------------------------------------------------------- camera presets
const cpos = V(), ctgt = V(), tmp = V();
function camFor(shot, set, t) {
  const c = shot.cam || { preset: 'wide' }, k = clamp((t - shot.t0) / Math.max(0.1, shot.t1 - shot.t0), 0, 1), st = t - shot.t0;
  const move = c.move || 'push', push = move === 'static' ? 0 : move === 'pull' ? -1 : 1;
  const hand = 0.006 * Math.sin(t * 1.3) + 0.004 * Math.sin(t * 2.7 + 1);
  let fov = 50;
  const on = c.on ? (Array.isArray(c.on) ? c.on : [c.on]) : Object.keys(shot.actors || {});
  if (c.preset === 'establish' && set.establish) { set.establish(k, cam, t); cam.updateProjectionMatrix(); return; }
  if (c.preset === 'custom') { cpos.fromArray(c.pos); ctgt.fromArray(c.look); fov = c.fov || 50; cpos.lerp(ctgt, 0.08 * k * push); }
  else {
    const A = on.filter((id) => chars[id] && chars[id].g.visible);
    const ids = A.length ? A : on.filter((id) => chars[id]);
    const ctr = V(); ids.forEach((id) => ctr.add(chars[id].g.position)); if (ids.length) ctr.divideScalar(ids.length);
    const id0 = ids[0], C0 = id0 && chars[id0], h0 = C0 ? (C0.L.h || 1) : 1;
    const fwd = C0 ? facing(C0.g.rotation.y) : V(0, 0, 1), dr = C0?.drop || 0;
    const side = (c.side ?? 0.35) + (move === 'orbit' ? 0.5 * (k - 0.5) : 0);   // swing around the subject toward the camera side; 0 = straight on
    const fromFront = (dist, y) => { tmp.copy(fwd); const s2 = fwd.z >= 0 ? 1 : -1; tmp.applyAxisAngle(V(0, 1, 0), side * s2 * 0.75); cpos.copy(C0.g.position).addScaledVector(tmp, dist); cpos.y = y; };
    switch (c.preset) {
      case 'close': fromFront(1.3 - 0.14 * k * push, 1.6 * h0 + 0.02 - dr); ctgt.copy(C0.g.position); ctgt.y = 1.6 * h0 - dr; fov = 40; break;
      case 'medium': fromFront(1.55 - 0.18 * k * push, 1.55 * h0 - dr); ctgt.copy(C0.g.position); ctgt.y = 1.45 * h0 - dr; fov = 46; break;
      case 'fit': { const up = smooth(0.05, 1.35, st); fromFront(1.75 - 0.3 * k * push, lerp(0.55, 1.4, up) * h0); ctgt.copy(C0.g.position); ctgt.y = lerp(0.35, 1.52, up) * h0; fov = 54; break; }   // ends with the face below the outfit popup
      case 'low': fromFront(1.4 - 0.15 * k * push, dr ? 0.9 : 0.5); ctgt.copy(C0.g.position); ctgt.y = 1.45 * h0 - dr; fov = 52; break;
      case 'insert': {   // aim at the held prop, from the side it is held on, so no arm or body fills the frame
        const p = heldProp(id0);
        if (p) {
          const tp = p.getWorldPosition(V()), loc = p.position.x, left = V(fwd.z, 0, -fwd.x);
          const dir = fwd.clone().addScaledVector(left, c.side ?? Math.sign(loc || 1) * 0.75).normalize();
          ctgt.copy(tp); cpos.copy(tp).addScaledVector(dir, 0.62 - 0.08 * k * push); cpos.y = tp.y + (c.up ?? 0.2); fov = 42;
        } else { fromFront(0.75, 1.15 * h0 - dr); ctgt.copy(C0.g.position).addScaledVector(fwd, 0.3); ctgt.y = 1.05 * h0 - dr; fov = 44; }
        break;
      }
      case 'ots': {
        const B = chars[c.from], a = headOf(id0), b = headOf(c.from), d = tmp.subVectors(a, b).setY(0).normalize(), r = V(d.z, 0, -d.x);
        cpos.copy(b).addScaledVector(d, -0.55).addScaledVector(r, (c.side ?? 1) * 0.3); cpos.y = b.y + 0.02; ctgt.copy(a); ctgt.y -= 0.05; fov = Math.max(26, Math.min(42, 60 / a.distanceTo(b) * 1.0));
        cpos.lerp(ctgt, 0.06 * k * push); break;
      }
      default: {   // wide / two: frame everyone from the set's open side (+z), widen the lens if the room is too small
        let lo = V(1e9, 0, 1e9), hi = V(-1e9, 0, -1e9);
        ids.forEach((id) => { const p = chars[id].g.position; lo.min(p); hi.max(p); });
        if (!ids.length) { lo.set(-0.5, 0, -0.5); hi.set(0.5, 0, 0.5); }
        const span = hi.clone().sub(lo); span.y = 0;
        let dir = V(0, 0, 1);
        if (c.axis === 'side' && ids.length > 1 && span.length() > 0.3) { dir.set(-span.z, 0, span.x).normalize(); if (dir.z < 0) dir.negate(); }
        dir.applyAxisAngle(V(0, 1, 0), (c.side ?? 0.25) * 0.5).normalize();
        const W = Math.max(1.0, span.length() + 0.9), want = c.preset === 'two' ? 46 : 52;
        const hf = (f) => 2 * Math.atan(Math.tan(f * Math.PI / 360) * RW / RH);
        let dist = (W / 2) / Math.tan(hf(want) / 2) * (1 - 0.08 * k * push);
        cpos.copy(ctr).addScaledVector(dir, dist); cpos.y = 1.5;
        const b0 = set.bounds, cl = V(clamp(cpos.x, b0.x[0], b0.x[1]), cpos.y, clamp(cpos.z, b0.z[0], b0.z[1]));
        const real = cl.distanceTo(V(ctr.x, 1.5, ctr.z));
        fov = want;
        if (real < dist - 0.05) { const h = 2 * Math.atan((W / 2) / Math.max(0.5, real)); fov = Math.min(80, 2 * Math.atan(Math.tan(h / 2) * RH / RW) * 180 / Math.PI); }
        const low = ids.length ? ids.reduce((v, id) => v + chars[id].drop, 0) / ids.length : 0;
        cpos.copy(cl); ctgt.copy(ctr); ctgt.y = 1.22 - 0.5 * low;
      }
    }
  }
  const b = set.bounds; cpos.x = clamp(cpos.x, b.x[0], b.x[1]); cpos.y = clamp(cpos.y, b.y[0], b.y[1]); cpos.z = clamp(cpos.z, b.z[0], b.z[1]);
  const shake = (c.shake || 0) * Math.max(0, 1 - st / 0.5);
  cam.position.set(cpos.x + hand + shake * Math.sin(t * 90) * 0.03, cpos.y + hand * 0.7 + shake * Math.cos(t * 77) * 0.03, cpos.z); cam.lookAt(ctgt);
  cam.rotation.z += (c.dutch || 0) + 0.004 * Math.sin(t * 0.9);
  // snap = lens punch-in at the cut; the camera stays put, so it can never start behind a wall or inside someone
  cam.fov = Math.min(100, (c.fov || fov) * (c.move === 'snap' ? 1 + 0.6 * (1 - smooth(0, 0.3, st)) : 1)); cam.updateProjectionMatrix();
}

// ---------------------------------------------------------------- overlays
const $ = (id) => document.getElementById(id);
const hookEl = $('hook'), titleEl = $('title'), ttEl = $('tt'), tsEl = $('ts'), subEl = $('sub'), popEl = $('pop'), endEl = $('end'), flashEl = $('flash'), linesEl = $('lines'), cntEl = $('count'), cardEl = $('card'), nameEl = $('name'), canvasEl = $('c');
hookEl.textContent = TL.hook || '';
const TITLE = 'ALWAYS COOKING', TSUB = `FOLGE ${TL.n} · ${(TL.title || '').toUpperCase()}`;

function overlays(t) {
  const tc = TL.title_card || { t0: 0.5, t1: 2.9 };
  hookEl.style.visibility = TL.hook && t >= 0.12 && t < (TL.hook_t1 || 2.95) ? 'visible' : 'hidden';
  titleEl.style.visibility = t >= tc.t0 && t < tc.t1 ? 'visible' : 'hidden';
  ttEl.textContent = TITLE.slice(0, Math.round(clamp((t - tc.t0) / 0.7, 0, 1) * TITLE.length));
  tsEl.textContent = TSUB.slice(0, Math.round(clamp((t - tc.t0 - 0.6) / 0.7, 0, 1) * TSUB.length)) || ' ';
  let sub = '', cap = null;
  for (const ch of TL.subs) if (t >= ch.t0 && t < ch.t1) { cap = ch; sub = ch.w.filter((w) => t >= w[1]).map((w) => w[0]).join(' '); }
  subEl.textContent = STORY ? sub.replace(/[.,]$/, '') : sub;
  if (STORY && cap) {   // one word at a time, popping in; long words shrink to fit
    const size = Math.min(cap.big ? 210 : 128, 1480 / Math.max(1, sub.length));
    subEl.className = cap.big ? 'cap big' : 'cap'; subEl.style.fontSize = `${size}px`;
    subEl.style.transform = `scale(${1 + 0.22 * (1 - smooth(0, 0.09, t - cap.t0))}) rotate(${cap.big ? (Math.round(cap.t0 * 10) % 2 ? -5 : 5) : 0}deg)`;
  } subEl.style.visibility = sub ? 'visible' : 'hidden';
  let card = null; for (const s of TL.shots) if (s.card && s.t0 <= t) card = s;   // time and place, typed in, gone after 2.6 s
  const cs = card ? t - card.t0 : 9;
  cardEl.style.visibility = card && cs < 2.6 && t < TL.end.t0 ? 'visible' : 'hidden';
  if (card) { const [a, b] = card.card, n = Math.round(cs * 32); cardEl.querySelector('.a').textContent = a.slice(0, n) || ' '; cardEl.querySelector('.b').textContent = b.slice(0, Math.max(0, n - a.length)) || ' '; }
  const fz = shotAt(t), nm = fz.freeze && t < TL.end.t0 ? fz.freeze : null;
  nameEl.style.visibility = nm ? 'visible' : 'hidden';
  if (nm) { nameEl.querySelector('.a').textContent = nm[0]; nameEl.querySelector('.b').textContent = nm[1]; nameEl.style.transform = `translateX(${-60 * (1 - smooth(0, 0.12, t - fz.t0))}px)`; }
  // a freeze turns black and white, except for someone in Pâtissier: the clothes stay in colour
  if (FILM) canvasEl.style.filter = nm && !TL.cast[[fz.cam.on].flat()[0]] ? 'grayscale(1) contrast(1.3) brightness(1.1)' : 'contrast(1.18) brightness(0.96) saturate(0.95)';
  let shown = false;
  for (const p of TL.popups) {
    const v = smooth(p.t0, p.t0 + 0.25, t) * (1 - smooth(p.t1 - 0.25, p.t1, t));
    if (v > 0.01) {
      if (popEl.dataset.k !== String(p.t0)) {
        popEl.dataset.k = String(p.t0);
        popEl.querySelector('.h').textContent = `${p.name} TRÄGT`;
        popEl.querySelector('.items').innerHTML = p.items.map(([n, c]) => `<div class="it">${n}<span>${c}</span></div>`).join('');
      }
      popEl.style.transform = `translateX(${(1 - v) * 720}px)`; shown = true;
    }
  }
  popEl.style.visibility = shown ? 'visible' : 'hidden';
  const e = TL.end; const ev = e ? smooth(e.t0, e.t0 + 0.35, t) : 0;
  endEl.style.visibility = ev > 0 ? 'visible' : 'hidden'; endEl.style.opacity = ev;
  let fl = 0; for (const s of TL.shots) if (s.trans === 'flash') fl = Math.max(fl, 0.92 * (1 - Math.abs(t - s.t0) / 0.22));
  flashEl.style.opacity = clamp(fl, 0, 1);
  const now = shotAt(t), since = t - now.t0;
  linesEl.style.opacity = now.bam && since < 0.2 ? 0.85 * (1 - since / 0.2) : 0;
  linesEl.style.transform = `rotate(${Math.floor(t * 15) * 37}deg)`;
  if (TL.counter) {   // what this episode is about, always on screen: label + current / goal
    let hit = null; for (const s of TL.shots) if (s.count != null && s.t0 <= t) hit = s;
    cntEl.style.visibility = hit && t < TL.end.t0 ? 'visible' : 'hidden';
    if (hit) {
      cntEl.querySelector('.l').textContent = TL.counter.label; cntEl.querySelector('.v').textContent = hit.count; cntEl.querySelector('.g').textContent = `/${TL.counter.goal}`;
      cntEl.style.transform = `scale(${1 + 0.35 * (1 - smooth(0, 0.16, t - hit.t0))})`;
    }
  }
}

// ---------------------------------------------------------------- frame
// film light: the set's own lamps go down to a glow; a warm lamp close to the subject's side, a cold one behind the shoulder and
// a breath of fill do the rest. Near lamps fall off fast, so the face is half in shadow and the room sinks into the dark
const rig = {};
// how much chest light a piece needs: black ones a lot, white and pastel ones almost none (they would burn out)
const clothLight = (id) => {
  const C = chars[id]; if (C.need != null) return C.need;
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d'); g.drawImage(C.M.fab.map.image, 0, 0, 1, 1);
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data; return (C.need = lerp(3.6, 0.15, smooth(0.15, 0.7, (0.3 * r + 0.59 * gr + 0.11 * b) / 255)));
};
function filmLight(shot, set) {
  const R = rig[shot.set] ||= (() => {
    const own = []; set.scene.traverse((o) => { if (o.isLight) own.push(o); });
    const mk = (c) => { const l = new THREE.PointLight(c, 0, 0, 2); set.scene.add(l); return l; };
    return { own, key: mk(0xffdcb0), rim: mk(0x7f9dff), fill: mk(0xb8c4e8), cloth: mk(0xfff6ea) };
  })();
  const keep = R.own.map((l) => l.intensity);
  R.own.forEach((l) => { l.intensity *= l.isHemisphereLight ? 0.14 : l.isDirectionalLight ? 0.1 : 0.14; });
  const c = shot.cam || {}, on = [c.on].flat().filter((id) => id && chars[id]?.g.visible), s = c.key ?? 1;   // key: -1 = light from the left
  const at = on.length ? on.reduce((v, id) => v.add(headOf(id)), V()).divideScalar(on.length) : c.look ? V().fromArray(c.look) : cam.position.clone().addScaledVector(cam.getWorldDirection(V()), 1.4);
  const back = cam.position.clone().sub(at).setY(0).normalize(), right = V(back.z, 0, -back.x), far = on.length > 1 ? 1.7 : 1;   // a group needs the lamps further out
  const put = (l, r, up, b, k) => { l.position.copy(at).addScaledVector(right, r * s * far).addScaledVector(back, b * far); l.position.y += up / far; l.intensity = k * far * far; };
  put(R.key, 1.0, 0.3, 0.5, 3.3); put(R.rim, -0.75, 0.35, -0.55, 2.8); put(R.fill, -0.5, -0.2, 1.3, 0.35);
  put(R.cloth, 0.35, -0.5, 1.0, on.length > 1 ? 0.5 : TL.cast[on[0]] ? clothLight(on[0]) : 0.5);   // whoever wears Pâtissier gets light on the chest: the piece must stay readable in the dark
  return () => { R.own.forEach((l, i) => { l.intensity = keep[i]; }); };   // the sets change some lamps every frame and expect the rest untouched
}

function renderAt(now) {
  const shot = shotAt(now), set = sets[shot.set], t = shot.freeze ? Math.min(now, shot.t0 + 0.1) : now;   // freeze: people stop, the camera keeps creeping
  const spk = speakerAt(t, shot);
  for (const id in chars) chars[id].g.visible = false;
  const walks = {};
  for (const [id, A] of Object.entries(shot.actors || {})) { set.scene.add(chars[id].g); walks[id] = place(id, A, shot, set, t); }
  camFor(shot, set, now);   // look: 'cam' needs this frame's camera, not the one before the cut
  for (const [id, A] of Object.entries(shot.actors || {})) {
    const C = chars[id]; if (!C.g.visible) continue;
    let look = null;
    const others = Object.keys(shot.actors).filter((o) => o !== id && chars[o].g.visible);
    if (A.look === 'cam') look = cam.position.clone();
    else if (A.look && chars[A.look]) look = headOf(A.look);
    else if (A.look && set.marks[A.look]) { const m = set.marks[A.look]; look = V(m.x, 1.5, m.z); }
    else if (A.look === 'none') look = null;
    else if (spk && spk !== id && chars[spk]?.g.visible) look = headOf(spk);
    else if (others.length) look = headOf(others[0]);
    const lineMood = TL.lines.find((L) => L.who === id && t >= L.t0 - 0.2 && t < L.t1 + 0.6);
    poseChar(C, t, { sit: C.sit, pose: A.pose, hold: A.hold, bob: STORY, talk: talkOf(id, t), look, walk: walks[id], brow: lineMood?.brow || A.brow, mood: lineMood?.mood || A.mood, eyes: A.eyes, tilt: A.tilt });
  }
  camFor(shot, set, now);
  const occ = (mark) => Object.entries(shot.actors || {}).some(([id, A]) => (A.at === mark || A.to === mark) && chars[id].g.visible);
  set.update?.(t, { cam, shotT: t - shot.t0 + (shot.off || 0), flag: (f) => (shot.flags || []).includes(f), occupied: occ });
  overlays(now);
  const relight = FILM && filmLight(shot, set);
  renderer.render(set.scene, cam);
  if (relight) relight();
}
window.renderAt = renderAt;
window.__setCam = (i, c) => { TL.shots[i].cam = c; };   // render.mjs --vis tries the alternative angles of auto cuts
// QA hooks
window.__qa = () => ({ sub: subEl.getBoundingClientRect().height, pop: popEl.getBoundingClientRect() });

// Visibility check: is the shot's subject actually in frame and not hidden behind a wall, a door or someone's arm?
// Rays both ways between the camera and sample points on each subject; a point counts when it is inside the
// frame and no other mesh lies between. Returns one entry per subject with the visible fraction.
const ray = new THREE.Raycaster();
const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const inside = (o, root) => { for (; o; o = o.parent) if (o === root) return true; return false; };
function clear(from, to, root, scene) {
  const d = to.clone().sub(from), dist = d.length(); d.normalize();
  ray.set(from, d); ray.far = dist - 0.03; ray.near = 0.01;
  return !ray.intersectObjects(scene.children, true).some((h) => h.object.isMesh && shown(h.object) && !(root && inside(h.object, root)) && h.distance < dist - 0.06);
}
function pointVis(pts, root, scene) {
  let ok = 0;
  for (const p of pts) {
    const n = p.clone().project(cam);
    if (n.z > 1 || Math.abs(n.x) > 0.96 || Math.abs(n.y) > 0.96) continue;
    if (clear(cam.position, p, root, scene) && clear(p, cam.position, root, scene)) ok++;
  }
  return ok / pts.length;
}
window.__vis = (t) => {
  renderAt(t);
  const shot = shotAt(t), set = sets[shot.set], c = shot.cam || {}, out = [];
  if (c.preset === 'establish') return out;
  const r = V(1, 0, 0).applyQuaternion(cam.quaternion), u = V(0, 1, 0).applyQuaternion(cam.quaternion);
  const around = (p, s) => [p, p.clone().addScaledVector(r, s), p.clone().addScaledVector(r, -s), p.clone().addScaledVector(u, s), p.clone().addScaledVector(u, -s)];
  if (c.preset === 'custom') { const p = V().fromArray(c.look); out.push({ who: 'look', vis: pointVis(around(p, 0.05), null, set.scene) }); return out; }
  const on = c.on ? (Array.isArray(c.on) ? c.on : [c.on]) : Object.keys(shot.actors || {});
  if (c.preset === 'insert') {
    const p = heldProp(on[0]);
    if (p) { out.push({ who: on[0] + ':prop', vis: pointVis(around(p.getWorldPosition(V()), 0.03), p, set.scene) }); return out; }
  }
  const grid = (p, sx, sy, n) => { const g = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.push(p.clone().addScaledVector(r, sx * (2 * i / (n - 1) - 1)).addScaledVector(u, sy * (2 * j / (n - 1) - 1))); return g; };
  for (const id of on) {
    const C = chars[id]; if (!C || !C.g.visible) continue;
    const hh = C.L.h || 1, h = headOf(id); h.y -= 0.07 * hh;
    // fit = tilt-up from the shoes: the whole body counts; everything else: the face counts most
    const pts = c.preset === 'fit' ? [0.15, 0.5, 0.9, 1.25, 1.6].map((y) => V(0, y * hh, 0).add(C.g.position)) : grid(h, 0.08, 0.09, 5);
    if (!['close', 'ots', 'insert', 'fit'].includes(c.preset)) pts.push(...grid(V(0, 1.2 * hh - C.drop, 0).add(C.g.position), 0.12, 0.15, 3));
    const A = shot.actors?.[id] || {}, w1 = (A.walk || [0.2, 2.0])[1];
    out.push({ who: id, vis: pointVis(pts, C.g, set.scene), walking: !!A.to && t - shot.t0 + (shot.off || 0) < w1 });
  }
  return out;
};
renderAt(0);
window.__ready = true;
