// Sets. Each returns { scene, marks, bounds, amb, update(t, ctx), establish?(k, cam) }.
// marks: name -> { x, z, ry, y? }  (ry: the way the character faces; 0 = +z)
import { THREE, V, lam, basic, tex, col, px, noise, rnd, setSeed, box, plane, cyl, sign, textMask, stamp, clamp, smooth, lerp, croissant } from './core.js';

const P = Math.PI;
const M = (c) => lam({ color: c });

// ------------------------------------------------------------------ shared textures
const T = {};
function shared() {
  if (T.ok) return; T.ok = true; setSeed(77);
  T.sky = tex(16, 64, (g) => {
    const st = [0x06080f, 0x090c18, 0x0d1122, 0x12162c, 0x191b35, 0x24203d, 0x342643, 0x472c45, 0x5a3443];
    for (let y = 0; y < 64; y++) for (let x = 0; x < 16; x++) { const f = y / 63 * 8 + (((x + y) & 1) ? .3 : -.3); px(g, x, y, col(st[clamp(Math.round(f), 0, 8)])); }
    for (let k = 0; k < 9; k++) px(g, rnd() * 16 | 0, rnd() * 26 | 0, col(0xc8d0ff, .6 + rnd() * .4));
  });
  T.asphalt = tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0x2a2b31, .13); for (let k = 0; k < 30; k++) px(g, rnd() * 32 | 0, rnd() * 32 | 0, col(0x4a4c55)); });
  T.pave = tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0x55575e, .07); for (let i = 0; i < 32; i++) { px(g, i, 0, col(0x3a3b40)); px(g, 0, i, col(0x3a3b40)); px(g, i, 16, col(0x3f4046)); px(g, 16, i, col(0x3f4046)); } });
  T.wallpaper = tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0xd3c8b2, .045); for (let k = 0; k < 40; k++) px(g, rnd() * 32 | 0, rnd() * 32 | 0, col(0xbdb19a)); });
  T.lino = tex(16, 16, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(g, x, y, col(((x >> 3) + (y >> 3)) & 1 ? 0x8f7c5e : 0x6c5c45, .93 + rnd() * .12)); });
  T.floorTile = tex(16, 16, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(g, x, y, col(((x >> 3) + (y >> 3)) & 1 ? 0x9a9890 : 0x84827a, .95 + rnd() * .08)); for (let i = 0; i < 16; i++) { px(g, i, 0, col(0x5a5852)); px(g, 0, i, col(0x5a5852)); } });
  T.office = tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0xb9c0b4, .04); for (let y = 20; y < 32; y++) for (let x = 0; x < 32; x++) px(g, x, y, col(0x7f8c84, .96 + rnd() * .06)); px(g, 0, 20, col(0x5a645e), 32, 1); });
  T.carpet = tex(16, 16, (g) => { noise(g, 0, 0, 16, 16, 0x4a4f5e, .14); });
  T.stair = tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0xd2c8b6, .05); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (y < 14) px(g, x, y, col(0x8f9b8a, .95 + rnd() * .06)); px(g, 0, 14, col(0x5a6656), 32, 2); });
  T.night = tex(32, 32, (g) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) px(g, x, y, col(y < 12 ? 0x10142a : 0x1c1f30, .9 + y * .01));
    px(g, 4, 12, col(0x3a3e4e), 24, 20);
    for (let fy = 0; fy < 5; fy++) for (let fx = 0; fx < 5; fx++) { const lit = rnd() < .35; px(g, 6 + fx * 5, 14 + fy * 4, col(lit ? [0xffc870, 0xffe0a0, 0x8db4ff][rnd() * 3 | 0] : 0x151a26), 3, 2); }
  });
  T.gardine = tex(32, 16, (g) => {
    g.clearRect(0, 0, 32, 16);
    for (let y = 0; y < 13; y++) for (let x = 0; x < 32; x++) if ((x % 4 === 0 && y % 2 === 0) || ((x + y) % 8 === 0)) px(g, x, y, 'rgba(255,250,236,0.28)');
    for (let x = 0; x < 32; x++) { const h = 13 + Math.round(1.5 * Math.abs(Math.sin(x * .55))); for (let y = 13; y < h; y++) px(g, x, y, 'rgba(255,250,236,0.45)'); }
  }, true);
}
function facadeTex(bays, floors, litP, base, opts = {}) {
  const C = [0xffcf7a, 0xffb45e, 0xf4e0a2, 0x8db4ff], st = [];
  for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) { const lit = rnd() < litP; st.push({ lit, c: C[lit ? (rnd() < .14 ? 3 : (rnd() * 3 | 0)) : 0], cur: rnd() < .5, k: rnd() }); }
  const draw = (emis) => (g, W, H) => {
    if (emis) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } else noise(g, 0, 0, W, H, base, .06);
    for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
      const x0 = i * 16, y0 = (floors - 1 - f) * 14, s = st[f * bays + i];
      if (!emis) { for (let y = y0; y < y0 + 14; y++) px(g, x0, y, col(base, .74)); for (let x = x0; x < x0 + 16; x++) px(g, x, y0, col(base, .7)); px(g, x0 + 3, y0 + 2, col(base, 1.15), 10, 1); if (s.k > .8) px(g, x0 + 2 + (s.k * 10 | 0), y0 + 11, col(base, .82), 2, 3); }
      if (opts.spaeti && f === 0 && (i === 7 || i === 8)) { px(g, x0 + 1, y0 + 4, col(emis ? 0xe6f2e0 : 0xf0f8ea), 14, 9); continue; }
      if (opts.door && f === 0 && i === 4) { px(g, x0 + 5, y0 + 3, col(emis ? 0xc89a58 : 0xe8c27a), 6, 11); px(g, x0 + 7, y0 + 4, col(0x6a5030), 2, 10); continue; }
      if (!s.lit) { if (!emis) { px(g, x0 + 4, y0 + 3, col(0x151a26), 8, 7); px(g, x0 + 5, y0 + 4, col(0x2c3548)); } continue; }
      px(g, x0 + 4, y0 + 3, col(s.c, emis ? .95 : 1), 8, 7);
      if (s.cur) { px(g, x0 + 4, y0 + 3, col(s.c, .62), 2, 7); px(g, x0 + 10, y0 + 3, col(s.c, .62), 2, 7); }
      px(g, x0 + 8, y0 + 3, col(emis ? s.c : 0x9aa0a8, emis ? .35 : 1), 1, 7);
    }
  };
  return [tex(bays * 16, floors * 14, draw(false)), tex(bays * 16, floors * 14, draw(true))];
}
// chairs for every mark with `seat` (and a table, if the set has none of its own): out of sight until someone sits there or flag `seats`
function seating(s, marks, table) {
  const g = new THREE.Group(), wood = M(0x6a4630), leg = M(0x2a2a2e), seats = Object.keys(marks).filter((k) => marks[k].seat); s.add(g);
  for (const k of seats) {
    const c = new THREE.Group(); c.position.set(marks[k].x, 0, marks[k].z); c.rotation.y = marks[k].ry; g.add(c);
    box(c, 0.42, 0.04, 0.42, wood, 0, 0.37, 0); box(c, 0.42, 0.24, 0.03, wood, 0, 0.8, -0.2);
    for (const x of [-0.19, 0.19]) { box(c, 0.035, 0.9, 0.035, leg, x, 0.45, -0.2); box(c, 0.035, 0.36, 0.035, leg, x, 0.18, 0.18); }
  }
  if (table) {
    box(g, 0.8, 0.04, 0.6, M(0x8a6a48), table.x, 0.74, table.z);
    for (const x of [-0.36, 0.36]) for (const z of [-0.26, 0.26]) box(g, 0.04, 0.72, 0.04, leg, table.x + x, 0.36, table.z + z);
  }
  return (ctx) => { g.visible = ctx.flag('seats') || seats.some(ctx.occupied); };
}
// rain streaks that follow the camera
function makeRain(scene, n = 320) {
  const rm = basic({ color: 0xaab6d4, transparent: true, opacity: 0.45, depthWrite: false, fog: false });
  const rg = new THREE.PlaneGeometry(0.014, 0.5), rain = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(rg, rm); scene.add(m); rain.push({ m, x: -5 + rnd() * 10, y0: rnd() * 16, z: rnd(), sp: 10 + rnd() * 4 }); }
  return (t, cam) => {
    const f = V(); cam.getWorldDirection(f); const r = V(-f.z, 0, f.x).normalize();
    for (const q of rain) {
      const y = cam.position.y - 6 + (((q.y0 - t * q.sp) % 16) + 16) % 16;
      q.m.position.copy(cam.position).addScaledVector(f, 1.2 + q.z * 9).addScaledVector(r, q.x); q.m.position.y = y;
      q.m.lookAt(cam.position.x, y, cam.position.z); q.m.rotation.z = 0.1;
    }
  };
}
function policeCar(parent, x, z, ry) {
  const car = new THREE.Group(); car.position.set(x, 0, z); car.rotation.y = ry; parent.add(car);
  const side = lam({ map: tex(32, 16, (g) => { noise(g, 0, 0, 32, 16, 0xe8eaec, .04); px(g, 0, 6, col(0x2a6ad8), 32, 3); sign(g, 'POLIZEI', 2, 9, 28, 6, col(0x1a3a8a)); px(g, 0, 13, col(0x08080a), 32, 3); }) });
  const top = M(0xe8eaec), glass = M(0x1b2232);
  box(car, 1.82, 0.6, 4.4, [side, side, top, top, top, top], 0, 0.55, 0);
  box(car, 1.6, 0.48, 2.2, [glass, glass, top, top, glass, glass], 0, 1.09, -0.15);
  for (const [wx, wz] of [[-0.86, 1.35], [0.86, 1.35], [-0.86, -1.4], [0.86, -1.4]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 8), M(0x0c0c0e)); w.rotation.z = P / 2; w.position.set(wx, 0.34, wz); car.add(w); }
  const bA = basic({ color: 0x2050ff }), bB = basic({ color: 0x2050ff });
  const la = box(car, 0.3, 0.1, 0.2, bA, -0.25, 1.38, -0.15), lb = box(car, 0.3, 0.1, 0.2, bB, 0.25, 1.38, -0.15);
  const LA = new THREE.PointLight(0x3060ff, 0, 0, 2), LB = new THREE.PointLight(0x3060ff, 0, 0, 2);
  LA.position.set(-0.4, 1.6, 0); LB.position.set(0.4, 1.6, 0); car.add(LA); car.add(LB);
  // headlights (local +z end): a warm key light, so faces stay readable under the blue lights
  for (const sx of [-0.62, 0.62]) box(car, 0.3, 0.1, 0.02, basic({ color: 0xfff2d0 }), sx, 0.66, 2.205);
  const head = new THREE.SpotLight(0xfff0d8, 12, 0, 0.6, 0.7, 2); head.position.set(0, 1.0, 2.3); head.target.position.set(0, 1.1, 6); car.add(head); car.add(head.target);
  return (t, on = true) => {
    head.intensity = on ? 12 : 0;
    const a = on && (Math.floor(t * 6) % 2 === 0), b = on && !a;
    bA.color.setHex(a ? 0x6a9aff : 0x102050); bB.color.setHex(b ? 0x6a9aff : 0x102050);
    LA.intensity = a ? 30 : 0; LB.intensity = b ? 30 : 0;
  };
}

