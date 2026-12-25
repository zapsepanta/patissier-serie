// The places of the town. Each set returns {g, sky:[top, bottom], sun:[x,y,z], fog} and is built once. Rooms have walls that are only visible from inside,
// so a camera may stand behind a wall. People play around the origin.
import { THREE, rbox, mat, pic, mesh, box, cyl, ball, group, put, board, shade, rng, hash } from './core.js';
import { coin, bottle, garment } from './people.js';

const TIMES = {
  day: { sky: ['#4aa8f0', '#cdeefb'], sun: [6, 11, 8], power: 2.5, amb: 1.75, tint: '#fff6e4' },
  sunset: { sky: ['#5a4b9c', '#ffb066'], sun: [9, 5, 7], power: 2.6, amb: 1.6, tint: '#ffd0a0' },
  snow: { sky: ['#8fb7dc', '#eaf3fa'], sun: [5, 11, 9], power: 2.0, amb: 2.0, tint: '#fffaf0' },
  night: { sky: ['#0d1437', '#39417f'], sun: [5, 10, 8], power: 1.7, amb: 1.7, tint: '#b9c8ff' },
  room: { sky: ['#e9dcc6', '#e9dcc6'], sun: [4, 10, 9], power: 2.0, amb: 1.9, tint: '#fff4e0' },
};
const PASTEL = ['#f2c14e', '#ef8f6b', '#8ecae6', '#a7d3a6', '#f4a6b7', '#cdb4f0', '#f6e2b3', '#7fc8b8'];

