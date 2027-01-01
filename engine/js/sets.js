// The places of the town. Each set returns {g, sky:[top, bottom], sun:[x,y,z], fog} and is built once. Rooms have walls that are only visible from inside,
// so a camera may stand behind a wall. People play around the origin.
import { THREE, rbox, mat, pic, mesh, box, cyl, ball, group, put, board, shade, rng, hash, smooth, back } from './core.js';
import { ART, coin, bottle, milk, garment, hangtag, dummy, zipperXL } from './people.js';

const TIMES = {
  day: { sky: ['#4aa8f0', '#cdeefb'], sun: [6, 11, 8], power: 2.5, amb: 1.75, tint: '#fff6e4' },
  sunset: { sky: ['#5a4b9c', '#ffb066'], sun: [9, 5, 7], power: 2.6, amb: 1.6, tint: '#ffd0a0' },
  snow: { sky: ['#8fb7dc', '#eaf3fa'], sun: [5, 11, 9], power: 2.0, amb: 2.0, tint: '#fffaf0' },
  night: { sky: ['#0d1437', '#39417f'], sun: [5, 10, 8], power: 1.7, amb: 1.7, tint: '#b9c8ff' },
  dark: { sky: ['#0d1437', '#0d1437'], sun: [5, 10, 8], power: 0.25, amb: 0.5, tint: '#8fa6ff' },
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
    if (o.leer) return g;   // without the pupils' desks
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
  returns() {   // the returns desk: customers in front (z > -1), the clerk behind it (z = -3)
    const g = room(13, 11, 5.6, '#ffe6c9', '#dfe3e8', { base: '#f08a4b', dado: 1.0 });
    g.add(box(7.4, 1.25, 1.0, '#e2574c', 0, 0, -1.9, 0.05), box(7.7, 0.12, 1.25, '#fff7ec', 0, 1.25, -1.9, 0.04), box(6.6, 1.35, 0.1, '#ffffff', 0, 4.0, -5.42, 0.04), put(board('RÜCKGABE', 6.3, 1.1, '#c8321f', '#ffffff'), 0, 4.67, -5.35));
    for (const s of [-1, 1]) g.add(box(2.1, 2.1, 0.08, '#c8321f', s * 4.6, 1.75, -5.42, 0.03), put(board(s < 0 ? '14\nTAGE' : 'NUR MIT\nETIKETT', 1.9, 1.9, '#ffffff', '#c8321f'), s * 4.6, 2.8, -5.36));
    const r = rng(14); for (let i = 0; i < 15; i++) { const s = i % 2 ? -1 : 1, y = Math.floor(i / 6); if (s < 0 && y) continue; const b = box(0.95 + r() * 0.25, 0.8, 0.9, ['#d9a567', '#cf9a5b', '#e0b27a'][i % 3], s * (3.3 + (Math.floor(i / 2) % 3) * 1.15), y * 0.8, -4.6 + r() * 0.2, 0.03); b.rotation.y = r() * 0.3 - 0.15; g.add(b); }
    g.add(box(0.9, 0.55, 0.6, '#2a2e36', 1.9, 1.37, -1.9, 0.05), box(0.8, 0.5, 0.08, mat('#9ff0c0', { glow: 1 }), 1.9, 1.5, -2.22, 0.03)); return g;
  },
  // the shelf for returned things: 5 columns (2.34 apart, middle one at x = 0) and 3 rows (floors at y = 0.9, 3.95, 7.0). opts.labels: 15 texts from below left; a place without a text is full of boxes, '-' is empty.
  // A person sits in it with do "dangle", at [x, -0.5] and y = floor - 0.45
  shelf(o) {
    const g = room(17, 12, 11, '#dfe7ef', '#c5cad2', { base: '#f08a4b', dado: 0.5 }), L = o.labels || [], r = rng(31), back = box(11.9, 9.4, 0.1, '#46658a', 0, 0.75, -1.85, 0.02);
    g.add(back, box(11.9, 0.75, 1.8, '#39506e', 0, 0, -0.95, 0.04));
    for (let c = 0; c < 6; c++) g.add(box(0.12, 10, 1.85, '#f08a4b', (c - 2.5) * 2.34, 0, -0.95, 0.02));
    for (let y = 0; y < 4; y++) g.add(box(11.9, 0.14, 1.9, '#f7b27c', 0, 0.77 + y * 3.05, -0.93, 0.03));
    for (let i = 0; i < 15; i++) { const x = (i % 5 - 2) * 2.34, y = 0.91 + Math.floor(i / 5) * 3.05; if (L[i] === '-') continue; if (L[i]) g.add(box(2.06, 0.4, 0.05, '#17171c', x, y + 2.56, 0.02, 0.02), put(board(L[i], 2.0, 0.34, '#ffd23f', '#17171c'), x, y + 2.76, 0.06)); else for (let k = 0; k < 3; k++) { const w = 0.8 + r() * 0.4, b = box(w, 0.65 + r() * 0.3, 0.9, ['#d9a567', '#cf9a5b', '#e0b27a'][k], x + [-0.5, 0.52, 0][k], y + (k > 1 ? 0.9 : 0), -0.9, 0.03); b.rotation.y = r() * 0.3 - 0.15; g.add(b); } }
    return g;
  },
  // the hall where you choose: rails full of clothes on both sides, a red carpet in the middle, the clock on the back wall is the prop "count"
  wardrobe() {
    const g = room(15, 13, 9, '#fdf1d8', '#e7d9bd', { base: '#7a4fa3', dado: 0.8 }), r = rng(17), carpet = box(3.0, 0.05, 13, '#c8323a', 0, 0, 0, 0.02); carpet.castShadow = false; g.add(carpet);
    const C = PASTEL.concat(['#e2574c', '#3f7fd6', '#2f8f6b', '#33373e', '#ffffff', '#d9568a']), hang = (x, y, z, ry) => { const c = C[Math.floor(r() * C.length)], q = group(box(0.16, 1.15 + r() * 0.35, 0.86, c, 0, -1.4, 0, 0.06), box(0.15, 0.5, 0.26, c, 0, -0.75, 0.42, 0.06), box(0.15, 0.5, 0.26, c, 0, -0.75, -0.42, 0.06), box(0.03, 0.16, 0.03, '#8a9098', 0, -0.08, 0, 0.01)); return put(q, x, y, z, ry); };
    for (const s of [-1, 1]) for (let y = 0; y < 3; y++) { const rail = box(0.08, 0.08, 11, '#c9a24a', s * 4.4, 2.55 + y * 2.3, -0.8, 0.02); g.add(rail); for (let i = 0; i < 26; i++) g.add(hang(s * 4.4, 2.6 + y * 2.3, -6 + i * 0.42, Math.PI / 2)); }
    for (const s of [-1, 1]) for (let y = 0; y < 2; y++) { g.add(box(2.9, 0.08, 0.08, '#c9a24a', s * 2.95, 2.55 + y * 2.3, -5.6, 0.02)); for (let i = 0; i < 7; i++) g.add(hang(s * 2.95 - 1.2 + i * 0.4, 2.6 + y * 2.3, -5.6, 0)); }
    g.add(put(board('DEIN OUTFIT. FÜR IMMER.', 6.4, 0.7, '#7a4fa3', '#ffffff'), 0, 8.0, -6.4)); return g;
  },
  flur() {   // the school corridor: lockers, in the middle a rail with hooks (y 3.72) and a bench under it
    const g = room(17, 9, 5.4, '#e3eef4', '#cdbb9c', { base: '#6fb0a6', dado: 1.0 }), C = ['#3f7fd6', '#e2574c', '#f2c14e', '#2f8f6b'];
    for (let i = 0; i < 12; i++) { const s = i < 6 ? -1 : 1, x = s * (2.75 + (i % 6) * 1.02), c = C[i % 4]; g.add(box(0.98, 3.7, 0.7, c, x, 0.12, -4.1, 0.04), box(0.84, 3.4, 0.04, shade2(c, 1.1), x, 0.26, -3.74, 0.03), box(0.1, 0.3, 0.06, '#e9edf0', x + 0.3, 1.85, -3.7, 0.02)); for (let k = 0; k < 3; k++) g.add(box(0.46, 0.05, 0.03, shade2(c, 0.7), x, 3.1 + k * 0.14, -3.71, 0.01)); }
    g.add(box(4.1, 0.34, 0.1, '#b57a45', 0, 3.6, -4.42, 0.03), box(3.9, 0.12, 0.8, '#b57a45', 0, 0.62, -4.0, 0.03)); for (const x of [-1.7, 1.7]) g.add(box(0.12, 0.62, 0.6, '#5a6068', x, 0, -4.0, 0.02)); for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) g.add(box(0.07, 0.07, 0.26, '#8a9098', x, 3.72, -4.28, 0.02), ball(0.065, '#8a9098', x, 3.79, -4.14));
    g.add(put(board('KLASSE 11B', 2.4, 0.6, '#ffffff', '#22262e'), -4.6, 4.5, -4.44)); return g;
  },
  // the whole town from above, about 1:9. Who stands in it at scale 1 is a giant; scale 0.11 is a normal person. Free place at the origin
  mini(o) {
    const S = !o.green, night = o.time !== 'day', g = group(ground(S ? '#eef3f8' : '#8fce7e')), r = rng(41), s = 0.11, kinds = Array.from({ length: 12 }, (_, i) => house(4.6 + (i % 3) * 0.5, 5.4 + (i % 4) * 2.1, 4.4, PASTEL[i % 8], { snow: S, night, shop: i % 4 === 1 ? ['SPÄTI', 'KIOSK', 'PIZZA'][i >> 2] : null })), road = mat(S ? '#a9afba' : '#6a6f7a');
    const street = (x) => ((x % 4) + 4) % 4 === 2; for (let i = -9; i <= 9; i++) { if (street(i)) { const q = box(0.5, 0.012, 24, road, i * 0.66, 0, -6, 0.004); q.castShadow = false; g.add(q); } if (street(i)) { const q = box(40, 0.012, 0.5, road, 0, 0, i * 0.72, 0.004); q.castShadow = false; g.add(q); } }
    for (let x = -9; x <= 9; x++) for (let z = -14; z <= 3; z++) { if (street(x) || street(z) || Math.hypot(x * 0.66, z * 0.72) < 1.0 || Math.hypot(x * 0.66 + 2, z * 0.72 + 2.2) < 1.1) continue; if (r() < 0.2) { g.add(put(tree(S, s * 1.3), x * 0.66, 0, z * 0.72)); continue; } const h = kinds[Math.floor(r() * 12)].clone(); h.scale.setScalar(s); g.add(put(h, x * 0.66, 0, z * 0.72)); }
    const n = 900, I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#ffffff' }), n), M = new THREE.Matrix4(), K = new THREE.Color(), Q = new THREE.Quaternion(); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = 11 + r() * 22, h = 0.5 + r() * 0.8; M.compose(new THREE.Vector3(Math.sin(a) * d, h / 2, Math.cos(a) * d), Q, new THREE.Vector3(0.5, h, 0.5)); I.setMatrixAt(i, M); I.setColorAt(i, K.set(PASTEL[i % 8])); } I.frustumCulled = false; g.add(I);
    const hall = SETS.hall(S); hall.scale.setScalar(s * 1.25); g.add(put(hall, -2, 0, -2.3)); const C = (x, y, z, k) => { const c = group(); for (let i = 0; i < 4; i++) c.add(box(0.5 + r() * 0.4, 0.26 + r() * 0.16, 0.4, mat('#ffffff', { glow: 1 }), (i - 1.5) * 0.42, r() * 0.14, r() * 0.1, 0.13)); c.traverse((q) => { q.castShadow = false; }); c.scale.setScalar(k); g.add(put(c, x, y, z)); };
    C(-1.9, 2.15, -1.6, 1); C(2.0, 1.75, -2.2, 1.2); C(-3.4, 3.2, -5, 1.6); C(3.6, 3.5, -6, 1.8); C(0.4, 4.3, -8, 2); C(1.25, 1.25, 0.75, 0.55); C(-1.3, 1.5, 0.6, 0.5); return g;
  },
  kitchen(o) {
    const g = room(9, 8, 4.8, '#fbe7b0', '#e9e2d3', { base: '#8fc1b5', dado: 1.0 });
    g.add(box(5.4, 1.45, 0.95, '#ffffff', -1.3, 0, -3.45, 0.04), box(5.6, 0.12, 1.1, '#b98a5b', -1.3, 1.45, -3.42, 0.03), put(win(2.2, 1.5), -1.6, 2.15, -3.95), cyl(0.3, 0.3, 0.34, '#e0a02a', -3.2, 1.57, -3.4), cyl(0.2, 0.2, 0.5, '#8ecae6', 0.6, 1.57, -3.4));
    for (let i = 0; i < 4; i++) g.add(box(1.24, 1.2, 0.06, '#f2f4f3', -3.3 + i * 1.34, 0.12, -2.96, 0.03), box(0.3, 0.05, 0.06, '#8a9098', -3.3 + i * 1.34, 1.12, -2.91, 0.02));
    if (o.nofridge) return g;   // for the prop "fridge", which can be opened
    g.add(box(1.5, 3.4, 1.0, '#e2574c', 2.7, 0, -3.4, 0.1), box(0.07, 0.8, 0.08, '#f4f4f4', 2.15, 2.0, -2.86, 0.02), box(0.07, 0.8, 0.08, '#f4f4f4', 2.15, 0.7, -2.86, 0.02));
    for (const [x, t, c] of [[2.4, 'MILCH', '#8ecae6'], [3.0, 'EIER', '#ffd36b']]) g.add(put(board(t, 0.5, 0.34, c, '#22262e'), x, 2.4 + (x > 2.5 ? 0.3 : 0), -2.88)); return g;
  },
  zelle() {   // the town prison: friendly, small, one bed. The bars are the prop "gitter"
    const g = room(7.5, 6.5, 5, '#aab4bf', '#8d959e', { base: '#7f8b98', dado: 1.4 }), b = win(1.5, 1.2); g.add(put(b, 1.7, 2.9, -3.2)); for (let i = 0; i < 4; i++) g.add(box(0.09, 1.3, 0.1, '#33373e', 1.15 + i * 0.37, 2.9, -3.08, 0.02));
    g.add(box(2.6, 0.16, 1.2, '#6b7681', -2.1, 1.0, -2.5, 0.03), box(2.5, 0.26, 1.1, '#e8ecef', -2.1, 1.16, -2.5, 0.1), put(board('||||  ||||  ||', 1.8, 0.7, null, '#59636e'), -2.1, 3.3, -3.2)); return g;
  },
  shop() {   // clothes shop: rails with nothing readable on them
    const g = room(11, 9, 5, '#f3f1ec', '#c9b08a', { base: '#22262e', dado: 0.5 }); for (const x of [-3.6, 3.6]) { g.add(box(2.8, 0.07, 0.07, '#33373e', x, 2.5, -3.2, 0.02), box(0.07, 2.5, 0.07, '#33373e', x - 1.35, 0, -3.2, 0.02), box(0.07, 2.5, 0.07, '#33373e', x + 1.35, 0, -3.2, 0.02)); for (let i = 0; i < 9; i++) g.add(box(0.16, 1.3, 0.75, ['#8a8f99', '#b7bcc6', '#6b7079'][i % 3], x - 1.15 + i * 0.29, 1.1, -3.2, 0.06)); }
    g.add(box(3.4, 1.2, 1.0, '#8a5a34', 0, 0, -2.6, 0.05), box(3.6, 0.1, 1.2, '#f4efe4', 0, 1.2, -2.6, 0.03), box(0.8, 0.5, 0.5, '#2a2e36', 0.9, 1.3, -2.6, 0.05)); return g;
  },
};
const TIMEOF = { class: 'room', flur: 'room', salon: 'room', market: 'room', bedroom: 'room', shop: 'room', returns: 'room', shelf: 'room', kitchen: 'room', wardrobe: 'room', zelle: 'room' };
export function place(name, o = {}) {
  if (!SETS[name] || ['hall', 'chair'].includes(name)) throw new Error(`unknown set "${name}" (have: ${Object.keys(SETS).filter((k) => !['hall', 'chair'].includes(k)).join(' ')})`);
  const t = TIMES[o.time || (o.snow ? 'snow' : TIMEOF[name] || 'day')]; if (!t) throw new Error(`unknown time "${o.time}"`);
  return { g: SETS[name](o), ...t, room: !!TIMEOF[name] };
}
// things a cut can put anywhere: {"prop":"coins","at":[x,y,z],"rot":0,"scale":1}
export const PROPS = {
  coins: () => goldpile(20, 0.9, 6), gold: () => goldpile(110, 2, 8), coin: () => coin(), bench, tree: () => tree(false), pine: () => tree(true), chair: () => SETS.chair(), car: (p) => car(p.color || '#e2574c'), lamp: () => lamp(true),
  zipperxl: (p) => zipperXL(p),
  // police car, somebody can stand in its open roof: person at the same x, z - 0.1, y 0.62
  polizei: () => { const g = car('#f4f6f8'), l = [-0.42, 0.42].map((x) => { const q = mesh(rbox(0.42, 0.2, 0.28, 0.05), new THREE.MeshBasicMaterial({ color: '#2f6bff' }), x, 1.62, 0.55); g.add(q); return q; }); g.add(box(1.73, 0.26, 3.3, '#1f5fd0', 0, 0.52, 0, 0.05), box(1.2, 0.08, 0.34, '#22262e', 0, 1.5, 0.55, 0.02), put(board('POLIZEI', 1.3, 0.3, null, '#ffffff'), 0, 0.72, 1.79)); for (const s of [-1, 1]) g.add(put(board('POLIZEI', 1.7, 0.3, null, '#ffffff'), s * 0.872, 0.65, 0, s * Math.PI / 2)); g.userData.tick = (t) => l.forEach((q, i) => q.material.color.set((Math.floor(t * 9) + i) % 2 ? '#7fb2ff' : '#0a2a9c')); return g; },
  // fireworks: one burst per colour, one after the other
  feuerwerk: (p) => { const C = p.colors || ['#ffd23f', '#ff5c7a', '#6fe3ff'], g = group(), B = C.map((c, k) => { const n = 90, r = rng(20 + k), I = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: c, fog: false }), n); I.frustumCulled = false; I.position.set((k - (C.length - 1) / 2) * (p.w || 4.5), (k % 2) * 1.8, 0); I.userData.v = Array.from({ length: n }, () => { const a = r() * 6.283, z = r() * 2 - 1, q = Math.sqrt(1 - z * z), s = 0.75 + r() * 0.3; return [Math.cos(a) * q * s, Math.sin(a) * q * s, z * s]; }); g.add(I); return I; }), M = new THREE.Matrix4(); g.userData.tick = (t) => B.forEach((I, k) => { const a = (t + (p.pre ?? 0.35) - k * 0.28) / 1.5, q = a < 0 ? 0 : 1 - (1 - Math.min(1, a)) ** 3; I.visible = a > 0 && a < 1; I.userData.v.forEach(([x, y, z], i) => { const s = (1 - a) * (0.7 + (i % 5) * 0.15); M.makeScale(s, s, s).setPosition(x * q * (p.r || 3), y * q * (p.r || 3) - a * a * 1.2, z * q * (p.r || 3)); I.setMatrixAt(i, M); }); I.instanceMatrix.needsUpdate = true; }); return g; },
  // a projector screen, 4 x 2.6, middle at y 0. "off": after so many seconds it says KEIN SIGNAL
  leinwand: (p) => { const on = put(board(p.text || 'DREISATZ', 3.9, 2.5, '#fffdf2', '#22262e', { fill: 0.6 }), 0, 0, 0.06), off = put(board('KEIN\nSIGNAL', 3.9, 2.5, '#1746d1', '#ffffff', { fill: 0.62 }), 0, 0, 0.065), g = group(box(4.1, 2.7, 0.08, '#22262e', 0, -1.35, 0, 0.03), box(4.4, 0.2, 0.24, '#e9edf0', 0, 1.36, 0, 0.06), on, off); g.userData.tick = (t) => { off.visible = p.off != null && t > p.off && !(t < p.off + 0.24 && Math.floor((t - p.off) * 25) % 2); }; g.userData.tick(0); return g; },
  beamer: () => { const l = cyl(0.13, 0.13, 0.1, mat('#bfe6fb', { glow: 1 }), 0, 0, 0, 18); l.rotation.x = Math.PI / 2; l.position.set(-0.2, 0.17, -0.34); return group(box(0.9, 0.32, 0.66, '#f4f6f8', 0, 0, 0, 0.07), l, box(0.2, 0.05, 0.02, '#e0322b', 0.24, 0.16, 0.33, 0.01)); },
  gitter: (p) => { const w = p.w || 7, g = group(box(w, 0.16, 0.16, '#3a414a', 0, 0.35, 0, 0.03), box(w, 0.16, 0.16, '#3a414a', 0, 4.1, 0, 0.03)); for (let x = -w / 2; x <= w / 2 + 0.01; x += 1) g.add(cyl(0.065, 0.065, 4.9, '#4d555f', x, 0, 0, 10)); return g; },
  // a resolution, written down and stamped: {"prop": "urkunde", "text": "MEHR\nLAUFEN"}. The stamp comes down after "stamp" seconds (default: it is already there)
  urkunde: (p) => { const f = pic(420, 560, (g, W, H) => { g.fillStyle = '#fffdf4'; g.fillRect(0, 0, W, H); g.strokeStyle = '#c9a24a'; g.lineWidth = 10; g.strokeRect(16, 16, W - 32, H - 32); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6a6e78'; g.font = '900 44px Town'; g.fillText('MEIN VORSATZ', W / 2, 70); g.fillStyle = '#17171c'; const L = p.text.split('\n'); L.forEach((l, i) => { let s = 100; g.font = `900 ${s}px Town`; s *= Math.min(1, (W - 70) / g.measureText(l).width); g.font = `900 ${s}px Town`; g.fillText(l, W / 2, 200 + (i - (L.length - 1) / 2) * 104 + 20); }); }), w = mat('#fffdf4'), st = mesh(new THREE.PlaneGeometry(1.02, 0.4), pic(420, 165, (g, W, H) => { g.strokeStyle = g.fillStyle = '#e0322b'; g.lineWidth = 16; g.strokeRect(12, 12, W - 24, H - 24); g.font = '900 88px Town'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GESETZ', W / 2, H / 2 + 6); }, { transparent: true }), 0, -0.42, 0.03, false), g = group(mesh(rbox(1.2, 1.6, 0.03, 0.01), [w, w, w, w, f, w], 0, 0, 0), st); st.rotation.z = 0.14; g.userData.tick = (t) => { const k = p.stamp ? (t - p.stamp) / 0.1 : 1; st.visible = k > 0; st.scale.setScalar(k < 1 ? 2.6 - 1.6 * Math.max(0, k) : 1); }; return g; },
  bottles: () => { const g = group(), r = rng(9); for (let i = 0; i < 26; i++) { const b = bottle(['#3aa655', '#8b5a2b', '#bfe8f5', '#e2574c'][i % 4]); b.position.set((r() - 0.5) * 2, 0, (r() - 0.5) * 1.2); b.rotation.y = r() * 6; if (r() < 0.4) { b.rotation.z = 1.57; b.position.y = 0.1; } g.add(b); } return g; },
  bag: () => { const b = mesh(new THREE.IcosahedronGeometry(1.15, 2), mat('#2f6fe0'), 0, 1.0, 0); b.scale.set(1, 1.05, 0.9); const g = group(b), r = rng(2); for (let i = 0; i < 26; i++) { const q = bottle(['#3aa655', '#8b5a2b', '#bfe8f5', '#e2574c'][i % 4]), a = r() * 6.28, d = r() * 0.8; q.position.set(Math.cos(a) * d, 1.75 + r() * 0.35, Math.sin(a) * d); q.rotation.set(r() - 0.5, 0, r() - 0.5); g.add(q); } return g; },
  piece: (p) => { const g = garment(...p.piece, p.hood); if (p.hang) g.add(put(hangtag(p.hang), -0.3, 0.98, 0.24)); return g; },
  dummy: (p) => dummy(p),
  count: (p) => group(box(3.4, 2.5, 0.2, '#17171c', 0, -1.25, 0, 0.08), put(board(p.text, 3.0, 2.1, '#26070a', '#ff3b3b', { fill: 0.95 }), 0, 0, 0.12)),
  arch: (p) => { const w = p.w || 2.4, h = p.h || 3.9, g = group(); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.add(box(0.34, h / 6, 0.5, i % 2 ? '#ffffff' : '#17171c', s * (w / 2 + 0.17), i * h / 6, 0, 0.01)); g.add(box(w + 1.0, 1.0, 0.55, '#e2574c', 0, h, 0, 0.05), put(board(p.text || 'ZIEL', w + 0.8, 0.86, '#e2574c', '#ffffff'), 0, h + 0.5, 0.29)); return g; },
  feather: () => { const h = new THREE.Shape(); h.moveTo(0, -0.1); h.quadraticCurveTo(0.3, 0.12, 0.2, 0.5); h.lineTo(0.12, 0.48); h.lineTo(0.17, 0.62); h.quadraticCurveTo(0.12, 0.85, 0, 0.98); h.quadraticCurveTo(-0.24, 0.75, -0.2, 0.4); h.lineTo(-0.12, 0.38); h.lineTo(-0.18, 0.26); h.quadraticCurveTo(-0.16, 0.05, 0, -0.1); const f = mesh(new THREE.ExtrudeGeometry(h, { depth: 0.03, bevelSize: 0.012, bevelThickness: 0.012 }), mat('#ffffff')), g = group(f, box(0.025, 1.15, 0.055, '#d9cba4', 0, -0.32, 0.015, 0.01)); g.rotation.z = 0.7; return group(g); },
  plug: () => { const c = mesh(new THREE.TorusGeometry(1.5, 0.05, 8, 40, 2.4), mat('#17171c'), 1.62, -0.55, 0); c.rotation.z = 1.75; const b = box(0.46, 0.42, 0.42, '#22262e', 0.3, -0.21, 0, 0.09), g = group(b, c); for (const z of [-0.09, 0.09]) { const q = cyl(0.03, 0.03, 0.26, '#d9dde3', 0, 0, 0, 8); q.rotation.z = Math.PI / 2; q.position.set(-0.05, 0, z); g.add(q); } return g; },
  socket: () => group(box(0.9, 0.9, 0.08, '#ffffff', 0, -0.45, 0, 0.06), put(cyl(0.3, 0.3, 0.05, '#dfe3e8', 0, 0, 0, 24), 0, 0, 0.05), ball(0.035, '#17171c', -0.1, 0, 0.09), ball(0.035, '#17171c', 0.1, 0, 0.09)),
  puddle: (p) => { const q = cyl(p.r || 1.1, p.r || 1.1, 0.04, p.color || '#2a2d3a', 0, 0, 0, 32); q.castShadow = false; return group(q); },
  rack: () => { const g = group(box(3.4, 0.08, 0.08, '#c9a24a', 0, 2.5, 0, 0.02), box(0.08, 2.5, 0.08, '#c9a24a', -1.66, 0, 0, 0.02), box(0.08, 2.5, 0.08, '#c9a24a', 1.66, 0, 0, 0.02)); PASTEL.concat(['#e2574c', '#3f7fd6']).forEach((c, i) => g.add(box(0.2, 1.4, 0.86, c, -1.42 + i * 0.315, 1.05, 0, 0.06))); return g; },
  toaster: () => group(box(1.25, 0.85, 0.75, mat('#d5dae0', { shine: 1 }), 0, 0.06, 0, 0.16), box(1.3, 0.12, 0.8, '#2a2e36', 0, 0, 0, 0.04), box(0.9, 0.03, 0.14, '#22262e', 0, 0.9, 0.17, 0.01), box(0.9, 0.03, 0.14, '#22262e', 0, 0.9, -0.17, 0.01), box(0.14, 0.2, 0.1, '#e2574c', 0.68, 0.45, 0, 0.03), ball(0.055, '#17171c', -0.2, 0.5, 0.38), ball(0.055, '#17171c', 0.2, 0.5, 0.38), box(0.22, 0.03, 0.02, '#17171c', 0, 0.3, 0.38, 0.01)),
  toast: () => group(...[0.17, -0.17].map((z) => group(box(0.78, 0.62, 0.1, '#e8bd7a', 0, 0, z, 0.1), box(0.62, 0.48, 0.12, '#f6dcaa', 0, 0.06, z, 0.05)))),
  // the way out of a paper bag, seen from its bottom: the opening is at z = 0, the bag runs towards the camera
  bagview: (p) => { const w = p.w || 0.44, h = p.h || 0.66, d = 1.3, g = group(); for (const [a, b, x, y, sx, sy, c] of [[w * 2 + 2, 1, 0, h + 0.5, 1, 1, '#c79a63'], [w * 2 + 2, 1, 0, -h - 0.5, 1, 1, '#b3854f'], [1, h * 2, -w - 0.5, 0, 1, 1, '#d2a872'], [1, h * 2, w + 0.5, 0, 1, 1, '#a87b47']]) g.add(mesh(rbox(a, b, d, 0.02), mat(c, { glow: 1 }), x, y, d / 2, false)); return g; },
  shopbag: () => { const f = pic(256, 300, (g, W, H) => { g.fillStyle = '#d2a872'; g.fillRect(0, 0, W, H); g.fillStyle = '#b98d57'; g.fillRect(0, 0, W, 22); }), g = group(mesh(rbox(0.95, 1.05, 0.5, 0.03), [f, f, mat('#4a3019'), f, f, f], 0, 0.52, 0)); for (const z of [-0.18, 0.18]) { const t = mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 18, Math.PI), mat('#8a5a34'), 0, 1.04, z); g.add(t); } return g; },
  pallet: () => { const g = group(); for (let i = 0; i < 6; i++) g.add(box(4.5, 0.12, 0.42, '#c99a5e', 0, 0.3, -1.25 + i * 0.5, 0.02)); for (const x of [-2.05, 0, 2.05]) g.add(box(0.4, 0.3, 3, '#a87b47', x, 0, 0, 0.02)); for (const z of [-1.55, 1.42]) g.add(box(4.6, 0.22, 0.05, '#e2574c', 0, 1.3, z, 0.02)); for (const x of [-2.3, 2.3]) g.add(box(0.05, 0.22, 3, '#e2574c', x, 1.3, -0.06, 0.02)); return g; },
  laundry: (p) => { const g = group(), r = rng(p.seed || 12), R = p.r || 1.8, n = p.n || 70; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, b = box(0.45 + r() * 0.7, 0.16 + r() * 0.16, 0.35 + r() * 0.5, PASTEL.concat(['#e2574c', '#3f7fd6', '#ffffff', '#33373e'])[Math.floor(r() * 12)], Math.cos(a) * d, (1 - d / R) * R * 0.75 * r() ** 0.4, Math.sin(a) * d, 0.08); b.rotation.set(r() - 0.5, r() * 6, r() - 0.5); g.add(b); } return g; },
  receipts: (p) => { const g = group(), r = rng(p.seed || 3), R = p.r || 1.7, n = p.n || 420, f = pic(60, 120, (q, W, H) => { q.fillStyle = '#ffffff'; q.fillRect(0, 0, W, H); q.fillStyle = '#9aa0a8'; for (let y = 14; y < H - 10; y += 12) q.fillRect(8, y, 24 + (y * 7) % 20, 4); }), I = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.012, 0.6), f, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R; E.set(r() - 0.5, r() * 6, r() - 0.5); M.compose(new THREE.Vector3(Math.cos(a) * d, (1 - d / R) * R * (p.h || 0.6) * r() ** 0.35 + 0.02, Math.sin(a) * d), q.setFromEuler(E), new THREE.Vector3(1, 1, 1)); I.setMatrixAt(i, M); } I.castShadow = I.receiveShadow = true; g.add(I); return g; },
  // one long receipt, readable: {"prop": "receipt", "text": "KASSENBON\n1x DU"}
  receipt: (p) => { const f = pic(300, 560, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); const L = p.text.split('\n'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#17171c'; L.forEach((l, i) => { let s = i ? 92 : 44; g.font = `900 ${s}px Town`; s *= Math.min(1, (W - 30) / g.measureText(l).width); g.font = `900 ${s}px Town`; g.fillText(l, W / 2, i ? 120 + i * 92 : 52); }); g.fillStyle = '#9aa0a8'; for (let y = 96; y < 130; y += 14) g.fillRect(30, y, W - 60, 5); const r = rng(4); g.fillStyle = '#17171c'; for (let x = 40; x < W - 40;) { const w = 3 + r() * 7; g.fillRect(x, H - 96, w, 66); x += w + 3 + r() * 7; } }), w = mat('#ffffff'); return mesh(rbox(0.9, 1.68, 0.02, 0.01), [w, w, w, w, f, w], 0, 0, 0); },
  table: () => group(box(2.4, 0.12, 1.3, '#d9a567', 0, 1.25, 0, 0.04), box(0.14, 1.25, 0.14, '#8a5a34', -1, 0, -0.45, 0.02), box(0.14, 1.25, 0.14, '#8a5a34', 1, 0, -0.45, 0.02), box(0.14, 1.25, 0.14, '#8a5a34', -1, 0, 0.45, 0.02), box(0.14, 1.25, 0.14, '#8a5a34', 1, 0, 0.45, 0.02)),
  desk: () => group(box(3.2, 1.2, 1, '#8a5a34', 0, 0, 0, 0.05), box(3.4, 0.1, 1.2, '#f4efe4', 0, 1.2, 0, 0.03)), box: (p) => group(box(...(p.size || [1, 1, 1]), p.color || '#d9a567')), heart: () => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-1, 0.1, -0.5, 0.75, 0, 0.3); s.bezierCurveTo(0.5, 0.75, 1, 0.1, 0, -0.5); return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelSize: 0.06, bevelThickness: 0.06 }), mat('#ff3b5c')); },
  sign: (p) => { const g = group(cyl(0.05, 0.05, 2.2, '#6b7079', 0, 0, 0, 8)), w = p.w || 2.2; g.add(box(w + 0.12, 1.12, 0.08, '#22262e', 0, 1.9, 0, 0.04), put(board(p.text, w, 1, p.bg || '#ffffff', p.fg || '#22262e'), 0, 2.46, 0.06)); return g; },
  // a hedge in exactly the print of a camo piece: who wears it and stands half inside (torso front = front of the hedge) disappears except for face and hands. "camo": "khaki" | "gray"
  hedge: (p) => {
    const w = p.w || 7, h = p.h || 3.0, d = p.d || 1.3, im = ART['camo-' + (p.camo || 'khaki')], side = (a, b) => pic(Math.min(3072, a * 420 | 0), Math.min(2048, b * 420 | 0), (q, W, H) => {   // the print again and again, then torn pieces of it over the seams, so that no pattern repeats
      const w0 = W * 1.04 / a, h0 = w0 * im.height / im.width, z = rng(77); for (let y = 0; y * h0 < H; y++) for (let x = 0; x * w0 < W; x++) { q.save(); q.translate(x * w0 + (x % 2 ? w0 : 0), y * h0 + (y % 2 ? h0 : 0)); q.scale(x % 2 ? -1 : 1, y % 2 ? -1 : 1); q.drawImage(im, 0, 0, w0, h0); q.restore(); }
      for (let i = 0; i < W * H / w0 / h0 * 9; i++) { const x = z() * W, y = z() * H, R = w0 * (0.14 + z() * 0.14); q.save(); q.beginPath(); for (let k = 0; k < 9; k++) { const u = k * 0.698, v = R * (0.65 + z() * 0.5); q.lineTo(x + Math.cos(u) * v * 1.5, y + Math.sin(u) * v * 0.7); } q.clip(); q.translate(x - w0 * (0.25 + z() * 0.5), y - h0 * (0.25 + z() * 0.5)); q.drawImage(im, 0, 0, w0, h0); q.restore(); }
    });
    const f = side(w, h), e = side(d, h), t = side(w, d), g = group(mesh(rbox(w, h, d, 0.12), [e, e, t, t, f, f], 0, h / 2, 0)), C = p.camo === 'gray' ? ['#26302c', '#1c2421', '#4c5955', '#33403b'] : ['#5b7045', '#4c5f3a', '#6d8551', '#4b3526', '#cbb084'], r = rng(p.seed || 23), n = Math.round(w * 95), I = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.05, 0.13), new THREE.MeshLambertMaterial({ color: '#ffffff' }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), K = new THREE.Color();
    for (let i = 0; i < n; i++) { const top = i % 5 < 3, x = (r() - 0.5) * (w + 0.1), y = top ? h - 0.05 + r() * 0.16 : r() * h, z = top ? (r() - 0.5) * (d + 0.16) : d / 2 + r() * 0.03; E.set(r() * 3, r() * 6, r() * 3); M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(E), new THREE.Vector3(1, 1, 1).multiplyScalar(top ? 0.7 + r() * 0.45 : 0.4 + r() * 0.3)); I.setMatrixAt(i, M); I.setColorAt(i, K.set(C[Math.floor(r() * C.length)])); }
    I.castShadow = I.receiveShadow = true; g.add(I); return g;
  },
  // a big fridge somebody can sit in (do "dangle" at the fridge's x, z + 0.35, y 0.35). The door swings open by itself, with "open": true it already is
  fridge: (p) => {
    const c = p.color || '#7cc4d8', wall = mat('#f3f8fa'), g = group(box(3.1, 0.8, 1.7, c, 0, 0, 0, 0.06), box(3.1, 0.14, 1.7, c, 0, 4.42, 0, 0.05), box(0.15, 3.7, 1.7, c, -1.475, 0.76, 0, 0.04), box(0.15, 3.7, 1.7, c, 1.475, 0.76, 0, 0.04), box(2.9, 3.7, 0.1, mat('#e4f4fb', { glow: 1 }), 0, 0.76, -0.8, 0.02), box(2.84, 0.05, 1.6, wall, 0, 0.8, 0, 0.02), box(2.84, 0.07, 1.3, '#bfe3ee', 0, 3.72, -0.12, 0.02), box(0.9, 0.06, 0.05, '#e9edf0', 0, 0.5, 0.88, 0.02), box(1.0, 0.1, 0.4, mat('#fffbe0', { glow: 1 }), 0, 4.32, 0.3, 0.03));
    g.add(put(milk(), -1.12, 0.85, 0.3), put(milk(), 1.12, 0.85, 0.35, 0.3), box(0.62, 0.34, 0.5, '#ffc93c', -0.95, 3.79, 0.1, 0.05), cyl(0.17, 0.17, 0.36, '#d9455a', -0.3, 3.79, 0.15), cyl(0.18, 0.18, 0.05, '#ffffff', -0.3, 4.15, 0.15), box(0.75, 0.2, 0.5, '#e9dcc0', 0.45, 3.79, 0.1, 0.04), cyl(0.12, 0.12, 0.4, '#3aa655', 1.1, 3.79, 0.15)); for (let i = 0; i < 4; i++) g.add(ball(0.1, '#fff6e6', 0.2 + i * 0.17, 4.04, 0.12));
    const D = group(box(3.1, 3.72, 0.16, c, -1.55, 0.76, 0, 0.06), box(2.8, 3.4, 0.06, wall, -1.55, 0.92, -0.1, 0.02), box(0.1, 1.5, 0.12, '#f4f7f8', -2.85, 1.9, 0.14, 0.03)); for (const y of [1.2, 2.3, 3.4]) { D.add(box(2.5, 0.34, 0.3, '#cfe9f2', -1.55, y, -0.26, 0.03)); for (let i = 0; i < 5; i++) D.add(cyl(0.12, 0.13, 0.5, PASTEL[(i + y * 3 | 0) % 8], -2.5 + i * 0.47, y + 0.1, -0.28)); }
    D.position.set(1.55, 0, 0.93); g.add(D); g.userData.tick = (lt) => { D.rotation.y = 1.95 * (p.open ? 1 : smooth((lt - 0.12) / 0.4)); }; return g;
  },
  // a rubbish bin for two people. The lid opens by itself, with "open": true it already is. Somebody stands in it at y 0.3
  tonne: (p) => { const c = '#3c424b', g = group(box(2.5, 0.12, 1.7, '#22262c', 0, 0.25, 0, 0.02), box(2.5, 1.85, 0.1, c, 0, 0.25, 0.8, 0.03), box(2.5, 1.85, 0.1, c, 0, 0.25, -0.8, 0.03), box(0.1, 1.85, 1.7, c, -1.2, 0.25, 0, 0.03), box(0.1, 1.85, 1.7, c, 1.2, 0.25, 0, 0.03), box(2.66, 0.14, 0.18, '#2c3138', 0, 1.98, 0.82, 0.04), box(0.18, 0.14, 1.8, '#2c3138', -1.24, 1.98, 0, 0.04), box(0.18, 0.14, 1.8, '#2c3138', 1.24, 1.98, 0, 0.04), put(board(p.text || 'RESTMÜLL', 1.7, 0.5, '#ffd93b', '#22262e'), 0, 1.25, 0.86)); for (const x of [-0.95, 0.95]) for (const z of [-0.6, 0.6]) { const w = cyl(0.2, 0.2, 0.14, '#15181c', 0, 0, 0, 14); w.rotation.z = Math.PI / 2; w.position.set(x, 0.2, z); g.add(w); }
    const L = group(box(2.72, 0.16, 1.86, '#ffd93b', 0, 0, 0.9, 0.06), box(1.0, 0.09, 0.12, '#e0b92a', 0, 0.02, 1.84, 0.03)); L.position.set(0, 2.1, -0.9); g.add(L); g.userData.tick = (lt) => { L.rotation.x = p.shut ? 0 : -1.85 * (p.open ? 1 : back(lt / 0.3)); }; return g; },
  // a school desk with its chair, drops from the sky with "fall": 0.16. Who sits at it: do "desk" at the same place
  schooldesk: (p) => { const g = group(box(1.9, 0.1, 1.0, '#dca868', 0, 1.14, 0.92, 0.03), box(1.8, 0.52, 0.06, '#c8923f', 0, 0.6, 1.36, 0.02), box(0.9, 0.07, 0.75, '#b57a45', 0, 0.36, 0, 0.03), box(0.9, 0.75, 0.08, '#b57a45', 0, 0.62, -0.42, 0.03)); if (p.text !== '') g.add(put(board(p.text || 'NACHSITZEN', 1.7, 0.42, '#e0322b', '#ffffff'), 0, 0.87, 1.4)); for (const x of [-0.85, 0.85]) for (const z of [0.5, 1.34]) g.add(box(0.08, 1.14, 0.08, '#5a6068', x, 0, z, 0.02)); for (const x of [-0.38, 0.38]) for (const z of [-0.35, 0.3]) g.add(box(0.07, 0.38, 0.07, '#5a6068', x, 0, z, 0.02)); g.add(put(box(0.55, 0.02, 0.7, '#ffffff', 0, 1.24, 0, 0.005), 0.05, 1.24, 0.88, 0.1)); return g; },
  zebra: () => { const g = group(); for (let i = 0; i < 6; i++) { const q = box(0.62, 0.02, 2.6, '#ffffff', -2.65 + i * 1.06, 0.022, 0, 0.005); q.castShadow = false; g.add(q); } return g; },
  ampel: () => { const g = group(cyl(0.07, 0.09, 3.4, '#33373e', 0, 0, 0, 10), box(0.62, 1.6, 0.5, '#22262e', 0, 3.1, 0, 0.08)); [['#ff3b30', 4.3, 1], ['#5a4a18', 3.88, 0], ['#1d4a2c', 3.46, 0]].forEach(([c, y, on]) => { const l = cyl(0.17, 0.17, 0.08, on ? mat(c, { glow: 1 }) : c, 0, 0, 0, 20); l.rotation.x = Math.PI / 2; l.position.set(0, y, 0.27); g.add(l); }); return g; },
  milk: () => milk(),
  phone: () => group(box(0.5, 0.95, 0.08, '#111318', 0, 0, 0, 0.06), put(mesh(new THREE.PlaneGeometry(0.42, 0.82), mat('#7fd0ff', { glow: 1 }), 0, 0, 0, false), 0, 0.475, 0.045)),
  koffer: () => { const g = group(box(1.25, 0.92, 0.42, '#8a5a34', 0, 0, 0, 0.07), box(1.29, 0.12, 0.45, '#6b4128', 0, 0.42, 0, 0.03), box(0.12, 0.96, 0.45, '#6b4128', -0.4, 0, 0, 0.03), box(0.12, 0.96, 0.45, '#6b4128', 0.4, 0, 0, 0.03)), h = mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 18, Math.PI), mat('#33373e'), 0, 0.92, 0), e = pic(120, 120, (q, W, H) => { q.fillStyle = '#f2b632'; q.fillRect(0, 0, W, H); q.fillStyle = '#6b4128'; q.font = '900 104px Town'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('€', W / 2, H / 2 + 6); }); g.add(h, mesh(rbox(0.36, 0.36, 0.03, 0.03), e, 0, 0.47, 0.235)); for (const [x, r] of [[-0.42, 0.3], [-0.1, -0.2], [0.35, 0.15]]) { const n = box(0.34, 0.3, 0.02, '#7fc08a', x, 0.8, 0.05, 0.01); n.rotation.z = r; g.add(n); } return g; },
  // a lake: who swims in it stands at y -1.1
  see: (p) => { const r = p.r || 4, s = cyl(r + 0.5, r + 0.5, 0.05, '#e9d7a2', 0, 0, 0, 48), w = cyl(r, r, 0.04, '#4fb3e6', 0, 0.04, 0, 48), g = group(s, w), z = rng(12); s.castShadow = w.castShadow = false; for (let i = 0; i < 12; i++) { const a = z() * 6.28, d = Math.sqrt(z()) * (r - 0.8), q = box(0.5 + z() * 0.6, 0.012, 0.06, '#bfe6f7', Math.cos(a) * d, 0.083, Math.sin(a) * d, 0.005); q.castShadow = false; g.add(q); } for (const [x, y] of [[-0.55, 0.35], [0.6, -0.3], [0.3, 0.6]]) g.add(cyl(0.34, 0.34, 0.05, '#4fa65a', x * r, 0.07, y * r, 18)); return g; },
  door: () => group(box(2.0, 3.9, 0.16, '#ffffff', 0, 0, -0.04, 0.04), box(1.6, 3.6, 0.2, '#c4463a', 0, 0, 0, 0.05), ball(0.08, mat('#f0b429', { shine: 1 }), 0.6, 1.8, 0.16)),
};