// ================================================================== KITCHEN (Mama's Küche)
export function kitchen() {
  shared(); setSeed(101);
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0a0a0d);
  s.add(new THREE.HemisphereLight(0x7a88b8, 0x2a2018, 1.0));
  const hood = new THREE.PointLight(0xffae5c, 2.6, 0, 2); hood.position.set(0.05, 1.62, -1.72); s.add(hood);
  const win = new THREE.DirectionalLight(0x86a2ff, 0.7); win.position.set(-0.6, 2.2, -4); s.add(win); win.target.position.set(0, 1.2, -0.9); s.add(win.target);
  const fill = new THREE.PointLight(0xffc89a, 2.6, 0, 2); fill.position.set(0.75, 1.95, 0.6); s.add(fill);
  const hall = new THREE.PointLight(0xffd79a, 0, 0, 2); hall.position.set(1.18, 2.25, -2.75); s.add(hall);
  const key = new THREE.DirectionalLight(0xdfe9ff, 0.6); key.position.set(0.5, 2.0, 3.4); s.add(key);   // neutral front light: garment colours stay true under the warm lamps
  const T2 = {
    tiles: tex(32, 32, (g) => { for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) { const x0 = tx * 8, y0 = ty * 8; noise(g, x0, y0, 8, 8, 0xe6d6b2, .03); px(g, x0 + 3, y0 + 2, col(0xb5652a), 2, 1); px(g, x0 + 2, y0 + 3, col(0xb5652a), 4, 2); px(g, x0 + 3, y0 + 5, col(0xb5652a), 2, 1); px(g, x0 + 3, y0 + 3, col(0xe0a040), 2, 2); for (let i = 0; i < 8; i++) { px(g, x0 + i, y0, col(0xb3a487)); px(g, x0, y0 + i, col(0xb3a487)); } } }),
    cab: tex(32, 32, (g) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) px(g, x, y, col(0xc4a06a, .92 + rnd() * .1 + .04 * Math.sin(x * .9))); for (let i = 0; i < 32; i++) { px(g, i, 0, col(0x7a5a34)); px(g, 0, i, col(0x7a5a34)); px(g, 31, i, col(0x8a6a40)); px(g, i, 1, col(0xdcbc88)); } px(g, 10, 5, col(0x4a3a2c), 12, 2); px(g, 0, 28, col(0x2c241c), 32, 4); }),
    granite: tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0x3b3a3f, .12); for (let k = 0; k < 60; k++) px(g, rnd() * 32 | 0, rnd() * 32 | 0, col(rnd() < .5 ? 0x77757c : 0x1f1e22)); }),
    stove: tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0xe6e3dc, .03); for (const [cx, cy, r] of [[8, 8, 5], [24, 8, 4], [8, 24, 4], [24, 24, 5]]) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - cx + .5, y - cy + .5); if (d < r) px(g, x, y, col(d < r - 1.5 ? 0x26262a : 0x4a4a50)); } }),
    oven: tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0xe2dfd6, .03); for (let k = 0; k < 4; k++) px(g, 4 + k * 7, 2, col(0x2a2a2e), 3, 3); px(g, 4, 9, col(0x9aa0a6), 24, 2); px(g, 4, 13, col(0x1a1c22), 24, 14); px(g, 0, 29, col(0x2c241c), 32, 3); }),
    mehl: tex(28, 36, (g) => { noise(g, 0, 0, 28, 36, 0xd8c292, .05); px(g, 0, 0, col(0xb8a070), 28, 4); px(g, 2, 8, col(0xf2ead6), 24, 20); sign(g, 'MEHL', 2, 9, 24, 9, col(0x2a4a8a)); sign(g, '405', 4, 18, 20, 8, col(0xc0302a)); }),
    towel: tex(16, 16, (g) => { noise(g, 0, 0, 16, 16, 0xf2eee4, .03); for (let i = 0; i < 16; i++) { px(g, i, 3, col(0xc0302a)); px(g, i, 12, col(0xc0302a)); px(g, 3, i, col(0xc0302a)); px(g, 12, i, col(0xc0302a)); } }),
    oil: tex(16, 16, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = (x >> 2) & 1, b = (y >> 2) & 1; px(g, x, y, col(a && b ? 0xb0282a : a || b ? 0xd8807a : 0xf4ece4)); } }),
    hallP: tex(32, 32, (g) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) px(g, x, y, col((x >> 2) & 1 ? 0xcbb184 : 0xbda376, .95 + rnd() * .08)); }),
    parquet: tex(32, 32, (g) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) px(g, x, y, col((((x >> 3) + (y >> 1)) & 1) ? 0x8a5a32 : 0x7a4c28, .9 + rnd() * .15)); }),
    clock: tex(24, 24, (g) => { g.clearRect(0, 0, 24, 24); for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const d = Math.hypot(x - 11.5, y - 11.5); if (d < 11.5) px(g, x, y, col(d > 10 ? 0x2a2a2a : 0xf4f0e4)); } for (let k = 0; k < 12; k++) { const a = k / 12 * P * 2; px(g, Math.round(11.5 + Math.sin(a) * 8.5 - .5), Math.round(11.5 - Math.cos(a) * 8.5 - .5), col(0x222222)); } }, false),
    photo: tex(16, 12, (g) => { px(g, 0, 0, col(0x5a3a20), 16, 12); px(g, 1, 1, col(0x8ab0c8), 14, 10); px(g, 1, 8, col(0x6a8a4a), 14, 3); for (const [x, c] of [[3, 0xd0a080], [7, 0xa8714b], [11, 0xd0a080]]) { px(g, x, 4, col(c), 2, 2); px(g, x - 1, 6, col(x === 7 ? 0x141416 : 0x7a3048), 4, 4); } }, false),
  };
  const K = { wall: lam({ map: T.wallpaper }), tiles: lam({ map: T2.tiles }), lino: lam({ map: T.lino }), cab: lam({ map: T2.cab }), granite: lam({ map: T2.granite }), white: M(0xe6e2d8), trim: M(0xd8d0c0), dark: M(0x2a2a2e), steel: M(0xa4a8ae), hall: lam({ map: T2.hallP }), parquet: lam({ map: T2.parquet }), ceil: M(0xcfc8ba) };
  plane(s, 4.8, 5.6, K.lino, 0, 0, 0.8, -P / 2, 0, 12, 14);
  plane(s, 4.8, 5.6, K.ceil, 0, 2.5, 0.8, P / 2);
  plane(s, 5.6, 2.5, K.wall, -2.4, 1.25, 0.8, 0, P / 2, 7, 3);
  plane(s, 5.6, 2.5, K.wall, 2.4, 1.25, 0.8, 0, -P / 2, 7, 3);
  plane(s, 4.8, 2.5, K.wall, 0, 1.25, 3.6, 0, P, 6, 3);
  plane(s, 3.2, 1.0, K.wall, -0.8, 2.0, -2.0, 0, 0, 4, 1.25);
  plane(s, 3.2, 0.6, K.tiles, -0.8, 1.2, -2.0, 0, 0, 4, 0.75);
  plane(s, 3.2, 0.9, K.wall, -0.8, 0.45, -2.0, 0, 0, 4, 1.1);
  plane(s, 0.85, 2.5, K.wall, 1.975, 1.25, -2.0, 0, 0, 1, 3);
  plane(s, 0.75, 0.45, K.wall, 1.175, 2.275, -2.0, 0, 0, 1, 0.6);
  box(s, 0.06, 2.08, 0.14, K.trim, 0.8, 1.04, -2.0); box(s, 0.06, 2.08, 0.14, K.trim, 1.55, 1.04, -2.0); box(s, 0.81, 0.06, 0.14, K.trim, 1.175, 2.08, -2.0);
  plane(s, 1.6, 1.8, K.parquet, 1.3, 0.001, -2.9, -P / 2, 0, 2, 2);
  plane(s, 1.8, 2.5, K.hall, 0.6, 1.25, -2.9, 0, P / 2, 2, 3); plane(s, 1.8, 2.5, K.hall, 2.0, 1.25, -2.9, 0, -P / 2, 2, 3);
  plane(s, 1.4, 2.5, K.hall, 1.3, 1.25, -3.8, 0, 0, 2, 3); plane(s, 1.6, 1.8, K.ceil, 1.3, 2.5, -2.9, P / 2);
  plane(s, 0.34, 0.26, lam({ map: T2.photo }), 1.6, 1.6, -3.79);
  box(s, 0.36, 0.7, 0.14, M(0x2c3a2a), 0.95, 1.38, -3.72);
  const bulbM = basic({ color: 0x6a6458 });
  { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 3, 0, P * 2, 0, P / 2), bulbM); b.rotation.x = P; b.position.set(1.18, 2.49, -2.75); s.add(b); }
  box(s, 3.05, 0.86, 0.58, K.cab, -0.875, 0.43, -1.71); plane(s, 3.05, 0.86, K.cab, -0.875, 0.43, -1.418, 0, 0, 5, 1);
  box(s, 3.1, 0.04, 0.62, K.granite, -0.875, 0.88, -1.69);
  plane(s, 0.5, 0.86, lam({ map: T2.oven }), 0.05, 0.43, -1.415);
  // oven glass: glowing chamber with a tray of croissants, so the insert reads as "something is baking"
  const winTex = tex(48, 32, (g) => {
    for (let y = 0; y < 32; y++) px(g, 0, y, col(0xffb04a, 1.05 - y * 0.012), 48, 1);
    px(g, 0, 0, col(0x9a4a12), 48, 2); px(g, 2, 3, col(0xffe0a0), 44, 1);   // heating element
    px(g, 3, 24, col(0x4a3420), 42, 2); px(g, 3, 26, col(0x2a1e14), 42, 1);  // tray
    for (let k = 0; k < 4; k++) {
      const x = 5 + k * 10, y = 17;
      px(g, x + 1, y, col(0x8a4512), 6, 6); px(g, x, y + 2, col(0x8a4512), 8, 3); px(g, x - 1, y + 4, col(0x7a3c10), 2, 3); px(g, x + 7, y + 4, col(0x7a3c10), 2, 3);
      px(g, x + 2, y + 1, col(0xc8782a), 4, 1); px(g, x + 3, y + 3, col(0x6a3410), 1, 2); px(g, x + 5, y + 2, col(0x6a3410), 1, 2);
    }
  }, false);
  const ovenWin = basic({ map: winTex, color: 0x1a1c22 }); plane(s, 0.37, 0.24, ovenWin, 0.05, 0.36, -1.412);
  const ovenL = new THREE.PointLight(0xff9a3a, 0, 0, 2); ovenL.position.set(0.05, 0.4, -1.1); s.add(ovenL); plane(s, 0.5, 0.5, lam({ map: T2.stove }), 0.05, 0.902, -1.72, -P / 2);
  plane(s, 0.5, 0.4, M(0x5a5e66), -0.57, 0.903, -1.72, -P / 2);
  box(s, 0.03, 0.3, 0.03, K.steel, -0.57, 1.05, -1.93); box(s, 0.03, 0.03, 0.18, K.steel, -0.57, 1.19, -1.86);
  box(s, 1.2, 0.7, 0.34, K.cab, -1.8, 1.95, -1.83); box(s, 0.55, 0.14, 0.42, K.white, 0.05, 1.75, -1.79);
  plane(s, 0.3, 0.08, basic({ color: 0xffe0a8 }), 0.05, 1.679, -1.74, P / 2);
  plane(s, 0.9, 0.93, basic({ map: T.night }), -0.5, 1.585, -1.995);
  for (const [w, h, x, y] of [[1.0, 0.06, -0.5, 2.08], [1.0, 0.06, -0.5, 1.09], [0.06, 1.0, -1.0, 1.585], [0.06, 1.0, 0.0, 1.585], [0.05, 0.93, -0.5, 1.585]]) box(s, w, h, 0.07, K.white, x, y, -1.97);
  plane(s, 0.98, 0.4, basic({ map: T.gardine, transparent: true, alphaTest: 0.1, depthWrite: false }), -0.5, 1.88, -1.95);
  cyl(s, 0.08, 0.1, 0.22, 7, M(0xb0302a), -1.35, 1.01, -1.75);
  box(s, 0.13, 0.26, 0.09, [M(0xc8b282), M(0xc8b282), M(0xb8a070), K.dark, lam({ map: T2.mehl }), M(0xc8b282)], 0.36, 1.03, -1.72, 0, -0.25);
  const tw = lam({ map: T2.towel }); box(s, 0.26, 0.05, 0.34, tw, 0.53, 0.95, -1.7);
  plane(s, 0.22, 0.22, basic({ map: T2.clock, transparent: true, alphaTest: 0.5 }), 1.175, 2.29, -1.985);
  box(s, 0.72, 0.035, 0.72, [K.trim, K.trim, lam({ map: T2.oil }), K.dark, K.trim, K.trim], 1.38, 0.74, 0.0);
  for (const [x, z] of [[1.06, -0.32], [1.7, -0.32], [1.06, 0.32], [1.7, 0.32]]) box(s, 0.04, 0.72, 0.04, K.dark, x, 0.36, z);
  cyl(s, 0.045, 0.042, 0.1, 7, M(0xf0ece4), 1.2, 0.81, -0.1);
  // fridge on the right wall
  box(s, 0.62, 1.7, 0.62, M(0xe8e6e0), 2.05, 0.85, 1.1); box(s, 0.03, 0.5, 0.03, K.steel, 1.73, 1.25, 0.9);
  const marks = { oven: { x: 0.05, z: -1.42, ry: 0 }, stove: { x: 0.06, z: -0.98, ry: -0.18 }, sink: { x: -0.6, z: -1.05, ry: 0.1 }, door: { x: 1.18, z: -2.55, ry: 0 }, doorway: { x: 1.15, z: -1.6, ry: -0.35 }, table: { x: 0.95, z: 0.62, ry: -2.6 }, mid: { x: 0.35, z: -0.25, ry: -0.4 }, fridge: { x: 1.45, z: 1.05, ry: 1.2 },
    seat_l: { x: 0.74, z: 0, ry: 1.1, seat: true }, seat_b: { x: 1.38, z: -0.66, ry: 0, seat: true }, seat_r: { x: 2.0, z: 0, ry: -1.1, seat: true }, seat_f: { x: 1.38, z: 0.68, ry: P, seat: true } };
  const chairs = seating(s, marks);
  return {
    scene: s, amb: 'room', marks,
    bounds: { x: [-2.3, 2.3], y: [0.25, 2.4], z: [-1.9, 3.4] },
    update(t, ctx) { chairs(ctx); const on = ctx.occupied('door') || ctx.occupied('doorway'); hall.intensity = on ? 3.4 : 0; bulbM.color.setHex(on ? 0xfff0c8 : 0x6a6458); const ov = ctx.flag('oven') ? 0.85 + 0.15 * Math.sin(t * 9) : 0; ovenL.intensity = 3 * ov; if (ov) ovenWin.color.setScalar(ov); else ovenWin.color.setHex(0x1a1c22); },
  };
}