function house(w, h, d, c, o = {}) {   // facade to +z
  const r = rng(hash(c + w + h)), rows = Math.max(1, Math.floor((h - 2.6) / 2.1)), cols = Math.max(2, Math.floor(w / 1.7));
  const front = pic(Math.round(w * 90), Math.round(h * 90), (g, W, H) => {
    g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = shade(c, 0.86); g.fillRect(0, H - 2.5 * 90, W, 2.5 * 90); g.fillStyle = '#ffffff'; g.fillRect(0, H - 2.5 * 90 - 12, W, 14);
    const cw = W / cols, ww = 78, hh = 118;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const X = cw * (x + 0.5) - ww / 2, Y = 40 + y * ((H - 2.6 * 90 - 40) / rows); g.fillStyle = '#ffffff'; g.fillRect(X - 9, Y - 9, ww + 18, hh + 18);
      g.fillStyle = o.night && r() < 0.6 ? '#ffd87a' : '#5d8fb8'; g.fillRect(X, Y, ww, hh); if (!o.night) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(X, Y + hh); g.lineTo(X, Y + 40); g.lineTo(X + 46, Y); g.lineTo(X + ww, Y); g.fill(); }
      g.fillStyle = '#ffffff'; g.fillRect(X + ww / 2 - 3, Y, 6, hh); g.fillRect(X, Y + hh * 0.42, ww, 6); g.fillStyle = shade(c, 0.7); g.fillRect(X - 14, Y + hh + 9, ww + 28, 10);
    }
  });
  const s = mat(shade2(c, 0.92)); const b = mesh(rbox(w, h, d, 0.05), [s, s, s, s, front, s], 0, h / 2, 0), g = group(b, box(w + 0.3, 0.35, d + 0.3, o.roof || '#8c4a3a', 0, h, 0, 0.08));
  if (o.snow) g.add(box(w + 0.36, 0.26, d + 0.36, '#ffffff', 0, h + 0.3, 0, 0.12));
  if (o.shop) { g.add(put(board(o.shop, w * 0.8, 0.62, o.sc || '#22262e', '#ffffff'), 0, 2.62, d / 2 + 0.06), box(w * 0.4, 1.5, 0.08, '#9fd3ea', -w * 0.2, 0.55, d / 2 + 0.02, 0.02), box(0.95, 2.05, 0.1, '#5b3a24', w * 0.25, 0, d / 2 + 0.02, 0.03)); const aw = box(w * 0.84, 0.1, 0.9, o.ac || '#d64545', 0, 2.2, d / 2 + 0.4, 0.03); aw.rotation.x = 0.25; g.add(aw); }
  else g.add(box(1.0, 2.1, 0.1, '#6b4128', 0, 0, d / 2 + 0.02, 0.03), box(1.3, 0.12, 0.5, '#d9d4c8', 0, 0, d / 2 + 0.25, 0.03));
  return g;
}
const shade2 = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
export function tree(snow, s = 1) { const g = group(cyl(0.14, 0.2, 1.3, '#7a5133', 0, 0, 0, 10)); const c = snow ? '#6fa287' : '#4fa65a'; for (const [r, y, x, z] of [[0.95, 2.0, 0, 0], [0.7, 2.7, 0.2, 0.1], [0.62, 1.85, 0.65, 0.2], [0.6, 1.9, -0.6, -0.1]]) g.add(mesh(new THREE.IcosahedronGeometry(r, 2), mat(c), x, y, z)); if (snow) g.add(mesh(new THREE.IcosahedronGeometry(0.62, 2), mat('#ffffff'), 0.15, 2.98, 0.1)); g.scale.setScalar(s); return g; }
const lamp = (night) => group(cyl(0.05, 0.08, 3.4, '#2d3138', 0, 0, 0, 8), box(0.34, 0.42, 0.34, night ? mat('#ffe9a8', { glow: 1 }) : '#f5edd2', 0, 3.4, 0, 0.06), box(0.44, 0.08, 0.44, '#2d3138', 0, 3.82, 0, 0.03));
function car(c) { const g = group(box(1.7, 0.62, 3.5, c, 0, 0.34, 0, 0.18), box(1.5, 0.6, 1.8, '#2b3442', 0, 0.9, -0.1, 0.18), box(1.42, 0.1, 1.5, c, 0, 1.46, -0.1, 0.05), box(1.5, 0.16, 0.06, '#fff6c8', 0, 0.6, 1.74, 0.02)); for (const x of [-0.8, 0.8]) for (const z of [-1.1, 1.1]) { const w = cyl(0.36, 0.36, 0.24, '#1c1e22', 0, 0, 0, 16); w.rotation.z = Math.PI / 2; w.position.set(x, 0.36, z); g.add(w); } return g; }
export const bench = () => group(box(2.2, 0.1, 0.6, '#9a6236', 0, 0.62, 0, 0.03), box(2.2, 0.55, 0.1, '#9a6236', 0, 0.78, -0.3, 0.03), box(0.12, 0.62, 0.5, '#33373e', -0.9, 0, 0, 0.02), box(0.12, 0.62, 0.5, '#33373e', 0.9, 0, 0, 0.02));
const ground = (c, w = 120, d = 120) => { const p = mesh(new THREE.PlaneGeometry(w, d), typeof c === 'string' ? mat(c) : c, 0, 0, 0, false); p.rotation.x = -Math.PI / 2; return p; };
function clouds() { const g = group(), r = rng(5); for (let i = 0; i < 9; i++) { const c = group(); for (let k = 0; k < 4; k++) c.add(box(3 + r() * 4, 1.2 + r(), 2, mat('#ffffff', { glow: 1 }), k * 2.2 - 3, r(), 0, 0.5)); c.traverse((o) => { o.castShadow = false; }); g.add(put(c, -48 + i * 12, 20 + r() * 9, i % 2 ? -52 : 52)); } return g; }
function goldpile(n = 90, R = 1.8, seed = 4) { const g = group(), r = rng(seed), G = new THREE.CylinderGeometry(0.2, 0.2, 0.07, 16), m = mat('#f2b632', { shine: 1 }), I = new THREE.InstancedMesh(G, m, n * 6), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < n * 6; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, y = (1 - d / R) * R * 0.62 * r() ** 0.35; E.set(r() * 0.9 - 0.45, 0, r() * 0.9 - 0.45); M.compose(new THREE.Vector3(Math.cos(a) * d, y + 0.03, Math.sin(a) * d), q.setFromEuler(E), new THREE.Vector3(1, 1, 1)); I.setMatrixAt(i, M); } I.castShadow = I.receiveShadow = true; g.add(I); return g; }