// ================================================================== BLOCK at night (exterior)
export function blockNight() {
  shared(); setSeed(202);
  const s = new THREE.Scene(); s.background = new THREE.Color(0x07090f); s.fog = new THREE.Fog(0x11152a, 18, 80);
  s.add(new THREE.HemisphereLight(0x5060a8, 0x161219, 1.1));
  const moon = new THREE.DirectionalLight(0x8a9ae0, 0.55); moon.position.set(-14, 24, 16); s.add(moon);
  const [faA, faAe] = facadeTex(10, 10, .34, 0x6c7282, { spaeti: true, door: true });
  const [faS, faSe] = facadeTex(4, 10, .25, 0x5f6575), [faB, faBe] = facadeTex(10, 11, .3, 0x5a5f70), [faC, faCe] = facadeTex(9, 9, .28, 0x606576);
  plane(s, 260, 120, basic({ map: T.sky, fog: false }), 0, 40, -95);
  plane(s, 220, 220, lam({ map: T.asphalt }), 0, 0, -40, -P / 2, 0, 80, 80);
  plane(s, 40, 3.2, lam({ map: T.pave }), 0, 0.01, -12.3, -P / 2, 0, 20, 1.6);
  const front = lam({ map: faA, emissive: 0xffffff, emissiveMap: faAe }), side = lam({ map: faS, emissive: 0xffffff, emissiveMap: faSe }), roof = M(0x2a2c34);
  box(s, 36, 28, 12, [side, side, roof, roof, front, side], 0, 14, -20);
  const bal = new THREE.InstancedMesh(new THREE.BoxGeometry(3.0, 1.05, 1.1), lam({ map: tex(16, 8, (g) => { noise(g, 0, 0, 16, 8, 0xe2e2e2, .05); px(g, 0, 0, col(0xf4f4f4), 16, 1); for (let x = 0; x < 16; x += 4) px(g, x, 1, col(0xb8b8b8), 1, 6); }) }), 50);
  const tint = [0x7f9ea2, 0xa8806a, 0xb8a678, 0x9ea2ac], m4 = new THREE.Matrix4(); let n = 0;
  for (let f = 1; f < 10; f++) for (let i = 0; i < 10; i += 2) { m4.makeTranslation(-18 + 3.6 * i + 1.8, f * 2.8 + 0.53, -13.45); bal.setMatrixAt(n, m4); bal.setColorAt(n, new THREE.Color(tint[(f + i / 2) % 4])); n++; }
  bal.count = n; s.add(bal);
  const kaiWin = tex(48, 38, (g) => { for (let y = 0; y < 38; y++) for (let x = 0; x < 48; x++) px(g, x, y, col(0xffc06a, .78 + .32 * (1 - y / 38) + (rnd() - .5) * .05)); const S = 0x24150c; for (let y = 10; y < 19; y++) for (let x = 21; x < 29; x++) if (!((y === 10 || y === 18) && (x === 21 || x === 28))) px(g, x, y, col(S)); for (let x = 21; x < 29; x++) if (rnd() < .6) px(g, x, 9, col(S)); px(g, 23, 19, col(S), 4, 2); for (let y = 21; y < 38; y++) { const w = Math.min(10, 6 + (y - 21)); px(g, 25 - w, y, col(S), w * 2, 1); } for (let k = 0; k <= 12; k++) px(g, 13 + Math.round(k * .5), 27 - k, col(S), 3, 2); px(g, 19, 12, col(S), 3, 4); px(g, 21, 11, col(0xbfe0ff), 1, 4); for (let y = 10; y < 19; y++) px(g, 28, y, col(0x6a4428)); for (let x = 0; x < 48; x++) for (let y = 0; y < 9; y++) if (((x + y * 2) % 4 === 0)) px(g, x, y, col(0xfff4dc, .95)); for (let y = 0; y < 38; y++) { px(g, 0, y, col(0xd8d8d0)); px(g, 47, y, col(0xd8d8d0)); px(g, 24, y, col(0xd8d8d0)); } }, false);
  plane(s, 1.8, 1.4, basic({ map: kaiWin }), 1.8, 9.9, -13.94);
  box(s, 2.6, 0.12, 1.4, M(0x3a3c44), -1.8, 3.0, -13.3);
  const spT = tex(40, 10, (g) => { px(g, 0, 0, col(0x0c0c10), 40, 10); sign(g, 'SPÄTI', 4, 1, 32, 8, col(0x5dff8a)); px(g, 0, 0, col(0xff4a5a), 40, 1); px(g, 0, 9, col(0xff4a5a), 40, 1); }, false);
  plane(s, 3.0, 0.75, basic({ map: spT }), 7.2, 3.2, -13.9);
  const spL = new THREE.PointLight(0x5dff8a, 6, 0, 2); spL.position.set(7.2, 2.6, -12.4); s.add(spL);
  const entL = new THREE.PointLight(0xffc27a, 5, 0, 2); entL.position.set(-1.8, 2.7, -12.6); s.add(entL);
  box(s, 32, 31, 12, lam({ map: faB, emissive: 0xffffff, emissiveMap: faBe }), -27, 15.5, -46);
  box(s, 28, 25, 12, lam({ map: faC, emissive: 0xffffff, emissiveMap: faCe }), 26, 12.5, -44);
  const pole = M(0x3a3c42);
  box(s, 0.16, 5.4, 0.16, pole, -3.6, 2.7, 1.5); box(s, 1.0, 0.1, 0.1, pole, -3.15, 5.35, 1.5); box(s, 0.7, 0.16, 0.34, pole, -2.7, 5.28, 1.5);
  plane(s, 0.6, 0.26, basic({ color: 0xffd08a }), -2.7, 5.19, 1.5, P / 2);
  const lamp = new THREE.PointLight(0xff9a45, 150, 0, 2); lamp.position.set(-2.7, 5.0, 1.5); s.add(lamp);
  // Milo's car (rear three-quarter to camera)
  const car = new THREE.Group(); car.position.set(-1.6, 0, -1.8); car.rotation.y = 0.42; s.add(car);
  const cs = lam({ map: tex(32, 16, (g) => { noise(g, 0, 0, 32, 16, 0x15161b, .25); px(g, 0, 3, col(0x30323a), 32, 1); px(g, 0, 13, col(0x08080a), 32, 3); }) });
  const cr = lam({ map: tex(32, 16, (g) => { noise(g, 0, 0, 32, 16, 0x15161b, .2); px(g, 1, 3, col(0xff2a2a), 7, 3); px(g, 24, 3, col(0xff2a2a), 7, 3); px(g, 8, 4, col(0x26272e), 16, 1); px(g, 0, 13, col(0x08080a), 32, 3); }) });
  const ctop = M(0x1c1d23), cg = M(0x1b2232);
  box(car, 1.82, 0.6, 4.4, [cs, cs, ctop, ctop, cr, cr], 0, 0.55, 0); box(car, 1.6, 0.48, 2.2, [cg, cg, ctop, ctop, cg, cg], 0, 1.09, -0.15);
  for (const [x, z] of [[-0.86, 1.35], [0.86, 1.35], [-0.86, -1.4], [0.86, -1.4]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 8), M(0x0c0c0e)); w.rotation.z = P / 2; w.position.set(x, 0.34, z); car.add(w); }
  plane(car, 0.52, 0.13, basic({ map: tex(32, 8, (g) => { px(g, 0, 0, col(0xf2f2ee), 32, 8); px(g, 0, 0, col(0x2a4ab0), 4, 8); sign(g, 'B PA 405', 5, 1, 26, 7, col(0x111111)); }, false) }), 0, 0.42, 2.205);
  for (const sd of [-1, 1]) plane(car, 0.3, 0.1, basic({ color: 0xff3020 }), sd * 0.68, 0.72, 2.206);
  // trunk lid (opens for the 'trunk' prop)
  const lid = new THREE.Group(); lid.position.set(0, 0.86, 1.3); car.add(lid);
  box(lid, 1.78, 0.05, 0.9, ctop, 0, 0, 0.45);
  const trunkGlow = new THREE.PointLight(0xffe6b0, 0, 0, 2); trunkGlow.position.set(0, 1.5, 1.75); car.add(trunkGlow);
  const trays = new THREE.Group(); trays.visible = false; car.add(trays);
  const trayM = M(0x9aa0a6), crA = M(0xd99a45), crB = M(0xb8722c);
  for (let i = 0; i < 3; i++) for (let r = 0; r < 2; r++) {
    const tx = -0.56 + i * 0.56, tz = 1.62 + r * 0.37;
    for (let j = 0; j < 3; j++) box(trays, 0.52, 0.02, 0.36, trayM, tx, 0.87 + j * 0.05, tz);   // a stack of trays
    for (let k = 0; k < 6; k++) { const c = croissant(crA, crB); c.position.set(tx - 0.16 + (k % 3) * 0.16, 1.0, tz - 0.08 + (k / 3 | 0) * 0.16); c.rotation.y = 0.3 * Math.sin(i * 3 + r * 5 + k); trays.add(c); }
  }
  for (const [x, c] of [[4.4, 0x2f5a36], [5.6, 0x3a3e48], [6.8, 0x2f5a36]]) { box(s, 1.0, 1.15, 0.9, M(c), x, 0.58, -10.6); box(s, 1.06, 0.08, 0.96, M(0x22242a), x, 1.19, -10.6, 0.06); }
  box(s, 0.3, 2.2, 0.3, M(0x2a2018), -7.5, 1.1, -5.5);
  for (const [x, y, z, r] of [[-7.5, 3.6, -5.5, 1.9], [-6.8, 4.8, -5.2, 1.3], [-8.3, 4.4, -6.1, 1.4]]) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), M(0x18301f)); l.position.set(x, y, z); s.add(l); }
  const graffiti = tex(64, 32, (g) => { noise(g, 0, 0, 64, 32, 0x6a6d74, .08); for (let x = 0; x < 64; x += 16) for (let y = 0; y < 32; y++) px(g, x, y, col(0x505259)); const o = textMask('kochen', '22px Script', 64, 30, 90); stamp(g, o.map(([x, y]) => [x + 1, y + 2]), 0, 0, col(0x111111)); stamp(g, o, 0, 0, col(0xff5fa8)); });
  box(s, 5.0, 1.25, 0.32, [M(0x55585f), M(0x55585f), M(0x6a6d74), pole, lam({ map: graffiti }), pole], 5.3, 0.62, 5.0);
  const rain = makeRain(s);
  const police = policeCar(s, 3.2, 3.6, -2.2); const polG = s.children[s.children.length - 1];
  return {
    scene: s, amb: 'rain',
    marks: { entrance: { x: -1.8, z: -12.1, ry: 0.15 }, car: { x: -0.45, z: 0.75, ry: 0.42 + P }, car_side: { x: 0.2, z: -1.2, ry: -1.4 }, street: { x: 1.0, z: 2.6, ry: -2.7 }, lamp: { x: -3.1, z: 2.3, ry: 0.4 }, bins: { x: 5.2, z: -9.5, ry: 0.1 }, wall: { x: 5.0, z: 5.9, ry: P }, police: { x: 2.2, z: 2.6, ry: -2.4 } },
    bounds: { x: [-12, 12], y: [0.3, 30], z: [-11, 14] },
    update(t, ctx) {
      rain(t, ctx.cam);
      const pol = ctx.flag('police'); polG.visible = pol; police(t, pol);
      // trunk: opens during the shot (slow: over 2.6 s); trunk_open: already open (shots after the reveal)
      const open = ctx.flag('trunk_open'), trunk = open || ctx.flag('trunk'), k = open ? 1 : smooth(0, ctx.flag('slow') ? 2.6 : 1.4, ctx.shotT);
      lid.rotation.x = trunk ? -1.15 * k : 0; trays.visible = trunk && k > 0.2; trays.position.y = -0.24 * (1 - smooth(0.3, 1, k)); trunkGlow.intensity = trunk ? 1.4 * k : 0;   // trays rise out of the body as the lid lifts, never through it
    },
    // crane up the block and dive into Kai's window (k: 0..1 over the shot)
    establish(k, cam, t) {
      const a = smooth(0.0, 0.84, k), b = Math.pow(k, 1.7);
      cam.position.set(lerp(4.2, 1.82, a), lerp(1.7, 9.85, a), lerp(25, -10.2, b));
      cam.lookAt(lerp(0.6, 1.8, a), lerp(8.5, 9.9, smooth(0, 0.7, k)), -14);
      cam.rotation.z += 0.03 * Math.sin(t * 0.9) * (1 - a); cam.fov = lerp(62, 44, a);
    },
  };
}

// ================================================================== FENSTER (Herr Krause at his window, seen from outside)
export function fenster() {
  shared(); setSeed(303);
  const s = new THREE.Scene(); s.background = new THREE.Color(0x07090f); s.fog = new THREE.Fog(0x11152a, 6, 30);
  s.add(new THREE.HemisphereLight(0x4a58a0, 0x161219, 0.8));
  const room = new THREE.PointLight(0xffc27a, 7, 0, 2); room.position.set(0.6, 2.2, -1.6); s.add(room);
  const face = new THREE.PointLight(0xffd8b0, 2.2, 0, 2); face.position.set(0.2, 1.9, 0.9); s.add(face);
  const tv = new THREE.PointLight(0x7aa8ff, 0, 0, 2); tv.position.set(-1.2, 1.0, -1.0); s.add(tv);
  const street = new THREE.PointLight(0xff9a45, 3, 0, 2); street.position.set(1.8, 3.2, 2.2); s.add(street);
  const fac = tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0x6c7282, .06); for (let y = 0; y < 32; y += 8) px(g, 0, y, col(0x5a5f6c), 32, 1); });
  const F = lam({ map: fac });
  // wall at z=0 with a window hole x[-0.6,0.6] y[1.0,2.1]
  plane(s, 4, 1.0, F, 0, 0.5, 0, 0, 0, 4, 1); plane(s, 4, 1.9, F, 0, 3.05, 0, 0, 0, 4, 2);
  plane(s, 1.4, 1.1, F, -1.3, 1.55, 0, 0, 0, 1.4, 1.1); plane(s, 1.4, 1.1, F, 1.3, 1.55, 0, 0, 0, 1.4, 1.1);
  const W = M(0xe8e6e0);
  box(s, 1.36, 0.08, 0.3, W, 0, 0.98, 0.05); box(s, 1.3, 0.06, 0.12, W, 0, 2.12, 0); box(s, 0.06, 1.14, 0.12, W, -0.63, 1.55, 0); box(s, 0.06, 1.14, 0.12, W, 0.63, 1.55, 0);
  const sw = new THREE.Group(); sw.position.set(0.62, 1.55, -0.02); sw.rotation.y = -1.2; s.add(sw);   // open casement
  box(sw, 0.06, 1.1, 0.06, W, 0, 0, 0); box(sw, 0.6, 0.06, 0.06, W, -0.3, 0.52, 0); box(sw, 0.6, 0.06, 0.06, W, -0.3, -0.52, 0);
  plane(sw, 0.56, 1.0, basic({ color: 0x8aa0c0, transparent: true, opacity: 0.25 }), -0.3, 0, 0);
  // the room behind
  const wp = lam({ map: tex(16, 16, (g) => { noise(g, 0, 0, 16, 16, 0xc9b98a, .04); for (let y = 0; y < 16; y += 4) for (let x = (y >> 2) & 1 ? 2 : 0; x < 16; x += 4) px(g, x, y, col(0x9a7a5a)); }) });
  plane(s, 3.6, 2.6, wp, 0, 1.3, -3.0, 0, 0, 6, 4); plane(s, 3.0, 2.6, wp, -1.8, 1.3, -1.5, 0, P / 2, 5, 4); plane(s, 3.0, 2.6, wp, 1.8, 1.3, -1.5, 0, -P / 2, 5, 4);
  plane(s, 3.6, 3.0, M(0x6a4a32), 0, 0, -1.5, -P / 2); plane(s, 3.6, 3.0, M(0xe8e0cc), 0, 2.6, -1.5, P / 2);
  // curtains, sill clutter, picture, wall unit
  const cur = lam({ map: tex(8, 32, (g) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 8; x++) px(g, x, y, col(0xd8c080, (x % 3 ? 1 : .8))); }) });
  box(s, 0.3, 1.2, 0.05, cur, -0.5, 1.55, -0.25); box(s, 0.3, 1.2, 0.05, cur, 0.5, 1.55, -0.25);
  const pot = M(0xb0603a); cyl(s, 0.06, 0.05, 0.1, 6, pot, -0.42, 1.07, 0.08); { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), M(0x2f6a36)); l.position.set(-0.42, 1.2, 0.08); s.add(l); }
  // garden gnome on the sill
  const gn = new THREE.Group(); gn.position.set(0.36, 1.02, 0.1); s.add(gn);
  cyl(gn, 0.04, 0.05, 0.08, 6, M(0x2a5ab0), 0, 0.04, 0); { const h = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 6), M(0xc0302a)); h.position.y = 0.16; gn.add(h); } box(gn, 0.05, 0.05, 0.05, M(0xe8b090), 0, 0.105, 0); box(gn, 0.05, 0.04, 0.02, M(0xf2f2ee), 0, 0.085, 0.025);
  box(s, 1.6, 1.8, 0.4, M(0x6a4a2a), -0.6, 0.9, -2.8); box(s, 0.5, 0.36, 0.3, M(0x1a1a1e), -1.2, 0.9, -1.0);
  const tvScreen = basic({ color: 0x3a5a9a }); plane(s, 0.42, 0.3, tvScreen, -1.0, 0.9, -1.0, 0, P / 2 - 0.4);
  plane(s, 0.4, 0.3, lam({ map: tex(16, 12, (g) => { px(g, 0, 0, col(0x5a3a20), 16, 12); px(g, 1, 1, col(0x6a8ab0), 14, 10); px(g, 4, 3, col(0xe8e8e8), 6, 5); }, false) }), 0.8, 1.7, -2.98);
  const rain = makeRain(s, 220);
  return {
    scene: s, amb: 'rain',
    marks: { window: { x: 0, z: -0.42, ry: 0 }, room: { x: 0.7, z: -1.8, ry: 0.3 } },
    bounds: { x: [-3, 3], y: [0.6, 4], z: [-2.8, 5] },
    update(t, ctx) { rain(t, ctx.cam); const f = 0.6 + 0.4 * Math.sin(t * 13) * Math.sin(t * 3.7); tv.intensity = 1.2 * f; tvScreen.color.setRGB(0.25 * f + 0.1, 0.35 * f + 0.1, 0.6 * f + 0.2); },
  };
}