// a room: w x d, camera side open. wall colour, floor colour, optional stripe
function room(w, d, h, wall, floor, o = {}) {
  const g = group(ground(typeof floor === 'string' ? pic(512, 512, (q, W, H) => { q.fillStyle = floor; q.fillRect(0, 0, W, H); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) if ((i + k) % 2) { q.fillStyle = shade(floor, 0.92); q.fillRect(i * 64, k * 64, 64, 64); } }) : floor, w, d));
  const wm = (W) => pic(W * 60 | 0, h * 60 | 0, (q, X, Y) => { q.fillStyle = wall; q.fillRect(0, 0, X, Y); q.fillStyle = o.base || shade(wall, 0.8); q.fillRect(0, Y - 60 * (o.dado || 1.2), X, 60 * (o.dado || 1.2)); q.fillStyle = '#ffffff'; q.fillRect(0, Y - 60 * (o.dado || 1.2) - 5, X, 7); q.fillRect(0, Y - 14, X, 14); });
  const W = (len, x, z, ry) => { const m = mesh(new THREE.PlaneGeometry(len, h), wm(len), x, h / 2, z, false); m.rotation.y = ry; g.add(m); };
  W(w, 0, -d / 2, 0); W(w, 0, d / 2, Math.PI); W(d, -w / 2, 0, Math.PI / 2); W(d, w / 2, 0, -Math.PI / 2); return g;
}
const win = (w = 1.8, h = 1.7) => group(box(w + 0.2, h + 0.2, 0.08, '#ffffff', 0, 0, 0, 0.02), box(w, h, 0.09, mat('#bfe6fb', { glow: 1 }), 0, 0.1, 0.01, 0.01), box(0.07, h, 0.12, '#ffffff', 0, 0.1, 0.01, 0.01), box(w, 0.07, 0.12, '#ffffff', 0, 0.1 + h / 2, 0.01, 0.01));