// ================================================================== REVIER (police office, "Operation Croissant")
export function revier() {
  shared(); setSeed(404);
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0a0c10);
  s.add(new THREE.HemisphereLight(0xb8c8d8, 0x2a2a2a, 0.9));
  const tube = new THREE.PointLight(0xe8f4ff, 3.2, 0, 2); tube.position.set(0, 2.5, -0.4); s.add(tube);
  const desk = new THREE.PointLight(0xffd08a, 1.6, 0, 2); desk.position.set(1.4, 1.3, -1.4); s.add(desk);
  const blue = new THREE.PointLight(0x4060ff, 0, 0, 2); blue.position.set(-2.2, 1.6, 0.3); s.add(blue);
  const W = lam({ map: T.office });
  plane(s, 5, 5, lam({ map: T.carpet }), 0, 0, 0, -P / 2, 0, 10, 10); plane(s, 5, 5, M(0xd8dcd4), 0, 2.7, 0, P / 2);
  plane(s, 5, 2.7, W, 0, 1.35, -2.5, 0, 0, 5, 2.7); plane(s, 5, 2.7, W, -2.5, 1.35, 0, 0, P / 2, 5, 2.7); plane(s, 5, 2.7, W, 2.5, 1.35, 0, 0, -P / 2, 5, 2.7); plane(s, 5, 2.7, W, 0, 1.35, 2.5, 0, P, 5, 2.7);
  // fluorescent tubes
  for (const x of [-0.8, 0.8]) { box(s, 1.2, 0.05, 0.2, M(0xd8dcd4), x, 2.67, -0.4); plane(s, 1.1, 0.12, basic({ color: 0xf0f8ff }), x, 2.64, -0.4, P / 2); }
  // pinboard: OPERATION CROISSANT
  const board = tex(96, 56, (g) => {
    noise(g, 0, 0, 96, 56, 0xb08a5a, .12); for (let i = 0; i < 96; i++) { px(g, i, 0, col(0x5a4030)); px(g, i, 55, col(0x5a4030)); } for (let i = 0; i < 56; i++) { px(g, 0, i, col(0x5a4030)); px(g, 95, i, col(0x5a4030)); }
    px(g, 18, 2, col(0xf4f0e4), 60, 15); sign(g, 'OPERATION', 19, 3, 58, 7, col(0xb02020), '700 7px Inter', 100); sign(g, 'CROISSANT', 19, 10, 58, 7, col(0xb02020), '700 7px Inter', 100);   // two lines: one line at 8px was clipped to 'IATION CROISS'
    const ph = (x, y, c, lbl) => { px(g, x, y, col(0xf2f2ee), 18, 20); px(g, x + 2, y + 2, col(c), 14, 12); if (lbl) sign(g, lbl, x, y + 14, 18, 6, col(0x1a1a1a), '700 6px Inter', 90); };
    ph(8, 18, 0x2a2a2e, 'KAI?'); ph(38, 22, 0xd8963a, ''); ph(68, 16, 0x15161b, 'B PA'); ph(52, 38, 0x6c7282, 'BLOCK');
    for (let k = 0; k < 4; k++) px(g, 10 + k * 22, 18 + (k & 1) * 4, col(0xd02020), 2, 2);
    const line = (x0, y0, x1, y1) => { for (let i = 0; i <= 40; i++) px(g, Math.round(lerp(x0, x1, i / 40)), Math.round(lerp(y0, y1, i / 40)), col(0xd02020)); };
    line(17, 28, 47, 32); line(47, 32, 77, 26); line(47, 32, 61, 48); line(17, 28, 61, 48);
    sign(g, '?', 28, 40, 10, 10, col(0xd02020), '700 10px Inter', 100);
  }, false);
  plane(s, 1.9, 1.1, lam({ map: board }), -0.6, 1.55, -2.48);
  // window with blinds (left wall)
  const blinds = tex(16, 32, (g) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) px(g, x, y, col(y % 3 === 0 ? 0x1a2236 : 0xc8ccc4, .95 + rnd() * .06)); }, false);
  plane(s, 1.3, 1.2, lam({ map: blinds, emissive: 0x101828 }), -2.48, 1.6, 0.2, 0, P / 2);
  // desk with CRT, files, lamp, mug
  const wood = M(0x7a5a3a), grey = M(0x8a8e92);
  box(s, 1.6, 0.06, 0.8, wood, 0.9, 0.76, -1.5); for (const [x, z] of [[0.15, -1.85], [1.65, -1.85], [0.15, -1.15], [1.65, -1.15]]) box(s, 0.05, 0.76, 0.05, grey, x, 0.38, z);
  box(s, 0.44, 0.4, 0.42, M(0xd8d4c4), 1.25, 1.0, -1.65); const scr = basic({ color: 0x2a6a4a }); plane(s, 0.34, 0.27, scr, 1.25, 1.02, -1.438);
  box(s, 0.4, 0.03, 0.14, M(0xd8d4c4), 1.2, 0.8, -1.3);
  for (let k = 0; k < 3; k++) box(s, 0.26, 0.05, 0.34, M([0xc8a050, 0xd8c890, 0x8aa0c0][k]), 0.45, 0.82 + k * 0.05, -1.55, 0, 0.1 * k);
  cyl(s, 0.045, 0.042, 0.1, 7, M(0xf0ece4), 0.75, 0.84, -1.3);
  box(s, 0.5, 0.9, 0.5, M(0x3a3e46), 0.9, 0.45, -2.15);   // chair back
  box(s, 0.5, 1.3, 0.6, M(0x6a7078), 2.15, 0.65, -2.1);   // filing cabinet
  box(s, 0.9, 2.0, 0.06, M(0x8a6a4a), 2.47, 1.0, 1.4, 0, P / 2);
  const kripo = tex(32, 16, (g) => { noise(g, 0, 0, 32, 16, 0xc8d0d4, .03); sign(g, 'KRIPO', 2, 4, 28, 9, col(0x1a2a4a)); }, false);
  plane(s, 0.5, 0.28, lam({ map: kripo }), 2.44, 1.5, 1.4, 0, -P / 2);
  const marks = { desk: { x: 0.9, z: -2.0, ry: 0 }, front: { x: 0.85, z: -0.6, ry: P }, board: { x: -1.75, z: -1.75, ry: 0.55 }, mid: { x: -0.2, z: -0.2, ry: -0.3 }, door: { x: 2.0, z: 1.4, ry: -1.8 },
    seat_l: { x: -1.75, z: -0.7, ry: 1.1, seat: true }, seat_b: { x: -1.05, z: -1.35, ry: 0, seat: true }, seat_r: { x: -0.35, z: -0.7, ry: -1.1, seat: true } };
  const chairs = seating(s, marks, { x: -1.05, z: -0.7 });   // interrogation table in front of the pinboard
  return {
    scene: s, amb: 'office', marks,
    bounds: { x: [-2.4, 2.4], y: [0.3, 2.6], z: [-2.4, 2.4] },
    update(t, ctx) { chairs(ctx); const fl = (Math.sin(t * 37) > 0.97) ? 0.4 : 1; tube.intensity = 3.2 * fl; scr.color.setRGB(0.15, 0.4 + 0.05 * Math.sin(t * 20), 0.28); blue.intensity = ctx.flag('police') ? (Math.floor(t * 6) % 2 ? 6 : 0) : 0; },
  };
}

// ================================================================== SPÄTI (corner shop, inside)
export function spaeti() {
  shared(); setSeed(505);
  const s = new THREE.Scene(); s.background = new THREE.Color(0x07090f);
  s.add(new THREE.HemisphereLight(0xe0e8f0, 0x2a2a30, 1.0));
  const tube = new THREE.PointLight(0xf4fff0, 3.4, 0, 2); tube.position.set(0, 2.45, -0.3); s.add(tube);
  const fridgeL = new THREE.PointLight(0x9ad8ff, 3, 0, 2); fridgeL.position.set(1.7, 1.2, -1.0); s.add(fridgeL);
  const neonL = new THREE.PointLight(0x5dff8a, 2.5, 0, 2); neonL.position.set(0, 2.0, 1.9); s.add(neonL);
  const wall = M(0xd8d4c8);
  plane(s, 4.4, 4.7, lam({ map: T.floorTile }), 0, 0, -0.15, -P / 2, 0, 9, 9); plane(s, 4.4, 4.7, M(0xe0ddd4), 0, 2.6, -0.15, P / 2);
  plane(s, 4.4, 2.6, wall, 0, 1.3, -2.5); plane(s, 4.7, 2.6, wall, -2.2, 1.3, -0.15, 0, P / 2); plane(s, 4.7, 2.6, wall, 2.2, 1.3, -0.15, 0, -P / 2);
  // front: glass door + window with neon
  plane(s, 4.4, 0.5, wall, 0, 2.35, 2.2, 0, P); plane(s, 4.4, 0.6, wall, 0, 0.3, 2.2, 0, P);
  plane(s, 4.4, 1.5, basic({ map: T.night }), 0, 1.35, 2.22, 0, P);
  const neon = tex(32, 12, (g) => { g.clearRect(0, 0, 32, 12); sign(g, '24/7', 4, 1, 24, 10, col(0x5dff8a)); }, false);
  plane(s, 0.8, 0.3, basic({ map: neon, transparent: true, alphaTest: 0.5 }), 0.9, 1.75, 2.18, 0, P);
  // shelves on the back wall with snacks and bottles
  const snacks = tex(64, 32, (g) => { px(g, 0, 0, col(0xb8bcc0), 64, 32); for (let r = 0; r < 4; r++) { px(g, 0, r * 8 + 7, col(0x7a7e84), 64, 1); for (let x = 1; x < 63;) { const w = 3 + (rnd() * 4 | 0); px(g, x, r * 8 + 1 + (rnd() * 2 | 0), col([0xd03a3a, 0x3a7ad0, 0xe0c040, 0x3ab060, 0xe07a2a, 0x8a3ac0, 0xf0f0f0][rnd() * 7 | 0]), w, 6 - (rnd() * 2 | 0)); x += w + 1; } } }, false);
  box(s, 3.4, 2.0, 0.35, [wall, wall, wall, wall, lam({ map: snacks }), wall], 0.2, 1.05, -2.3);
  // drink fridges on the right wall (glowing)
  const drinks = tex(32, 48, (g) => { px(g, 0, 0, col(0x203040), 32, 48); for (let r = 0; r < 5; r++) { px(g, 0, r * 9 + 8, col(0x8a9aa8), 32, 1); for (let x = 1; x < 31; x += 3) px(g, x, r * 9 + 2, col([0xe03030, 0x30a0e0, 0xf0c030, 0x40c060, 0xf0f0f0][(x + r) % 5]), 2, 6); } }, false);
  for (const z of [-1.6, -0.6]) box(s, 0.6, 2.0, 0.95, [M(0x2a2e34), lam({ map: drinks, emissive: 0xffffff, emissiveMap: drinks, emissiveIntensity: 0.35 }), M(0x2a2e34), M(0x2a2e34), M(0x2a2e34), M(0x2a2e34)], 1.95, 1.0, z);
  // counter on the left with register, candy and the lotto board behind
  box(s, 0.7, 1.0, 2.2, M(0x6a4a3a), -1.15, 0.5, -0.9); box(s, 0.76, 0.04, 2.26, M(0x2a2a2e), -1.15, 1.02, -0.9);
  box(s, 0.3, 0.18, 0.28, M(0x3a3a40), -1.25, 1.13, -1.3); box(s, 0.22, 0.12, 0.02, basic({ color: 0x5dff8a }), -1.18, 1.2, -1.18);
  for (let k = 0; k < 5; k++) box(s, 0.12, 0.08, 0.2, M([0xd03a3a, 0xe0c040, 0x3a7ad0, 0x3ab060, 0xe07a2a][k]), -1.0, 1.08, -0.5 + k * 0.12);
  const cigs = tex(96, 64, (g) => { px(g, 0, 0, col(0x2a2a2e), 96, 64); for (let y = 2; y < 62; y += 5) { px(g, 0, y + 4, col(0x8a8e92), 96, 1); for (let x = 1; x < 95; x += 3) px(g, x, y, col([0xe8e8e8, 0xd03030, 0x3050b0, 0xe0c040, 0x30a050][(x * 7 + y) % 5]), 2, 4); } }, false);
  plane(s, 1.4, 0.9, lam({ map: cigs }), -2.18, 1.6, -0.9, 0, P / 2);
  return {
    scene: s, amb: 'shop',
    marks: { counter_in: { x: -1.75, z: -0.9, ry: P / 2 }, counter: { x: -0.5, z: -0.8, ry: -P / 2 }, fridge: { x: 1.2, z: -1.1, ry: P / 2 }, door: { x: 0.3, z: 1.5, ry: P }, mid: { x: 0.3, z: -0.1, ry: -0.6 }, shelf: { x: 0.4, z: -1.6, ry: P } },
    bounds: { x: [-2.1, 2.1], y: [0.3, 2.5], z: [-2.4, 2.1] },
    update(t) { tube.intensity = Math.sin(t * 29) > 0.985 ? 1.2 : 3.4; neonL.intensity = 2.2 + 0.3 * Math.sin(t * 50); },
  };
}

// ================================================================== TREPPENHAUS (stairwell)
export function treppenhaus() {
  shared(); setSeed(606);
  const s = new THREE.Scene(); s.background = new THREE.Color(0x07090f);
  s.add(new THREE.HemisphereLight(0x8890a0, 0x201a14, 0.7));
  const lampL = new THREE.PointLight(0xffd8a0, 3.0, 0, 2); lampL.position.set(0.2, 2.6, -0.2); s.add(lampL);
  const W = lam({ map: T.stair });
  plane(s, 3.2, 5.6, lam({ map: T.floorTile }), 0, 0, 0.6, -P / 2, 0, 6, 10); plane(s, 3.2, 5.6, M(0xd8d0c0), 0, 2.9, 0.6, P / 2);
  plane(s, 3.2, 2.9, W, 0, 1.45, -2.2, 0, 0, 3, 2.9); plane(s, 5.6, 2.9, W, -1.6, 1.45, 0.6, 0, P / 2, 5.6, 2.9); plane(s, 5.6, 2.9, W, 1.6, 1.45, 0.6, 0, -P / 2, 5.6, 2.9);
  // stairs going up along the left wall
  const step = M(0x8a8a86), nose = M(0x5a5a56);
  for (let i = 0; i < 9; i++) { box(s, 1.0, 0.17, 0.3, step, -1.08, 0.085 + i * 0.17, 1.6 - i * 0.3); box(s, 1.0, 0.02, 0.04, nose, -1.08, 0.17 + i * 0.17, 1.75 - i * 0.3); }
  box(s, 1.0, 0.1, 1.2, step, -1.08, 1.53, -1.45);
  for (let i = 0; i < 9; i++) box(s, 0.03, 0.9, 0.03, M(0x2a2a2e), -0.56, 0.6 + i * 0.17, 1.6 - i * 0.3);
  { const rail = box(s, 0.05, 0.05, 3.2, M(0x6a3a2a), -0.56, 1.5, 0.25); rail.rotation.x = Math.atan2(0.17, 0.3); rail.position.y = 1.05 + 0.75; }
  // apartment door (back wall) with nameplate and peephole
  box(s, 0.95, 2.05, 0.06, M(0x6a4a30), 0.55, 1.025, -2.17);
  const np = tex(24, 8, (g) => { px(g, 0, 0, col(0xc8b070), 24, 8); sign(g, 'KRAUSE', 1, 1, 22, 6, col(0x2a2020), '700 6px Inter', 90); }, false);
  plane(s, 0.24, 0.08, lam({ map: np }), 0.55, 1.5, -2.135);
  box(s, 0.05, 0.05, 0.02, M(0xc8b070), 0.8, 1.0, -2.13);
  // mailboxes on the right wall
  const mb = tex(32, 24, (g) => { px(g, 0, 0, col(0x9aa0a6), 32, 24); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { px(g, x * 8 + 1, y * 8 + 1, col(0xb8bec4), 6, 6); px(g, x * 8 + 2, y * 8 + 2, col(0x2a2a2e), 4, 1); px(g, x * 8 + 2, y * 8 + 5, col(0xf2f2ee), 4, 1); } }, false);
  box(s, 0.12, 0.6, 0.9, [lam({ map: mb }), lam({ map: mb }), M(0x8a8e92), M(0x8a8e92), M(0x8a8e92), M(0x8a8e92)], 1.54, 1.35, 0.3);
  const tag = tex(32, 16, (g) => { g.clearRect(0, 0, 32, 16); const o = textMask('405', '12px Script', 30, 14, 90); stamp(g, o, 1, 1, col(0x2a6ad8)); }, false);
  plane(s, 0.7, 0.35, basic({ map: tag, transparent: true, alphaTest: 0.5 }), 1.58, 1.8, 1.4, 0, -P / 2);
  // timer switch glow, ceiling lamp, small window up the stairs
  box(s, 0.08, 0.1, 0.02, basic({ color: 0xff9a3a }), 1.58, 1.3, 1.2, 0, -P / 2);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 3, 0, P * 2, 0, P / 2), basic({ color: 0xfff0d0 })); bowl.rotation.x = P; bowl.position.set(0.2, 2.9, -0.2); s.add(bowl);
  plane(s, 0.5, 0.6, basic({ map: T.night }), -1.58, 2.2, -1.2, 0, P / 2);
  // flag day: morning light through the window up the stairs
  const dayWin = plane(s, 0.5, 0.6, basic({ color: 0xdcecff }), -1.575, 2.2, -1.2, 0, P / 2), dayL = new THREE.DirectionalLight(0xe4eeff, 0); dayL.position.set(-2.2, 2.6, 2.4); s.add(dayL);
  return {
    scene: s, amb: 'stair',
    marks: { door: { x: 0.55, z: -1.75, ry: 0 }, landing: { x: 0.35, z: 0.2, ry: -0.3 }, stairs: { x: -1.08, z: -0.1, ry: 0.2, y: 1.02 }, mailbox: { x: 1.1, z: 0.5, ry: P / 2 }, bottom: { x: -0.8, z: 2.2, ry: P } },
    bounds: { x: [-1.5, 1.5], y: [0.3, 2.8], z: [-2.1, 3.3] },
    update(t, ctx) { const flick = ctx.flag('flicker') && (Math.sin(t * 23) > 0.6 || Math.sin(t * 7.3) > 0.9); lampL.intensity = flick ? 0.3 : 3.0; bowl.material.color.setHex(flick ? 0x5a5448 : 0xfff0d0); const day = ctx.flag('day'); dayWin.visible = day; dayL.intensity = day ? 1.3 : 0; },
  };
}