const SETS = {
  // long street, runs along z; houses left and right; people in the middle
  street(o) {
    const n = o.time === 'night', S = !!o.snow, g = group(ground(S ? '#eef3f8' : '#8fce7e')), r = rng(11);
    const road = pic(256, 512, (q, W, H) => { q.fillStyle = S ? '#8b929d' : '#6a6f7a'; q.fillRect(0, 0, W, H); q.fillStyle = '#ffffff'; q.fillRect(W / 2 - 5, 40, 10, 190); q.fillRect(W / 2 - 5, 300, 10, 190); if (S) { q.fillStyle = 'rgba(255,255,255,.75)'; q.fillRect(0, 0, 26, H); q.fillRect(W - 26, 0, 26, H); } }); road.map.wrapS = road.map.wrapT = THREE.RepeatWrapping; road.map.repeat.set(1, 14);
    const rd = ground(road, 6.4, 110); rd.position.y = 0.02; g.add(rd);
    for (const s of [-1, 1]) { const w = box(2.7, 0.14, 110, S ? '#f4f7fa' : '#d8d3c6', s * 4.55, 0, 0, 0.03); w.castShadow = false; g.add(w); }
    const shops = ['BÄCKEREI', 'SPÄTI', 'FRISEUR', 'APOTHEKE', 'BLUMEN', 'KIOSK', 'SCHULE', 'PIZZA'];
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const w = 5.4, h = 6 + Math.floor(r() * 3) * 1.7, k = i * 2 + (s > 0 ? 1 : 0); g.add(put(house(w - 0.15, h, 5, PASTEL[(k * 3 + 1) % 8], { night: n, snow: S, shop: i % 3 !== 2 ? shops[k % 8] : null, sc: ['#22262e', '#7a2e2e', '#23503a', '#2b3e6b'][k % 4], ac: ['#d64545', '#2f8f6b', '#3b6fd1', '#e0a02a'][k % 4] }), s * 8.5, 0, -30 + i * 5.6, -s * Math.PI / 2)); }
    for (let i = 0; i < 9; i++) { g.add(put(lamp(n), i % 2 ? 3.7 : -3.7, 0.14, -26 + i * 6.5)); if (i % 2) g.add(put(tree(S, 0.8), -3.9, 0.1, -25 + i * 6.5)); else g.add(put(tree(S, 0.8), 3.95, 0.1, -23 + i * 6.5)); }
    g.add(put(car('#e2574c'), 2.5, 0, -9), put(car('#3f7fd6'), -2.5, 0, -16, Math.PI), put(car('#f0c14b'), 2.5, 0, 13), put(SETS.hall(S), 0, 0, -36), put(SETS.hall(S), 0, 0, 34, Math.PI), clouds());
    return g;
  },
  hall(S) {   // town hall, facade to +z
    const g = group(house(15, 8, 5, '#f6e2b3', { roof: '#7a3f38', snow: S }), box(3.6, 13, 3.6, '#f1d79b', 0, 0, 0.6, 0.06)); const roof = mesh(new THREE.ConeGeometry(3, 3.4, 4), mat(S ? '#ffffff' : '#7a3f38'), 0, 14.7, 0.6); roof.rotation.y = Math.PI / 4; g.add(roof);
    const f = cyl(1.2, 1.2, 0.12, '#ffffff', 0, 0, 0, 30); f.rotation.x = Math.PI / 2; f.position.set(0, 10.9, 2.45); g.add(f, box(0.1, 0.85, 0.05, '#222222', 0, 10.9, 2.55, 0.01), box(0.6, 0.1, 0.05, '#222222', 0.26, 10.86, 2.55, 0.01), put(board('RATHAUS', 5, 0.9, '#7a3f38', '#ffffff'), 0, 7.1, 2.62)); return g;
  },
  plaza(o) {
    const S = !!o.snow, g = group(ground(S ? '#eef3f8' : '#d9d2c2'), put(SETS.hall(S), 0, 0, -10), clouds());
    g.add(box(6.4, 0.5, 3.4, '#b9493f', 0, 0, -3.6, 0.05), box(6.8, 0.24, 3.8, '#8f3a33', 0, 0, -3.6, 0.04));
    for (const s of [-1, 1]) { g.add(put(house(6, 8.5, 5, PASTEL[s > 0 ? 2 : 4], { snow: S, shop: s > 0 ? 'BANK' : 'CAFÉ' }), s * 11.5, 0, -7, -s * 0.5), put(tree(S), s * 5.2, 0, -5), put(lamp(), s * 3.9, 0, -1.4)); for (let i = 0; i < 6; i++) { const f = box(0.42, 0.5, 0.03, PASTEL[i], s * (0.6 + i * 1.05), 4.6 - Math.sin(i / 5 * 3.14) * 0.5, -1.6, 0.02); f.rotation.z = s * 0.1; g.add(f); } }
    if (o.gold) g.add(put(goldpile(120, 2.1, 4), -2.1, 0.5, -4.4), put(goldpile(120, 2.1, 9), 2.1, 0.5, -4.4)); return g;
  },
  class(o) {
    const g = room(12, 11, 5, '#f5ead0', '#caa877', { base: '#7fb3a0', dado: 1.3 });
    g.add(put(box(6.4, 2.5, 0.12, '#8a5a34', 0, 0, 0, 0.03), 0, 1.5 + 1.25, -5.4), put(board(o.board || '', 6.1, 2.25, '#2f6b52', '#f3f7f2', { fill: 0.55 }), 0, 2.75, -5.32), put(win(), -5.9, 2.2, -1.5, Math.PI / 2), put(win(), -5.9, 2.2, 1.8, Math.PI / 2), put(board('RUHE!', 1.7, 0.8, '#ffffff', '#d63a3a'), 4.6, 3.1, -5.38));
    g.add(box(2.6, 1.05, 0.9, '#a9713f', -3.4, 0, -3.6, 0.04));
    for (const x of [-2.6, 0, 2.6]) for (const z of [0.9, 3.2]) g.add(box(1.7, 0.09, 0.85, '#d9a567', x, 1.2, z, 0.03), box(0.08, 1.2, 0.08, '#5a6068', x - 0.7, 0, z, 0.01), box(0.08, 1.2, 0.08, '#5a6068', x + 0.7, 0, z, 0.01), box(0.8, 0.08, 0.7, '#b57a45', x, 0.72, z + 0.95, 0.03), box(0.8, 0.8, 0.08, '#b57a45', x, 0.85, z + 1.3, 0.03), box(0.55, 0.05, 0.4, PASTEL[(x * 3 + z * 2 + 20 | 0) % 8], x + 0.2, 1.29, z, 0.01));
    return g;
  },
  salon() {
    const g = room(9, 9, 4.8, '#f7d9d0', '#e8e8ea', { base: '#d64550', dado: 1.1 });
    for (const x of [-2.6, 0, 2.6]) g.add(put(box(1.7, 2.3, 0.1, '#d4a72c', 0, 0, 0, 0.05), x, 1.6, -4.4), put(box(1.5, 2.1, 0.12, mat('#cfe8f3', { glow: 1 }), 0, 0, 0, 0.03), x, 1.7, -4.38), box(1.9, 0.12, 0.6, '#ffffff', x, 1.35, -4.1, 0.03), cyl(0.08, 0.08, 0.36, PASTEL[(x + 3) | 0], x - 0.5, 1.47, -4.1), cyl(0.08, 0.08, 0.28, '#3aa6c9', x + 0.4, 1.47, -4.1));
    g.add(put(board('SALON KEVIN', 4.6, 0.8, '#22262e', '#ffd36b'), 0, 4.35, -4.42)); return g;
  },
  chair() { return group(cyl(0.5, 0.55, 0.1, '#c9ccd2', 0, 0, 0), cyl(0.1, 0.1, 0.5, '#c9ccd2', 0, 0.1, 0), box(1.3, 0.22, 1.15, '#1f2228', 0, 0.52, 0, 0.08), box(1.25, 1.5, 0.22, '#1f2228', 0, 0.7, -0.6, 0.09), box(0.18, 0.16, 0.95, '#c9ccd2', -0.72, 1.0, 0, 0.05), box(0.18, 0.16, 0.95, '#c9ccd2', 0.72, 1.0, 0, 0.05)); },
  park(o) {
    const S = !!o.snow, g = group(ground(S ? '#f1f5fa' : '#86cc74'), clouds()), r = rng(21); const path = ground(S ? '#dfe6ee' : '#e6d3a8', 3.4, 60); path.position.y = 0.02; g.add(path);
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = 9 + r() * 14; g.add(put(tree(S, 0.9 + r() * 0.7), Math.cos(a) * d, 0, Math.sin(a) * d)); }
    g.add(put(bench(), -2.9, 0, -1.6, 0.5), put(lamp(o.time === 'night' || o.time === 'sunset'), 2.7, 0, -2.2), put(lamp(o.time === 'night' || o.time === 'sunset'), -2.8, 0, 3.6)); for (let i = 0; i < 7; i++) g.add(put(house(5.4, 6 + (i % 3) * 1.8, 4, PASTEL[i], { snow: S, night: o.time === 'night' }), -20 + i * 6.6, 0, -26)); return g;
  },
  market() {   // the bottle machine
    const g = room(10, 9, 5, '#eaf3f6', '#dfe3e6', { base: '#f0c14b', dado: 0.9 }); g.add(box(2.7, 3.7, 1.0, '#2f8f5b', 0, 0, -3.8, 0.08), put(board('PFAND', 2.4, 0.7, '#ffffff', '#2f8f5b'), 0, 3.15, -3.28), box(1.0, 1.0, 0.1, '#e9edf0', -0.45, 1.45, -3.32, 0.05)); const h = cyl(0.36, 0.36, 0.14, '#15181c', 0, 0, 0, 28); h.rotation.x = Math.PI / 2; h.position.set(-0.45, 1.96, -3.27); g.add(h, box(0.66, 0.5, 0.08, mat('#9ff0c0', { glow: 1 }), 0.72, 1.7, -3.3, 0.02), box(0.8, 0.16, 0.36, '#c9ccd2', 0.55, 1.0, -3.2, 0.03));
    for (const s of [-1, 1]) for (let y = 0; y < 3; y++) { g.add(box(2.3, 0.09, 0.8, '#ffffff', s * 3.4, 0.7 + y * 1.1, -4.0, 0.02)); for (let i = 0; i < 6; i++) g.add(box(0.27, 0.6, 0.4, PASTEL[(i + y * 2) % 8], s * 3.4 - 0.9 + i * 0.36, 0.79 + y * 1.1, -4.0, 0.03)); } return g;
  },
  bedroom(o) {
    const n = o.time === 'night', g = room(9, 8, 4.8, n ? '#39406e' : '#9cc4e4', '#b98a5b', { base: n ? '#2c3260' : '#6fa0c9', dado: 1.0 });
    g.add(box(2.4, 0.6, 4, '#8a5a34', -2.9, 0, -1.6, 0.05), box(2.3, 0.4, 3.9, '#ffffff', -2.9, 0.55, -1.6, 0.14), box(2.36, 0.22, 2.6, '#e2574c', -2.9, 0.86, -0.9, 0.1), box(1.5, 0.3, 0.7, '#fdfdfd', -2.9, 0.92, -3.0, 0.13), put(win(2, 1.8), 1.2, 1.9, -3.94), box(2.4, 0.1, 1.0, '#d9a567', 2.9, 1.35, -3.2, 0.03), box(0.1, 1.35, 0.9, '#d9a567', 1.8, 0, -3.2, 0.02), box(0.1, 1.35, 0.9, '#d9a567', 4.0, 0, -3.2, 0.02), box(1.1, 0.7, 0.07, '#15181c', 2.9, 1.65, -3.4, 0.03), put(board('NICHT\nSTÖREN', 1.3, 1.0, '#ffd36b', '#22262e'), -3.0, 3.1, -3.95)); return g;
  },
  shop() {   // clothes shop: rails with nothing readable on them
    const g = room(11, 9, 5, '#f3f1ec', '#c9b08a', { base: '#22262e', dado: 0.5 }); for (const x of [-3.6, 3.6]) { g.add(box(2.8, 0.07, 0.07, '#33373e', x, 2.5, -3.2, 0.02), box(0.07, 2.5, 0.07, '#33373e', x - 1.35, 0, -3.2, 0.02), box(0.07, 2.5, 0.07, '#33373e', x + 1.35, 0, -3.2, 0.02)); for (let i = 0; i < 9; i++) g.add(box(0.16, 1.3, 0.75, ['#8a8f99', '#b7bcc6', '#6b7079'][i % 3], x - 1.15 + i * 0.29, 1.1, -3.2, 0.06)); }
    g.add(box(3.4, 1.2, 1.0, '#8a5a34', 0, 0, -2.6, 0.05), box(3.6, 0.1, 1.2, '#f4efe4', 0, 1.2, -2.6, 0.03), box(0.8, 0.5, 0.5, '#2a2e36', 0.9, 1.3, -2.6, 0.05)); return g;
  },
};
const TIMEOF = { class: 'room', salon: 'room', market: 'room', bedroom: 'room', shop: 'room' };
export function place(name, o = {}) {
  if (!SETS[name] || ['hall', 'chair'].includes(name)) throw new Error(`unknown set "${name}" (have: street plaza class salon park market bedroom shop)`);
  const t = TIMES[o.time || (o.snow ? 'snow' : TIMEOF[name] || 'day')]; if (!t) throw new Error(`unknown time "${o.time}"`);
  return { g: SETS[name](o), ...t, room: !!TIMEOF[name] };
}
// things a cut can put anywhere: {"prop":"coins","at":[x,y,z],"rot":0,"scale":1}
export const PROPS = {
  coins: () => goldpile(20, 0.9, 6), gold: () => goldpile(110, 2, 8), coin: () => coin(), bench, tree: () => tree(false), pine: () => tree(true), chair: () => SETS.chair(), car: (p) => car(p.color || '#e2574c'), lamp: () => lamp(true),
  bottles: () => { const g = group(), r = rng(9); for (let i = 0; i < 26; i++) { const b = bottle(['#3aa655', '#8b5a2b', '#bfe8f5', '#e2574c'][i % 4]); b.position.set((r() - 0.5) * 2, 0, (r() - 0.5) * 1.2); b.rotation.y = r() * 6; if (r() < 0.4) { b.rotation.z = 1.57; b.position.y = 0.1; } g.add(b); } return g; },
  bag: () => { const b = mesh(new THREE.IcosahedronGeometry(1.15, 2), mat('#2f6fe0'), 0, 1.0, 0); b.scale.set(1, 1.05, 0.9); const g = group(b), r = rng(2); for (let i = 0; i < 26; i++) { const q = bottle(['#3aa655', '#8b5a2b', '#bfe8f5', '#e2574c'][i % 4]), a = r() * 6.28, d = r() * 0.8; q.position.set(Math.cos(a) * d, 1.75 + r() * 0.35, Math.sin(a) * d); q.rotation.set(r() - 0.5, 0, r() - 0.5); g.add(q); } return g; },
  piece: (p) => garment(...p.piece),
  table: () => group(box(2.4, 0.12, 1.3, '#d9a567', 0, 1.25, 0, 0.04), box(0.14, 1.25, 0.14, '#8a5a34', -1, 0, -0.45, 0.02), box(0.14, 1.25, 0.14, '#8a5a34', 1, 0, -0.45, 0.02), box(0.14, 1.25, 0.14, '#8a5a34', -1, 0, 0.45, 0.02), box(0.14, 1.25, 0.14, '#8a5a34', 1, 0, 0.45, 0.02)),
  desk: () => group(box(3.2, 1.2, 1, '#8a5a34', 0, 0, 0, 0.05), box(3.4, 0.1, 1.2, '#f4efe4', 0, 1.2, 0, 0.03)), box: (p) => box(...(p.size || [1, 1, 1]), p.color || '#d9a567'), heart: () => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-1, 0.1, -0.5, 0.75, 0, 0.3); s.bezierCurveTo(0.5, 0.75, 1, 0.1, 0, -0.5); return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelSize: 0.06, bevelThickness: 0.06 }), mat('#ff3b5c')); },
  sign: (p) => { const g = group(cyl(0.05, 0.05, 2.2, '#6b7079', 0, 0, 0, 8)), w = p.w || 2.2; g.add(box(w + 0.12, 1.12, 0.08, '#22262e', 0, 1.9, 0, 0.04), put(board(p.text, w, 1, p.bg || '#ffffff', p.fg || '#22262e'), 0, 2.46, 0.06)); return g; },
  door: () => group(box(2.0, 3.9, 0.16, '#ffffff', 0, 0, -0.04, 0.04), box(1.6, 3.6, 0.2, '#c4463a', 0, 0, 0, 0.05), ball(0.08, mat('#f0b429', { shine: 1 }), 0.6, 1.8, 0.16)),
};