// ================================================================== BACKSTUBE (Omas alte Bäckerei an der Blockecke)
// flags: empty = abandoned (dust sheet over the counter, ZU VERMIETEN in the window, dimmer) · full = croissants on the
// rack, in the display and on the bench · oven = deck oven glowing · fire = flames out of the oven (flashback 1986) · flicker = old tube flickers
export function backstube() {
  shared(); setSeed(707);
  const s = new THREE.Scene(); s.background = new THREE.Color(0x07090f);
  const hemi = new THREE.HemisphereLight(0xe8e4d8, 0x2a2420, 1.0); s.add(hemi);
  const tube = new THREE.PointLight(0xf4f8ff, 3.2, 0, 2); tube.position.set(0.1, 2.5, -0.3); s.add(tube);
  const warm = new THREE.PointLight(0xffc88a, 2.2, 0, 2); warm.position.set(-0.9, 1.95, 0.6); s.add(warm);   // lamp over the workbench
  const ovenL = new THREE.PointLight(0xff9a3a, 0, 0, 2); ovenL.position.set(-0.2, 1.0, -1.1); s.add(ovenL);
  const street = new THREE.PointLight(0x8aa8ff, 1.6, 0, 2); street.position.set(-2.7, 1.8, 0.6); s.add(street);   // street light through the shop window
  const key = new THREE.DirectionalLight(0xdfe9ff, 0.5); key.position.set(0.4, 2.0, 3.4); s.add(key);   // neutral front light: garment colours stay true
  const tiles = lam({ map: tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0xe8e6de, .03); for (let i = 0; i < 32; i++) for (const k of [0, 8, 16, 24]) { px(g, i, k, col(0xb8b4aa)); px(g, k, i, col(0xb8b4aa)); } }) });
  const plaster = lam({ map: tex(32, 32, (g) => noise(g, 0, 0, 32, 32, 0xe2d6b0, .05)) });
  const floor = lam({ map: tex(32, 32, (g) => { noise(g, 0, 0, 32, 32, 0x9a9488, .08); for (let k = 0; k < 70; k++) px(g, rnd() * 32 | 0, rnd() * 32 | 0, col([0x5a564e, 0xc8c2b4, 0x7a6a5a][k % 3])); }) });
  const frame = M(0x3a4a3e), steel = M(0xa8acb2), wood = M(0x9a7048), dark = M(0x2a2a2e);
  // room: floor, ceiling, tiled walls with plaster above
  plane(s, 4.4, 4.8, floor, 0, 0, -0.2, -P / 2, 0, 9, 10); plane(s, 4.4, 4.8, M(0xe4e0d4), 0, 2.7, -0.2, P / 2);
  plane(s, 4.4, 1.5, tiles, 0, 0.75, -2.6, 0, 0, 11, 3.75); plane(s, 4.4, 1.2, plaster, 0, 2.1, -2.6, 0, 0, 4, 1);
  plane(s, 4.8, 1.5, tiles, 2.2, 0.75, -0.2, 0, -P / 2, 12, 3.75); plane(s, 4.8, 1.2, plaster, 2.2, 2.1, -0.2, 0, -P / 2, 4, 1);
  plane(s, 4.4, 1.5, tiles, 0, 0.75, 2.2, 0, P, 11, 3.75); plane(s, 4.4, 1.2, plaster, 0, 2.1, 2.2, 0, P, 4, 1);
  // shop front = left wall: glass door near the back (z -1.9..-1.0, seen in wide shots), shop window z -0.7..2.2
  plane(s, 0.7, 2.7, plaster, -2.2, 1.35, -2.25, 0, P / 2, 1, 2); plane(s, 0.3, 2.7, plaster, -2.2, 1.35, -0.85, 0, P / 2, 0.5, 2);
  plane(s, 0.9, 0.55, plaster, -2.2, 2.425, -1.45, 0, P / 2);
  plane(s, 0.9, 2.15, basic({ map: T.night }), -2.21, 1.075, -1.45, 0, P / 2);
  box(s, 0.08, 2.15, 0.06, frame, -2.18, 1.075, -1.9); box(s, 0.08, 2.15, 0.06, frame, -2.18, 1.075, -1.0); box(s, 0.08, 0.06, 0.9, frame, -2.18, 2.15, -1.45);
  box(s, 0.05, 0.04, 0.6, steel, -2.14, 1.05, -1.45); cyl(s, 0.04, 0.05, 0.06, 6, M(0xc8a040), -2.12, 2.05, -1.05);   // push bar, door bell
  plane(s, 2.9, 0.9, tiles, -2.2, 0.45, 0.75, 0, P / 2, 7, 2.25); plane(s, 2.9, 0.5, plaster, -2.2, 2.45, 0.75, 0, P / 2, 3, 0.5);
  const night = plane(s, 2.9, 1.3, basic({ map: T.night }), -2.205, 1.55, 0.75, 0, P / 2);
  const outL = new THREE.PointLight(0xbfd4ff, 0, 0, 2); outL.position.set(-2.0, 2.1, 1.2); s.add(outL);   // flag window: light on whoever presses his nose to the glass
  box(s, 0.25, 0.06, 2.9, frame, -2.12, 0.9, 0.75); box(s, 0.1, 0.06, 2.9, frame, -2.17, 2.2, 0.75);
  for (const z of [-0.67, 0.75, 2.17]) box(s, 0.08, 1.3, 0.06, frame, -2.17, 1.55, z);
  const zv = plane(s, 0.56, 0.34, lam({ map: tex(112, 68, (g) => { noise(g, 0, 0, 112, 68, 0xf4f0e4, .03); sign(g, 'ZU', 40, 5, 40, 26, col(0xc02020), '800 24px Inter', 110); sign(g, 'VERMIETEN', 4, 34, 106, 26, col(0xc02020), '800 17px Inter', 110); }, false) }), -2.19, 1.5, 0.0, 0, P / 2);
  // deck oven (3 decks) on the back wall, BÄCKEREI sign above it
  const front = tex(48, 48, (g) => {
    noise(g, 0, 0, 48, 48, 0xb0b4b8, .03);
    for (const y0 of [3, 17, 31]) { px(g, 4, y0, col(0x8a8e94), 32, 13); px(g, 5, y0 + 1, col(0xc4c8cc), 30, 11); px(g, 8, y0 + 1, col(0x3a3a40), 24, 2); px(g, 6, y0 + 4, col(0x1a1c22), 28, 7); }
    px(g, 38, 3, col(0x2a2c30), 8, 42);
    for (let k = 0; k < 3; k++) for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if (Math.hypot(x - 2, y - 2) < 2.6) px(g, 40 + x, 6 + k * 12 + y, col(y === 1 && x === 2 ? 0x1a1a1a : 0xd8d8d0));
    px(g, 41, 41, col(0xc02020), 2, 2);
  });
  box(s, 1.7, 1.75, 0.75, [steel, steel, steel, dark, lam({ map: front }), steel], -0.2, 1.025, -2.225);
  for (const x of [-1.0, 0.6]) box(s, 0.06, 0.15, 0.6, dark, x, 0.075, -2.225);
  const glow = tex(48, 12, (g) => {
    for (let y = 0; y < 12; y++) px(g, 0, y, col(0xffb04a, 1.05 - y * 0.03), 48, 1);
    px(g, 0, 0, col(0x9a4a12), 48, 1); px(g, 2, 9, col(0x4a3420), 44, 2);
    for (let k = 0; k < 5; k++) { const x = 3 + k * 9; px(g, x + 1, 5, col(0x8a4512), 5, 4); px(g, x, 7, col(0x7a3c10), 7, 2); px(g, x + 2, 6, col(0xc8782a), 3, 1); }
  }, false);
  const glowEmpty = tex(48, 12, (g) => {   // empty shop: the oven glows, nothing is baking yet
    for (let y = 0; y < 12; y++) px(g, 0, y, col(0xffa03a, 1.05 - y * 0.03), 48, 1);
    px(g, 0, 0, col(0x9a4a12), 48, 1); for (const y of [3, 7]) px(g, 0, y, col(0xffe08a), 48, 1); px(g, 2, 10, col(0x7a3c10), 44, 1);
  }, false);
  const ovenWin = basic({ map: glow, color: 0x1a1c22 });
  for (const y of [1.52, 1.01, 0.5]) plane(s, 0.99, 0.25, ovenWin, -0.34, y, -1.845);
  plane(s, 1.5, 0.26, lam({ map: tex(96, 16, (g) => { px(g, 0, 0, col(0x1f4a32), 96, 16); px(g, 0, 0, col(0xc8a040), 96, 1); px(g, 0, 15, col(0xc8a040), 96, 1); sign(g, 'BÄCKEREI', 3, 1, 90, 14, col(0xf0e6c8), '700 13px Inter', 110); }, false) }), -0.2, 2.25, -2.59);
  // old photo on the right wall, 1986: Oma in front of the shop, her apprentice next to her (Folge 16: it is Krause)
  plane(s, 0.5, 0.38, lam({ map: tex(100, 76, (g) => {
    const b = (x, y, c, w, h) => px(g, x, y, col(c), w, h);
    b(0, 0, 0x4a3020, 100, 76); b(3, 3, 0xefe2c0, 94, 70); b(7, 7, 0xa88c60, 86, 62);   // frame, paper, house wall
    b(7, 8, 0x4a3822, 86, 16); sign(g, 'BÄCKEREI', 9, 9, 82, 16, col(0xf0e2bc), '700 12px Inter', 110);
    b(11, 26, 0x5e4a30, 34, 30); b(13, 28, 0xd8c492, 30, 26); b(27, 28, 0x5e4a30, 2, 26); b(76, 26, 0x3e2e1c, 14, 37); b(78, 28, 0x8a7448, 10, 14);   // window, door
    b(7, 63, 0x7a6644, 86, 6);
    b(34, 33, 0xe4d2a8, 8, 9); b(33, 30, 0x2e2014, 10, 5); b(36, 27, 0x2e2014, 5, 4); b(36, 37, 0x2e2014, 1, 1); b(39, 37, 0x2e2014, 1, 1);   // Oma: bun, face
    b(31, 42, 0x5a4428, 14, 23); b(33, 45, 0xf6ecd2, 10, 18); b(44, 43, 0x5a4428, 10, 4);   // dress, apron, her arm on his shoulder
    b(54, 35, 0xe4d2a8, 8, 9); b(53, 28, 0xfaf2dc, 10, 6); b(54, 33, 0xd8cca8, 8, 2); b(56, 38, 0x2e2014, 1, 1); b(59, 38, 0x2e2014, 1, 1);   // the boy: baker's cap
    b(52, 44, 0xf6ecd2, 12, 12); b(53, 56, 0x3e3020, 4, 9); b(59, 56, 0x3e3020, 4, 9); b(51, 50, 0x8a6a3a, 14, 2); b(53, 48, 0xc89a50, 4, 2); b(59, 48, 0xc89a50, 4, 2);   // white jacket, a tray
  }, false) }), 2.19, 1.75, -1.75, 0, -P / 2);
  // flag fire: flames out of the deck oven (winter 1986)
  const fire = new THREE.Group(); s.add(fire);
  for (let k = 0; k < 14; k++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 5), basic({ color: [0xff6a1a, 0xffa02a, 0xffd860][k % 3] }));
    c.geometry.translate(0, 0.25, 0); c.position.set(-0.8 + (k % 7) * 0.155, k < 7 ? 1.42 : 0.92, -1.83 + 0.02 * (k % 3)); fire.add(c);
  }
  // rack trolley (back right)
  const chrome = M(0xc8ccd0), rx = 1.45, rz = -2.1;
  for (const dx of [-0.3, 0.3]) for (const dz of [-0.24, 0.24]) box(s, 0.03, 1.75, 0.03, chrome, rx + dx, 0.95, rz + dz);
  for (let k = 0; k < 7; k++) box(s, 0.6, 0.015, 0.48, M(0x8a8e94), rx, 0.35 + k * 0.21, rz);
  // display counter (right), glass case on top; a dust sheet over it when the shop stands empty
  box(s, 0.6, 0.9, 2.0, [wood, lam({ map: tex(16, 32, (g) => { noise(g, 0, 0, 16, 32, 0x9a7048, .06); for (let y = 0; y < 32; y += 8) px(g, 0, y, col(0x6a4a30), 16, 1); px(g, 0, 0, col(0xc8a040), 16, 1); }) }), wood, wood, wood, wood], 1.25, 0.45, -0.3);
  box(s, 0.66, 0.04, 2.06, M(0xd8d4cc), 1.25, 0.92, -0.3);
  const glass = new THREE.Group(); s.add(glass);
  const pane = basic({ color: 0xbfd8e8, transparent: true, opacity: 0.22, depthWrite: false });
  plane(glass, 0.6, 2.0, pane, 1.25, 1.2, -0.3, -P / 2); plane(glass, 2.0, 0.26, pane, 0.96, 1.07, -0.3, 0, -P / 2);
  for (const z of [-1.29, 0.69]) for (const x of [0.96, 1.54]) box(glass, 0.02, 0.28, 0.02, steel, x, 1.07, z);
  const sheet = box(s, 0.72, 0.62, 2.12, lam({ map: tex(16, 16, (g) => { noise(g, 0, 0, 16, 16, 0xd8d4c8, .05); for (let k = 0; k < 6; k++) px(g, rnd() * 16 | 0, 0, col(0xa8a294), 1, 16); }) }), 1.25, 1.0, -0.3);   // drapes over the front, folds run down
  // workbench (middle left) with flour dust; sacks of flour in the back corner
  box(s, 1.2, 0.07, 0.7, M(0xc8a070), -0.9, 0.9, 0.35); box(s, 1.1, 0.03, 0.6, wood, -0.9, 0.25, 0.35);
  for (const dx of [-0.55, 0.55]) for (const dz of [-0.3, 0.3]) box(s, 0.05, 0.87, 0.05, steel, -0.9 + dx, 0.435, 0.35 + dz);
  plane(s, 1.0, 0.55, basic({ map: tex(64, 32, (g) => { g.clearRect(0, 0, 64, 32); for (let k = 0; k < 90; k++) px(g, 8 + rnd() * 48 | 0, 4 + rnd() * 24 | 0, 'rgba(236,230,214,0.9)'); }, false), transparent: true, alphaTest: 0.5 }), -0.85, 0.937, 0.35, -P / 2);
  const sack = tex(16, 24, (g) => { noise(g, 0, 0, 16, 24, 0xd8c292, .05); px(g, 0, 0, col(0xb8a070), 16, 3); px(g, 2, 6, col(0xf2ead6), 12, 12); sign(g, 'MEHL', 2, 7, 12, 6, col(0x2a4a8a)); sign(g, '405', 3, 12, 10, 5, col(0xc0302a)); });
  const sackM = M(0xc8b282), sackF = lam({ map: sack });
  box(s, 0.5, 0.3, 0.36, [sackM, sackM, sackM, sackM, sackF, sackM], -1.85, 0.15, -2.3, 0, 0.2); box(s, 0.5, 0.3, 0.36, [sackM, sackM, sackM, sackM, sackF, sackM], -1.8, 0.45, -2.28, 0, -0.15);
  // ceiling tubes
  const tubeM = basic({ color: 0xf0f8ff });
  for (const x of [-0.8, 0.8]) { box(s, 1.2, 0.05, 0.2, M(0xd8dcd4), x, 2.67, -0.3); plane(s, 1.1, 0.12, tubeM, x, 2.64, -0.3, P / 2); }
  // baked goods (flag full): rack trays, display, a tray on the bench
  const goods = new THREE.Group(); s.add(goods);
  const crA = M(0xd99a45), crB = M(0xb8722c), put = (x, y, z, r) => { const c = croissant(crA, crB); c.position.set(x, y, z); c.rotation.y = r; goods.add(c); };
  for (let k = 1; k < 6; k++) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) put(rx - 0.18 + i * 0.18, 0.36 + k * 0.21, rz - 0.1 + j * 0.2, 0.4 * Math.sin(k + i * 2 + j));
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) put(1.25 - 0.13 + j * 0.26, 0.94, -1.15 + i * 0.22, 1.2 + 0.3 * Math.sin(i * 3 + j));
  box(goods, 0.6, 0.02, 0.4, M(0x9aa0a6), -0.7, 0.945, 0.4);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) put(-0.87 + i * 0.17, 0.955, 0.3 + j * 0.18, 0.3 * Math.sin(i * 5 + j));
  const marks = { oven: { x: -0.2, z: -1.35, ry: 0 }, table: { x: -0.9, z: -0.3, ry: 0.15 }, rack: { x: 1.2, z: -1.55, ry: -0.5 }, counter_in: { x: 1.9, z: -0.3, ry: -P / 2 }, counter: { x: 0.45, z: -0.3, ry: P / 2 }, mid: { x: 0.25, z: 0.6, ry: -0.2 }, outside: { x: -2.48, z: 1.42, ry: P / 2 }, door: { x: -1.8, z: -1.45, ry: P / 2 }, doorway: { x: -1.2, z: -0.95, ry: 1.0 },
    seat_l: { x: -1.05, z: -0.75, ry: 1.1, seat: true }, seat_b: { x: -0.35, z: -1.4, ry: 0, seat: true }, seat_r: { x: 0.35, z: -0.75, ry: -1.1, seat: true } };
  const chairs = seating(s, marks, { x: -0.35, z: -0.75 });   // the table in front of the deck oven
  return {
    scene: s, amb: 'shop', marks,
    bounds: { x: [-2.1, 2.1], y: [0.3, 2.6], z: [-1.75, 2.1] },
    update(t, ctx) {
      chairs(ctx);
      const empty = ctx.flag('empty'), flick = ctx.flag('flicker') && (Math.sin(t * 23) > 0.7 || Math.sin(t * 5.3) > 0.94);
      const ov = ctx.flag('oven') ? 0.85 + 0.15 * Math.sin(t * 9) : 0;
      tube.intensity = flick ? 0.5 : empty ? 2.2 : 3.2; tubeM.color.setHex(flick ? 0x6a6e70 : 0xf0f8ff);
      warm.intensity = empty ? 0 : 2.2; hemi.intensity = empty ? 0.75 : 1.0; key.intensity = empty ? 1.1 : 0.5;   // empty shop: dim room, but the faces stay readable
      night.visible = !ctx.flag('window'); outL.intensity = ctx.flag('window') ? 1.1 : 0;   // window: you see through the pane to mark `outside`
      sheet.visible = empty; zv.visible = empty; glass.visible = !empty; goods.visible = ctx.flag('full') && !empty;
      ovenL.intensity = 3.2 * ov; fire.visible = ctx.flag('fire'); fire.children.forEach((c, k) => { c.scale.y = 0.75 + 0.45 * Math.sin(t * (11 + k % 4 * 3) + k * 1.9); c.rotation.z = 0.12 * Math.sin(t * 7 + k); }); ovenWin.map = empty ? glowEmpty : glow; if (ov) ovenWin.color.setScalar(ov); else ovenWin.color.setHex(0x1a1c22);
    },
  };
}

export const SETS = { kitchen, block_night: blockNight, fenster, revier, spaeti, treppenhaus, backstube };
