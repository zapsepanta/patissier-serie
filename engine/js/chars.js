// Characters: built from a look spec (cast.json) + the episode's outfit (shop textures or procedural).
// Body-local frame: origin on the floor between the feet, +z forward, the character's RIGHT is -x.
import { THREE, V, lam, basic, tex, loadTex, col, px, noise, hex, rnd, setSeed, hashSeed, box, cyl, headGeo, bone, limb, textMask, stamp, clamp, smooth, lerp, croissant } from './core.js';

const mats = {};
const solid = (c) => mats[c] || (mats[c] = lam({ color: hex(c) }));

// ------------------------------------------------------------------ procedural clothing textures
function knit(g, w, h, c) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px(g, x, y, col(c, .88 + rnd() * .14 + (((x + (y >> 1)) % 4) === 0 ? -.12 : 0))); }
function cloth(g, w, h, c, j = .1) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px(g, x, y, col(c, 1 - j / 2 + rnd() * j)); }
function denim(g, w, h, c) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px(g, x, y, col(c, .9 + rnd() * .16 + (((x + y) % 3) === 0 ? .06 : 0))); }
function hem(g, w, y0, h, c) { for (let y = y0; y < y0 + h; y++) for (let x = 0; x < w; x++) px(g, x, y, col(c, x % 2 ? .78 : .95)); }

function topFront(s) {
  const c = s.color || '#555555', c2 = s.color2 || '#e8e4dc', t = s.type;
  return tex(64, 80, (g) => {
    if (t === 'cardigan') knit(g, 64, 80, c); else cloth(g, 64, 80, c, t === 'trench' ? .08 : .14);
    if (t === 'hoodie' || t === 'zip' || t === 'fake') {
      if (t === 'zip') { for (let y = 2; y < 74; y++) px(g, 32, y, col(y % 2 ? 0x8f9399 : 0x55585e)); px(g, 31, 6, col(0xc8ccd2), 3, 4); }
      for (let y = 0; y < 16; y++) { px(g, 27, y, col(0x8a8a8e)); px(g, 37, y, col(0x8a8a8e)); }
      for (let y = 50; y < 64; y++) { px(g, 10 + ((y - 50) >> 2), y, col(c, .7)); px(g, 53 - ((y - 50) >> 2), y, col(c, .7)); }
      hem(g, 64, 72, 8, c);
    }
    if (t === 'fake') {   // wannabe logo flex, misspelled on purpose
      const m = textMask(s.logo || 'PATTISIER', '700 11px Inter', 60, 14, 100); stamp(g, m, 2, 26, col(0xd8b04a));
      px(g, 14, 42, col(0xd8b04a), 36, 2);
    }
    if (t === 'tee' || t === 'long') { for (let x = 22; x < 42; x++) { const y = 2 + Math.round(4 * Math.sin((x - 22) / 20 * Math.PI)); px(g, x, y, col(c, .7)); px(g, x, y + 1, col(c, .82)); } }
    if (t === 'shirt' || t === 'vest' || t === 'blazer') {
      cloth(g, 64, 80, t === 'shirt' ? c : c2, .06);
      for (let y = 0; y < 12; y++) { px(g, 32 - 10 + y, y, col(0xd8d4cc)); px(g, 32 + 10 - y, y, col(0xd8d4cc)); }
      for (let k = 0; k < 6; k++) px(g, 31, 14 + k * 10, col(0xb8b4ac), 2, 2);
      if (s.tie) { for (let y = 8; y < 56; y++) { const w = y < 12 ? 3 : 2 + ((y - 8) >> 4); px(g, 32 - w, y, col(s.tie), w * 2, 1); } }
      if (t === 'vest' || t === 'blazer') {
        for (let y = 0; y < 80; y++) { const open = Math.max(0, 14 - (y >> 1)); px(g, 0, y, col(c, .95 + rnd() * .08), 32 - open - (t === 'vest' ? 2 : 4), 1); px(g, 32 + open + (t === 'vest' ? 2 : 4), y, col(c, .95 + rnd() * .08), 64, 1); }
        if (t === 'vest') { px(g, 8, 44, col(c, .75), 12, 1); px(g, 44, 44, col(c, .75), 12, 1); px(g, 8, 56, col(c, .75), 12, 1); px(g, 44, 56, col(c, .75), 12, 1); }
        else { for (let y = 0; y < 30; y++) { px(g, 32 - 14 + (y >> 1) - 4, y, col(c, .7), 2, 1); px(g, 32 + 14 - (y >> 1) + 2, y, col(c, .7), 2, 1); } }
      }
    }
    if (t === 'trench') {
      for (let y = 0; y < 28; y++) { px(g, 32 - 16 + (y >> 1), y, col(c, .72), 3, 1); px(g, 32 + 13 - (y >> 1), y, col(c, .72), 3, 1); }
      for (let y = 0; y < 26; y++) { const w = Math.max(0, 12 - (y >> 1)); px(g, 32 - w, y, col(c2), w * 2, 1); }
      px(g, 0, 58, col(c, .7), 64, 4); px(g, 28, 57, col(0x2a2a2a), 8, 6);
      for (let k = 0; k < 3; k++) { px(g, 24, 32 + k * 9, col(0x3a3024), 2, 2); px(g, 38, 32 + k * 9, col(0x3a3024), 2, 2); }
    }
    if (t === 'cardigan') {
      for (let y = 0; y < 26; y++) { const w = Math.max(0, 13 - (y >> 1)); px(g, 32 - w, y, col(c2), w * 2, 1); }
      for (let y = 26; y < 80; y++) px(g, 32, y, col(c, .6));
      for (let k = 0; k < 5; k++) px(g, 30, 30 + k * 10, col(0xd8c8a8), 2, 2);
      hem(g, 64, 74, 6, c);
    }
    if (t === 'jacket') {
      for (let y = 4; y < 76; y++) px(g, 32, y, col(0x9aa0a6));
      for (let y = 0; y < 8; y++) px(g, 18, y, col(c, .7), 28, 1);
      hem(g, 64, 74, 6, c);
    }
  });
}
const plainTex = (c, kind) => tex(32, 40, (g) => kind === 'knit' ? knit(g, 32, 40, c) : kind === 'denim' ? denim(g, 32, 40, c) : cloth(g, 32, 40, c, .14));

// ------------------------------------------------------------------ faces
function faceTex(L) {
  const SK = hex(L.skin), SKd = col(SK, .82), HC = hex(L.hair?.color || '#141011'), st = L.hair?.style || 'short';
  return tex(40, 48, (g) => {
    noise(g, 0, 0, 40, 48, SK, .04);
    // hairline
    const top = { curls: 9, buzz: 5, ponytail: 9, bun: 8, side: 8, bald: 0, short: 7, long: 9, braids: 9 }[st] ?? 7;
    if (st === 'buzz') { for (let y = 0; y < 6; y++) for (let x = 0; x < 40; x++) if (rnd() < .75 - y * .05) px(g, x, y, col(HC, .9 + rnd() * .3)); }
    else if (top) {
      px(g, 0, 0, col(HC), 40, top);
      if (st === 'curls') for (let x = 0; x < 40; x++) if (rnd() < .5) px(g, x, top, col(HC));
      if (st === 'side') for (let x = 4; x < 22; x++) px(g, x, top, col(HC), 1, 1 + ((22 - x) >> 3));
      if (st === 'ponytail' || st === 'long' || st === 'bun' || st === 'braids') { for (let x = 0; x < 40; x++) { if (x < 19) px(g, x, top + (x < 10 ? 2 : 1), col(HC)); else if (x > 21) px(g, x, top + (x > 30 ? 2 : 1), col(HC)); } px(g, 0, top, col(HC), 5, 12); px(g, 35, top, col(HC), 5, 12); }
      else { px(g, 0, top, col(HC), 4, 8); px(g, 36, top, col(HC), 4, 8); }
    }
    for (let y = 15; y < 48; y++) { px(g, 0, y, SKd); px(g, 39, y, SKd); }
    // brows
    const thick = L.brows !== 'thin', bc = col(L.browColor || HC, L.old ? 1.6 : 1);
    for (const [x0, d] of [[7, 1], [24, -1]]) for (let i = 0; i < 9; i++) { const yy = 15 + (d > 0 ? (i > 6 ? 1 : 0) : (i < 2 ? 1 : 0)); px(g, x0 + i, yy, bc, 1, thick ? 2 : 1); }
    // eyes (iris is a separate mesh)
    for (const x0 of [9, 25]) { px(g, x0, 18, col(0x2a1a14), 6, 1); px(g, x0, 19, col(0xe8e0d4), 6, 3); px(g, x0, 22, SKd, 6, 1); }
    if (L.old) { px(g, 5, 21, SKd); px(g, 5, 23, SKd); px(g, 34, 21, SKd); px(g, 34, 23, SKd); for (let x = 14; x < 26; x += 3) px(g, x, 13, SKd, 2, 1); }
    // nose
    for (let y = 19; y < 30; y++) px(g, 21, y, SKd); px(g, 18, 28, col(SK, .92), 4, 2); px(g, 17, 30, col(SK, .55)); px(g, 22, 30, col(SK, .55)); px(g, 18, 31, SKd, 4, 1);
    // lips (mouth opening is a separate mesh)
    const lip = L.lips ? col(L.lips) : col(SK, .7);
    px(g, 15, 35, lip, 10, 1); px(g, 14, 36, col(SK, .35), 12, 1); px(g, 16, 37, lip, 8, 1);
    // facial hair
    const BC = hex(L.beardColor || HC);
    if (L.beard === 'short' || L.beard === 'full') {
      const dn = L.beard === 'full' ? .95 : .82;
      for (let x = 13; x < 27; x++) px(g, x, 33, col(BC, rnd() < dn ? 1 : 1.4));                 // mustache
      for (let y = 38; y < 48; y++) for (let x = 6; x < 34; x++) { const edge = Math.abs(x - 19.5) / 14; if (y > 38 + edge * 4 && rnd() < dn) px(g, x, y, col(BC, .9 + rnd() * .25)); }
      for (let y = 26; y < 48; y++) for (const x of [2, 3, 4, 35, 36, 37]) if (rnd() < dn * (y > 30 ? 1 : .5)) px(g, x, y, col(BC));
      px(g, 15, 35, col(SK, .7), 10, 1);
    }
    if (L.beard === 'mustache') { px(g, 13, 32, col(BC), 14, 2); px(g, 12, 34, col(BC), 3, 1); px(g, 25, 34, col(BC), 3, 1); }
    if (L.beard === 'stubble') for (let y = 32; y < 48; y++) for (let x = 6; x < 34; x++) if (y > 38 || x < 14 || x > 26) if (rnd() < .18) px(g, x, y, col(BC, 1.3));
    // glasses
    if (L.glasses) {
      const fc = col(L.glasses === true ? 0x3a2220 : L.glasses);
      for (const [x0, x1] of [[7, 16], [23, 32]]) { for (let x = x0; x <= x1; x++) { px(g, x, 17, fc); px(g, x, 24, fc); } for (let y = 17; y <= 24; y++) { px(g, x0, y, fc); px(g, x1, y, fc); } }
      px(g, 17, 19, fc, 6, 1); px(g, 0, 19, fc, 7, 1); px(g, 33, 19, fc, 7, 1); px(g, 8, 18, col(0xffffff)); px(g, 24, 18, col(0xffffff));
    }
    if (L.makeup) { px(g, 8, 18, col(0x1a1010), 8, 1); px(g, 24, 18, col(0x1a1010), 8, 1); px(g, 6, 28, col(SK, 1.06), 4, 3); px(g, 30, 28, col(SK, 1.06), 4, 3); }
  });
}
function sideTex(L, back) {
  const SK = hex(L.skin), HC = hex(L.hair?.color || '#141011'), st = L.hair?.style || 'short';
  return tex(24, 48, (g) => {
    noise(g, 0, 0, 24, 48, SK, .04);
    const top = { curls: 14, buzz: 6, ponytail: 20, bun: 20, side: 12, bald: 0, short: 12, long: 30, braids: 20 }[st] ?? 12;
    if (st === 'bald') { px(g, 0, 14, col(HC), 24, 8); }
    else if (st === 'buzz') { for (let y = 0; y < (back ? 26 : 16); y++) for (let x = 0; x < 24; x++) if (rnd() < .7) px(g, x, y, col(HC, .9 + rnd() * .3)); }
    else { px(g, 0, 0, col(HC), 24, back ? Math.max(top, 26) : top); if (!back) for (let x = 0; x < 24; x++) for (let y = top; y < top + 5; y++) if (rnd() < .5 - (y - top) * .09) px(g, x, y, col(HC, 1.2)); }
    if (!back && (L.beard === 'short' || L.beard === 'full')) for (let y = 30; y < 48; y++) for (let x = 0; x < 6; x++) if (rnd() < .3) px(g, x, y, col(hex(L.beardColor || HC), 1.3));
    if (!back) px(g, 9, 20, col(SK, .8), 5, 9);   // ear
  });
}
const hairTex = (c, curly) => tex(16, 16, (g) => { noise(g, 0, 0, 16, 16, hex(c), curly ? .3 : .12); for (let k = 0; k < 30; k++) px(g, rnd() * 16 | 0, rnd() * 16 | 0, col(c, curly ? 1.6 : 1.25)); });

// ------------------------------------------------------------------ props
export function makeProp(kind) {
  const g = new THREE.Group();
  if (kind === 'box') {          // pastry box with a little ribbon
    const s = lam({ map: tex(16, 16, (q) => { noise(q, 0, 0, 16, 16, 0xf2ece0, .03); px(q, 7, 0, col(0xc0302a), 2, 16); }) });
    box(g, 0.3, 0.12, 0.24, [s, s, lam({ map: tex(16, 16, (q) => { noise(q, 0, 0, 16, 16, 0xf2ece0, .03); px(q, 7, 0, col(0xc0302a), 2, 16); px(q, 0, 7, col(0xc0302a), 16, 2); }) }), s, s, s], 0, 0.06, 0);
  } else if (kind === 'tray') {
    box(g, 0.42, 0.02, 0.3, solid('#9aa0a6'), 0, 0, 0);
    const cr = lam({ color: 0xd8963a });
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.06, 2, 5), cr); m.rotation.z = Math.PI / 2; m.position.set(-0.13 + (i % 3) * 0.13, 0.035, -0.07 + (i >> 1 & 1) * 0.14 + (i > 2 ? 0 : 0)); g.add(m); }
  } else if (kind === 'franz') {   // open pastry box, 5 x 4 Franzbrötchen with one missing, lid up toward the holder
    const card = solid('#f2ece0'), side = solid('#a85f24');
    const top = lam({ map: tex(24, 24, (q) => {
      noise(q, 0, 0, 24, 24, 0xd08a3c, .07);
      for (const cx of [4, 20]) for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const d = Math.hypot(x - cx, (y - 12) * .8); if (Math.abs(d - 3) < .6 || Math.abs(d - 6.2) < .6) px(q, x, y, col(0x6a3210)); }
      px(q, 11, 1, col(0x8a4a1c), 3, 22); px(q, 12, 2, col(0x5a2a0c), 1, 20);   // groove of the wooden spoon
      for (let k = 0; k < 8; k++) px(q, rnd() * 24 | 0, rnd() * 24 | 0, col(0xf6dca4));
    }, false) });
    box(g, 0.31, 0.01, 0.28, card, 0, 0, 0);
    for (const s of [-1, 1]) { box(g, 0.01, 0.05, 0.28, card, s * 0.15, 0.025, 0); box(g, 0.31, 0.05, 0.01, card, 0, 0.025, s * 0.135); }
    const m = textMask('Pâtissier', '27px Script', 92, 38, 110);
    const lid = lam({ map: tex(104, 84, (q) => { noise(q, 0, 0, 104, 84, 0xf2ece0, .02); stamp(q, m, 7, 20, col(0x141414)); }, false) });
    box(g, 0.31, 0.25, 0.01, [card, card, card, card, lid, card], 0, 0.17, -0.175, -0.3);
    for (let i = 0; i < 20; i++) {
      const x = -0.118 + (i % 5) * 0.059, z = -0.1 + (i / 5 | 0) * 0.066;
      if (i === 13) { for (let k = 0; k < 5; k++) box(g, 0.006, 0.004, 0.006, side, x + (rnd() - .5) * 0.04, 0.008, z + (rnd() - .5) * 0.04); continue; }   // only crumbs left
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.029, 0.034, 9), [side, top, side]); b.rotation.y = 0.2 * Math.sin(i * 5); b.position.set(x, 0.022, z); g.add(b);
    }
  } else if (kind === 'butter') {   // open crate, 2 x 4 gold butter packs, BUTTER on the front (away from the holder)
    const card = solid('#b88a52');
    const m = textMask('BUTTER', '700 11px Inter', 44, 12, 100);
    const front = lam({ map: tex(48, 16, (q) => { noise(q, 0, 0, 48, 16, 0xb88a52, .04); stamp(q, m, 2, 2, col(0x2a1a0c)); }, false) });
    const foil = lam({ map: tex(8, 12, (q) => { noise(q, 0, 0, 8, 12, 0xe8c04a, .08); px(q, 1, 4, col(0xf6f0dc), 6, 4); px(q, 2, 5, col(0x2a5ac8), 4, 2); }, false) });
    const fs = solid('#c8a038');
    box(g, 0.33, 0.01, 0.25, card, 0, 0, 0);
    for (const s of [-1, 1]) { box(g, 0.01, 0.07, 0.25, card, s * 0.16, 0.035, 0); }
    box(g, 0.33, 0.07, 0.01, card, 0, 0.035, -0.12);
    box(g, 0.33, 0.07, 0.01, [card, card, card, card, front, card], 0, 0.035, 0.12);
    for (let i = 0; i < 8; i++) box(g, 0.068, 0.04, 0.105, [fs, fs, foil, fs, fs, fs], -0.115 + (i % 4) * 0.077, 0.03, -0.056 + (i >> 2) * 0.112);
  } else if (kind === 'croissant') {
    g.add(croissant(lam({ color: 0xd99a45 }), lam({ color: 0xb8722c }), 1.15));
  } else if (kind === 'cash') {
    const ns = lam({ map: tex(16, 4, (q) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) px(q, x, y, col(y % 2 ? 0xd8884a : 0xf0e2c8)); }, false) });
    const nt = lam({ map: tex(16, 8, (q) => { noise(q, 0, 0, 16, 8, 0xe89a54, .06); px(q, 1, 1, col(0xf2c48a), 4, 6); px(q, 10, 2, col(0xb86a30), 4, 4); }, false) });
    box(g, 0.16, 0.045, 0.08, [ns, ns, nt, ns, ns, ns], 0, 0, 0); box(g, 0.014, 0.05, 0.084, solid('#c8a070'), 0.02, 0, 0);
  } else if (kind === 'phone') {
    box(g, 0.072, 0.15, 0.012, solid('#e8e4dc'), 0, 0, 0); box(g, 0.06, 0.13, 0.002, basic({ color: 0x9ec4ff }), 0, 0, 0.007);
  } else if (kind === 'handy') {   // phone held in both hands, screen up: a shop page (header bar, one apricot hoodie tile)
    const scr = basic({ map: tex(12, 24, (q) => { noise(q, 0, 0, 12, 24, 0xf4f2ee, .02); px(q, 0, 0, col(0x1a1a1a), 12, 3); px(q, 2, 5, col(0xe8a070), 8, 9); px(q, 4, 5, col(0xf4f2ee), 4, 2); px(q, 2, 16, col(0x2a2a2a), 8, 1); px(q, 2, 18, col(0x8a8a8a), 5, 1); px(q, 2, 21, col(0x2a7a4a), 8, 2); }, false) });
    box(g, 0.08, 0.16, 0.012, solid('#1c1d22'), 0, 0, 0); box(g, 0.068, 0.14, 0.002, scr, 0, 0, 0.007);
  } else if (kind.startsWith('dial')) {   // phone with a number typed in: dial1, dial11, dial110
    const m = textMask(kind.slice(4), '800 18px Inter', 40, 20, 100);
    const scr = basic({ map: tex(40, 80, (q) => { px(q, 0, 0, col(0x0c1016), 40, 80); stamp(q, m, 0, 8, col(0xffffff)); for (let k = 0; k < 12; k++) px(q, 5 + (k % 3) * 11, 34 + (k / 3 | 0) * 9, col(0x39414e), 8, 6); px(q, 14, 71, col(0x2fbf5a), 12, 7); }, false) });
    box(g, 0.1, 0.2, 0.012, solid('#1c1d22'), 0, 0, 0); box(g, 0.088, 0.176, 0.002, scr, 0, 0, 0.007);
  } else if (kind === 'binoculars') {
    const b = solid('#1c1d22');
    for (const s of [-1, 1]) { const c = cyl(g, 0.028, 0.032, 0.12, 6, b, s * 0.038, 0, 0); c.rotation.x = Math.PI / 2; }
    box(g, 0.04, 0.03, 0.04, b, 0, 0, 0);
  } else if (kind === 'notebook') {
    box(g, 0.12, 0.16, 0.012, solid('#2c3a6a'), 0, 0, 0); box(g, 0.11, 0.15, 0.004, solid('#f2efe6'), 0, 0, 0.007);
  } else if (kind.startsWith('note:')) {   // police notebook with one word in pen (note:PATT): the last two letters underlined in red
    const w = kind.slice(5), m = textMask(w, '800 15px Inter', 44, 18, 100);
    const page = lam({ map: tex(44, 60, (q) => {
      noise(q, 0, 0, 44, 60, 0xf2efe6, .015); for (let y = 6; y < 60; y += 7) px(q, 2, y, col(0xc4d0e0), 40, 1);
      stamp(q, m, 0, 10, col(0x1c2a6e)); px(q, 19, 27, col(0xc81e1e), 23, 2);
      for (const [y, l] of [[38, 30], [45, 22], [52, 34]]) px(q, 4, y, col(0x8a90a0), l, 1);
    }, false) });
    const cover = solid('#2c3a6a');
    box(g, 0.12, 0.16, 0.012, cover, 0, 0, 0); box(g, 0.11, 0.15, 0.004, [cover, cover, cover, cover, page, cover], 0, 0, 0.007);
  } else if (kind === 'brief') {   // letter from the landlord, text side away from the holder: header, KEIN GEWERBE, red stamp
    const m1 = textMask('KEIN', '800 17px Inter', 60, 18, 100), m2 = textMask('GEWERBE', '800 13px Inter', 62, 16, 100);
    const page = lam({ map: tex(64, 88, (q) => {
      noise(q, 0, 0, 64, 88, 0xf6f3ea, .015); px(q, 0, 0, col(0x2a4a7a), 64, 11); px(q, 5, 4, col(0xf6f3ea), 30, 3);
      for (const [y, w] of [[17, 34], [21, 26], [66, 52], [70, 48], [74, 30]]) px(q, 6, y, col(0x8a8a88), w, 2);
      stamp(q, m1, 2, 27, col(0xb81c1c)); stamp(q, m2, 1, 46, col(0xb81c1c));
    }, false) });
    const back = solid('#e4e0d4');
    box(g, 0.25, 0.344, 0.004, [back, back, back, back, page, back], 0, 0, 0);
  } else if (kind === 'key') {   // big old brass shop key, hangs from the hand: ring, shaft, bit, paper tag
    const b = lam({ color: 0xe0b048, emissive: 0x4a3408 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0085, 5, 12), b); ring.position.y = -0.02; g.add(ring);
    box(g, 0.018, 0.13, 0.016, b, 0, -0.118, 0); box(g, 0.03, 0.012, 0.022, b, 0, -0.062, 0);
    box(g, 0.042, 0.016, 0.014, b, 0.026, -0.15, 0); box(g, 0.034, 0.016, 0.014, b, 0.022, -0.176, 0);
  } else if (kind === 'dough') {   // lump of dough on the bench, squashed by pose knead
    const d = lam({ color: 0xf0dcae }); const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 5), d); m.scale.set(1.25, 0.6, 0.9); g.add(m);
  } else if (kind === 'mug') {
    cyl(g, 0.045, 0.042, 0.1, 7, solid('#f0ece4'), 0, 0, 0);
  } else if (kind === 'bag') {
    box(g, 0.28, 0.32, 0.1, solid('#f2efe6'), 0, -0.16, 0);
    const m = textMask('Pâtissier', '9px Script', 26, 12, 90);
    const t = tex(32, 32, (q) => { noise(q, 0, 0, 32, 32, 0xf2efe6, .02); stamp(q, m, 3, 10, col(0x141414)); }, false);
    box(g, 0.282, 0.2, 0.002, lam({ map: t }), 0, -0.16, 0.051);
  } else if (kind === 'cup') {
    cyl(g, 0.04, 0.032, 0.12, 7, solid('#f4f0e6'), 0, 0, 0); cyl(g, 0.042, 0.042, 0.02, 7, solid('#3a2a20'), 0, 0.07, 0);
  }
  return g;
}

// ------------------------------------------------------------------ outfit materials
async function outfitMats(L, outfit, base) {
  const wear = Object.assign({}, L.wear || {});
  const top = Object.assign({}, wear.top || { type: 'long', color: '#444' }, outfit?.top || {});
  const bot = Object.assign({}, wear.bottom || { type: 'jogger', color: '#333' }, outfit?.bottom || {});
  const M = { top, bot, shoes: wear.shoes || '#f0efea', socks: wear.socks };
  if (top.shop) {
    const d = base + top.shop + '/';
    const [f, b, fab, rU, rL, lU, lL] = await Promise.all(['top_front', 'top_back', 'top_fab', 'sl_R_up', 'sl_R_lo', 'sl_L_up', 'sl_L_lo'].map((n) => loadTex(d + n + '.png', n === 'top_fab')));
    const F = lam({ map: fab });
    M.torso = [F, F, F, F, lam({ map: f }), lam({ map: b })];
    M.fab = F;
    M.sleeve = { R: [lam({ map: rU }), lam({ map: rL })], L: [lam({ map: lU }), lam({ map: lL })] };
    M.short = top.sleeve === 'short';
    M.hood = !!top.hood;
  } else {
    const ft = topFront(top), side = plainTex(top.color, top.type === 'cardigan' ? 'knit' : 'cloth');
    const S = lam({ map: side });
    M.torso = [S, S, S, S, lam({ map: ft }), S];
    M.fab = S;
    const slc = (top.type === 'vest') ? (top.color2 || '#e8e4dc') : top.color;
    const sm = lam({ map: plainTex(slc, top.type === 'cardigan' ? 'knit' : 'cloth') });
    M.sleeve = { R: [sm, sm], L: [sm, sm] };
    M.short = top.type === 'tee';
    M.hood = top.type === 'hoodie' || top.type === 'zip' || top.type === 'fake';
    M.coat = top.type === 'trench' ? S : null;
  }
  if (bot.shop) {
    const d = base + bot.shop + '/';
    const [rT, rS, lT, lS, fab] = await Promise.all(['bot_R_thigh', 'bot_R_shin', 'bot_L_thigh', 'bot_L_shin', 'bot_fab'].map((n) => loadTex(d + n + '.png', n === 'bot_fab')));
    const F = lam({ map: fab });
    const mk = (t) => [F, F, F, F, lam({ map: t }), F];
    M.leg = { R: [mk(rT), mk(rS)], L: [mk(lT), mk(lS)] };
    M.shorts = bot.length === 'short';
  } else {
    const t = lam({ map: plainTex(bot.color, bot.type === 'jeans' ? 'denim' : 'cloth') });
    M.leg = { R: [t, t], L: [t, t] };
    M.shorts = bot.type === 'shorts';
    M.skirt = bot.type === 'skirt' ? t : null;
  }
  return M;
}

// ------------------------------------------------------------------ the character
export async function makeChar(id, L, outfit, base = '') {
  setSeed(hashSeed(id));
  const C = { id, L, g: new THREE.Group(), b: new THREE.Group() };
  C.g.add(C.b); C.g.scale.setScalar(L.h || 1);
  const F = L.build === 'f';
  const sx = F ? 0.225 : 0.265;
  C.SR = V(-sx, 1.44, 0); C.SL = V(sx, 1.44, 0);
  const skinT = tex(4, 4, (g) => noise(g, 0, 0, 4, 4, hex(L.skin), .04));
  const skin = lam({ map: skinT });
  C.skin = skin;
  const M = await outfitMats(L, outfit, base);
  C.M = M;
  // legs
  const lw = F ? 0.18 : 0.205, ld = F ? 0.18 : 0.21, sw = F ? 0.16 : 0.19;
  const shinMat = (side) => M.shorts ? skin : (M.skirt ? solid(L.wear?.tights || '#6a5046') : M.leg[side][1]);
  C.leg = {
    R: [limb(C.b, lw, ld, M.skirt ? skin : M.leg.R[0]), limb(C.b, sw, ld - 0.01, shinMat('R'))],
    L: [limb(C.b, lw, ld, M.skirt ? skin : M.leg.L[0]), limb(C.b, sw, ld - 0.01, shinMat('L'))],
  };
  const shoeC = solid(M.shoes);
  C.foot = { R: box(C.b, F ? 0.1 : 0.12, 0.1, F ? 0.25 : 0.3, shoeC, 0, 0, 0), L: box(C.b, F ? 0.1 : 0.12, 0.1, F ? 0.25 : 0.3, shoeC, 0, 0, 0) };
  if (M.skirt) C.skirt = box(C.b, F ? 0.42 : 0.46, 0.42, 0.27, M.skirt, 0, 0.74, 0);
  // torso: boxy, a touch narrower at the hem
  const tw = F ? 0.44 : 0.52, td = F ? 0.25 : 0.28;
  const tg = new THREE.BoxGeometry(tw, 0.6, td); { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setX(i, p.getX(i) * (F ? 0.9 : 0.92)); }
  C.torso = new THREE.Mesh(tg, M.torso); C.torso.position.set(0, 1.2, 0); C.b.add(C.torso);
  if (M.coat) C.coat = box(C.b, tw + 0.04, 0.52, td + 0.04, M.coat, 0, 0.66, 0);      // trench coat skirt
  if (M.hood) box(C.b, tw * 0.7, 0.15, 0.17, M.fab, 0, 1.5, -0.11, -0.3);
  if ((M.top.type === 'trench' || M.top.type === 'blazer' || M.top.type === 'jacket') && !M.top.shop) box(C.b, tw * 0.62, 0.08, td * 0.7, M.fab, 0, 1.52, -0.02);
  box(C.b, 0.11, 0.1, 0.11, skin, 0, 1.53, 0);   // neck
  // head
  const hw = F ? 0.2 : 0.21, hh = F ? 0.24 : 0.25, hd = F ? 0.22 : 0.23;
  C.head = new THREE.Group(); C.head.position.set(0, 1.55, 0); C.b.add(C.head);
  const st = L.hair?.style || 'short', HC = L.hair?.color || '#141011';
  const hairM = lam({ map: hairTex(HC, st === 'curls') });
  const fs = lam({ map: sideTex(L, false) }), fb = lam({ map: sideTex(L, true) }), ff = lam({ map: faceTex(L) });
  { const hm = new THREE.Mesh(headGeo(hw, hh, hd), [fs, fs, st === 'bald' ? skin : hairM, skin, ff, fb]); hm.position.set(0, hh / 2 + 0.005, 0); C.head.add(hm); }
  const top = hh + 0.005;
  if (st === 'curls') { box(C.head, hw + 0.026, 0.075, hd + 0.026, hairM, 0, top + 0.02, -0.008); for (let k = 0; k < 12; k++) box(C.head, 0.06, 0.05, 0.06, hairM, -0.085 + (k % 4) * 0.057 + (rnd() - .5) * 0.02, top + 0.06 + rnd() * 0.015, -0.1 + (k >> 2) * 0.075 + (rnd() - .5) * 0.02, rnd() * .4, rnd(), rnd() * .4); }
  if (st === 'side' || st === 'short') box(C.head, hw + 0.01, 0.04, hd + 0.01, hairM, 0, top + 0.005, -0.005);
  if (st === 'side') box(C.head, 0.12, 0.03, 0.05, hairM, -0.03, top + 0.02, hd / 2 - 0.01, 0, 0, -0.15);
  if (st === 'buzz') box(C.head, hw + 0.004, 0.015, hd + 0.004, hairM, 0, top - 0.002, 0);
  if (st === 'ponytail' || st === 'bun' || st === 'long' || st === 'braids') {
    box(C.head, hw + 0.012, 0.04, hd + 0.012, hairM, 0, top, -0.005);
    if (st !== 'bun') for (const s of [-1, 1]) box(C.head, 0.03, 0.1, hd * 0.8, hairM, s * (hw / 2 + 0.008), top - 0.06, -0.02);
    else for (const s of [-1, 1]) box(C.head, 0.016, 0.05, hd * 0.7, hairM, s * (hw / 2 + 0.004), top - 0.035, -0.03);
    if (st === 'bun') box(C.head, 0.11, 0.1, 0.09, hairM, 0, top - 0.01, -hd / 2 - 0.02);
    if (st === 'ponytail') { box(C.head, 0.07, 0.06, 0.06, hairM, 0, top - 0.04, -hd / 2 - 0.02); box(C.head, 0.06, 0.26, 0.05, hairM, 0, top - 0.2, -hd / 2 - 0.03, 0.15); }
    if (st === 'braids') { for (const s2 of [-1, 1]) { const b = box(C.head, 0.05, 0.4, 0.05, hairM, s2 * (hw / 2 + 0.005), top - 0.33, 0.02, 0.18, 0, s2 * 0.08); for (let k = 0; k < 6; k++) box(b, 0.058, 0.018, 0.058, hairM, 0, -0.18 + k * 0.07, 0); box(b, 0.04, 0.03, 0.04, solid('#c8a040'), 0, -0.2, 0); } }
    if (st === 'long') box(C.head, hw + 0.03, 0.3, 0.06, hairM, 0, top - 0.2, -hd / 2 - 0.01);
  }
  for (const s of [-1, 1]) box(C.head, 0.03, 0.06, 0.05, skin, s * (hw / 2 + 0.002), hh / 2, -0.005);   // ears
  const FZ = hd / 2 + 0.0015, ty = (y) => top - (y / 48) * hh, tx = (x) => (x / 40 - 0.5) * hw;
  C.EY = ty(20.5); C.FZ = FZ;
  C.iris = [tx(12), tx(28)].map((x) => box(C.head, 0.0105, 0.0156, 0.003, solid(L.eyes || '#24160f'), x, C.EY, FZ));
  C.irisX = [tx(12), tx(28)];
  C.lid = [tx(12), tx(28)].map((x) => box(C.head, 0.033, 0.017, 0.004, lam({ color: hex(L.skin) * 1 }), x, C.EY + 0.008, FZ + 0.002));
  for (const l of C.lid) l.material = lam({ map: skinT });
  C.brow = [tx(11.5), tx(28.5)].map((x) => box(C.head, 0.044, 0.008, 0.004, solid(L.browColor || HC), x, ty(15.5), FZ + 0.003));
  C.browY = ty(15.5);
  C.mouthY = ty(36.2);
  C.mouth = box(C.head, 0.046, 0.012, 0.003, solid('#24090a'), 0, C.mouthY, FZ + 0.001);
  // accessories
  const acc = L.acc || [];
  if (acc.includes('chain')) { const ch = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.011, 3, 14), lam({ color: 0xd4d8de, emissive: 0x3a3c40 })); ch.position.set(0, 1.44, 0.07); ch.rotation.x = 1.15; C.b.add(ch); }
  if (acc.includes('hoops')) for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.004, 3, 10), lam({ color: 0xe8c860, emissive: 0x3a3010 })); h.position.set(s * (hw / 2 + 0.012), hh * 0.38, 0); h.rotation.y = Math.PI / 2; C.head.add(h); }
  if (acc.includes('stud')) box(C.head, 0.012, 0.012, 0.012, lam({ color: 0xe8e8f0, emissive: 0x444450 }), -(hw / 2 + 0.012), hh * 0.42, 0.01);
  if (acc.includes('cap')) { const cp = solid(L.capColor || '#1a1a1e'); box(C.head, hw + 0.02, 0.07, hd + 0.02, cp, 0, top + 0.02, -0.005); box(C.head, hw * 0.9, 0.012, 0.1, cp, 0, top - 0.005, hd / 2 + 0.05); }
  if (acc.includes('glasses3d')) box(C.head, hw * 0.92, 0.012, 0.01, solid('#2a1a18'), 0, C.EY + 0.012, FZ + 0.006);
  // arms
  const aw = F ? 0.11 : 0.13, ad = F ? 0.12 : 0.14;
  const lower = (side) => M.short ? skin : M.sleeve[side][1];
  C.arm = {
    R: [limb(C.b, aw, ad, M.sleeve.R[0]), limb(C.b, aw * 0.9, ad * 0.91, lower('R')), limb(C.b, 0.072, 0.04, skin)],
    L: [limb(C.b, aw, ad, M.sleeve.L[0]), limb(C.b, aw * 0.9, ad * 0.91, lower('L')), limb(C.b, 0.072, 0.04, skin)],
  };
  // props (created lazily)
  C.props = {};
  C.prop = (k) => C.props[k] || (C.props[k] = (() => { const p = makeProp(k); p.visible = false; C.b.add(p); return p; })());
  // blink schedule
  C.blinks = []; for (let t = 0.6 + rnd() * 2; t < 200; t += 2.2 + rnd() * 2.8) C.blinks.push(t);
  return C;
}

// ------------------------------------------------------------------ posing
const tA = V(), tB = V(), tC = V(), tD = V(), tE = V(), hipR = V(), hipL = V();
const mir = (v) => V(-v.x, v.y, v.z);

const kneadAt = (t) => Math.abs(Math.sin(t * Math.PI * 140 / 60)) ** 0.7;   // 1 = hands up, 0 = on the dough; one slam per beat (140 bpm)
// arm targets in body space: [elbowR, handR, elbowL, handL] for a named pose
function armPose(C, pose, t, talk, side) {
  const s = side === 'R' ? -1 : 1, sx = Math.abs(C.SR.x);
  const sw = 0.012 * Math.sin(t * 1.3 + (s > 0 ? 1 : 0));
  switch (pose) {
    case 'pockets': return [V(s * (sx + 0.04), 1.12, 0.0), V(s * 0.12, 1.0, 0.17)];
    case 'cross': return s < 0 ? [V(-(sx - 0.015), 1.07, 0.07), V(0.1, 1.12, 0.175)] : [V(sx - 0.015, 1.08, 0.07), V(-0.1, 1.15, 0.15)];
    case 'hips': return [V(s * (sx + 0.16), 1.2, -0.04), V(s * (sx - 0.03), 0.98, 0.04)];
    case 'hold': case 'tray': return [V(s * (sx - 0.01), 1.12, 0.12), V(s * 0.17, 1.06, 0.34)];
    case 'binoculars': return [V(s * (sx + 0.07), 1.36, 0.1), V(s * 0.085, 1.63, 0.19)];
    case 'knead': { const k = kneadAt(t); return [V(s * (sx + 0.05), 1.2 + 0.16 * k, 0.14), V(s * 0.09, 1.02 + 0.3 * k, 0.42)]; }   // both hands slam down on the bench
    case 'cheer': { const k = Math.abs(Math.sin(t * 9)); return [V(s * (sx + 0.14), 1.6, 0.06), V(s * (sx + 0.1), 1.84 + 0.05 * k, 0.1)]; }
    case 'eat': return s < 0 ? [V(-(sx + 0.03), 1.32, 0.2), V(-0.04, 1.53 + 0.015 * Math.sin(t * 14), 0.22)] : [V(sx + 0.03, 1.15, -0.01), V(sx + 0.035, 0.88, 0.03)];
    case 'shrug': { const k = 0.5 + 0.5 * Math.sin(t * 2.2); return [V(s * (sx + 0.05), 1.12, 0.06), V(s * (sx + 0.1 + 0.03 * k), 1.12 + 0.02 * k, 0.3)]; }
    case 'point': return s < 0 ? [V(-(sx + 0.02), 1.38, 0.22), V(-0.2, 1.44, 0.52)] : [V(sx + 0.03, 1.15, -0.01), V(sx + 0.035, 0.88, 0.03)];
    case 'wave': return s < 0 ? [V(-(sx + 0.12), 1.46, 0.06), V(-(sx + 0.14) + 0.05 * Math.sin(t * 9), 1.76, 0.1)] : [V(sx + 0.03, 1.15, -0.01), V(sx + 0.035, 0.88, 0.03)];
    case 'cash': return s > 0 ? [V(sx + 0.045, 1.15, 0.0), V(0.2, 1.08, 0.22)] : [V(-(sx + 0.03), 1.15, -0.01), V(-(sx + 0.035), 0.88, 0.03)];
    case 'notebook': return s > 0 ? [V(sx + 0.02, 1.14, 0.06), V(0.08, 1.2, 0.3)] : [V(-(sx + 0.02), 1.15, 0.08), V(-0.02, 1.22 + 0.01 * Math.sin(t * 11), 0.32)];
    case 'facepalm': return s < 0 ? [V(-(sx - 0.02), 1.4, 0.24), V(-0.02, 1.68, 0.16)] : [V(sx + 0.03, 1.15, -0.01), V(sx + 0.035, 0.88, 0.03)];
    default: {   // idle; while talking the hands come up a little
      const k = clamp(talk * 1.6, 0, 1), g = Math.sin(t * 3.1 + (s > 0 ? 2 : 0));
      tA.set(s * (sx + 0.03), 1.15 + sw, -0.01); tB.set(s * (sx + 0.035), 0.88 + sw, 0.03);
      tC.set(s * (sx + 0.04), 1.13, 0.06); tD.set(s * 0.19, 1.06 + 0.04 * g, 0.28);
      return [tA.clone().lerp(tC, k), tB.clone().lerp(tD, k)];
    }
  }
}

const DESK = { idle: 1, hold: 1, tray: 1, notebook: 1, cash: 1 };   // poses whose hands rest on the table when the character sits
export function poseChar(C, t, S) {
  // S: {pose, hold, talk, look: {x,y,z} in world or null, walk: {phase, amt}, brow, mood, sit}
  const pose = S.sit && (S.pose || 'pockets') === 'pockets' ? 'idle' : S.pose || 'idle', talk = S.talk || 0;
  const h = C.L.h || 1, down = S.sit ? 0.95 - 0.5 / h : 0, lift = S.sit ? Math.max(0, down + 0.79 / h - 1.06) : 0;   // down: hips to the chair; lift: hands and props to the table top (0.76 m)
  // body sway / breathing
  const walkAmt = S.walk?.amt || 0, ph = S.walk?.phase || 0;
  C.b.position.y = walkAmt * 0.025 * Math.abs(Math.sin(ph)) - down;
  if (S.bob) C.b.position.y += 0.014 * Math.abs(Math.sin(t * Math.PI * 140 / 60));   // story mode: nobody stands still
  C.b.rotation.set((pose === 'knead' ? 0.1 - 0.07 * kneadAt(t) : 0) - 0.02 + 0.006 * Math.sin(t * 2.1) + (pose === 'shrug' ? -0.03 : 0), 0, 0.012 * Math.sin(t * 0.7) + walkAmt * 0.03 * Math.sin(ph));
  C.torso.scale.y = 1 + 0.012 * Math.sin(t * 2 * Math.PI * 0.35);
  // head: look at target (world) -> local yaw/pitch, nod while talking
  let yaw = 0, pitch = 0.04;
  if (S.look) {
    C.g.updateMatrixWorld(true);
    tE.set(S.look.x, S.look.y, S.look.z); C.b.worldToLocal(tE);
    tE.sub(tA.set(0, 1.68, 0));
    yaw = clamp(Math.atan2(tE.x, tE.z), -1.0, 1.0);
    pitch = clamp(-Math.atan2(tE.y, Math.hypot(tE.x, tE.z)), -0.35, 0.4);
  }
  if (pose === 'binoculars') { yaw *= 0.3; pitch = Math.min(pitch, 0.05); }
  const nod = talk > 0.05 ? 0.04 * Math.sin(t * 2 * Math.PI * 2.2) : 0;
  C.head.rotation.set(pitch + nod * 0.6, yaw + 0.03 * Math.sin(t * 0.8), 0.03 * Math.sin(t * 0.5) + (S.tilt || 0));
  // eyes, lids, brows, mouth
  let bl = 0; for (const b of C.blinks) { if (b > t + 0.1) break; bl = Math.max(bl, 1 - Math.abs(t - b) / 0.07); }
  bl = clamp(bl, 0, 1);
  if (S.eyes === 'closed') bl = 1;
  for (const l of C.lid) { l.scale.y = Math.max(0.02, bl); l.position.y = C.EY + 0.008 - 0.0085 * bl; }
  const eyeShift = clamp(yaw * 0.012, -0.006, 0.006);
  C.iris.forEach((ir, i) => { ir.position.x = C.irisX[i] + eyeShift; });
  const browUp = (S.brow === 'up' ? 0.012 : S.brow === 'down' ? -0.006 : 0) + (talk > 0.4 ? 0.004 : 0);
  C.brow[0].position.y = C.browY + browUp; C.brow[1].position.y = C.browY + browUp * (S.brow === 'one' ? 0 : 1) + (S.brow === 'one' ? 0.012 : 0);
  C.brow[0].rotation.z = S.brow === 'down' ? -0.25 : 0; C.brow[1].rotation.z = S.brow === 'down' ? 0.25 : 0;
  C.mouth.scale.y = 0.3 + 1.35 * talk; C.mouth.position.y = C.mouthY - 0.005 * talk;
  C.mouth.scale.x = S.mood === 'smile' ? 1.25 : 1;
  // legs (walk cycle or standing)
  const hx = Math.abs(C.SR.x) * 0.42;
  for (const side of ['R', 'L']) {
    const s = side === 'R' ? -1 : 1, p = ph + (side === 'R' ? 0 : Math.PI);
    const swing = walkAmt * 0.42 * Math.sin(p), bend = walkAmt * Math.max(0, 0.7 * Math.sin(p + 1.2));
    const hip = (side === 'R' ? hipR : hipL).set(s * hx, 0.95, 0);
    const knee = tA.set(s * (hx + 0.005), 0.95 - 0.45 * Math.cos(swing), 0.45 * Math.sin(swing) + (1 - walkAmt) * 0.01);
    const ank = tB.set(s * (hx + 0.01), knee.y - 0.44 * Math.cos(swing - bend), knee.z + 0.44 * Math.sin(swing - bend));
    if (S.sit) { knee.set(s * (hx + 0.03), 0.95, 0.43); ank.set(s * (hx + 0.03), down + 0.08 / h, 0.45); }
    bone(C.leg[side][0], knee, hip); bone(C.leg[side][1], ank, knee);
    C.foot[side].position.set(ank.x, Math.max(0.05, ank.y - 0.03), ank.z + 0.06); C.foot[side].rotation.set(walkAmt * 0.3 * Math.sin(p - 0.5), s * 0.06, 0);
  }
  for (const [m, y, len] of [[C.skirt, 0.74, 0.42], [C.coat, 0.66, 0.52]]) if (m) {   // skirt and coat tails lie on the lap when seated
    m.position.set(0, S.sit ? 0.96 : y, S.sit ? len * 0.42 : 0); m.rotation.x = S.sit ? Math.PI / 2 : 0; m.scale.set(1, S.sit ? 0.9 : 1, S.sit ? 0.82 : 1);
  }
  // arms
  C.head.updateMatrix();
  for (const side of ['R', 'L']) {
    const sh = side === 'R' ? C.SR : C.SL;
    let el, hd;
    if (pose === 'phone' && side === 'R') {
      hd = tC.set(-0.13, 0.065, 0.02).applyMatrix4(C.head.matrix).clone();
      el = sh.clone().lerp(hd, 0.5).add(tD.set(-0.13, -0.2, 0.12));
    } else {
      const sub = pose === 'phone' ? (S.hold === 'cash' ? 'cash' : 'idle') : pose;
      [el, hd] = armPose(C, sub, t, pose === 'phone' ? 0 : talk, side);
      if (S.sit && DESK[sub]) { if (sub === 'idle') { el.set((side === 'R' ? -1 : 1) * (Math.abs(sh.x) + 0.05), 1.13, 0.13); hd.set((side === 'R' ? -0.13 : 0.15), 1.06 + 0.03 * talk * (1 + Math.sin(t * 3.1 + sh.x * 8)), 0.35); } hd.y += lift; el.y += lift * 0.4; }
      if (walkAmt > 0 && (sub === 'idle')) { const sw = walkAmt * 0.22 * Math.sin(ph + (side === 'R' ? Math.PI : 0)); el.z += sw * 0.5; hd.z += sw; hd.y += Math.abs(sw) * 0.1; }
    }
    bone(C.arm[side][0], el, sh); bone(C.arm[side][1], hd, el);
    tE.copy(hd).sub(el).normalize().multiplyScalar(0.095).add(hd);
    bone(C.arm[side][2], hd, tE);
    C.arm[side][2].visible = !(pose === 'pockets');
  }
  // props
  for (const k in C.props) C.props[k].visible = false;
  const hold = S.hold || (pose === 'phone' ? 'phone' : pose === 'binoculars' ? 'binoculars' : pose === 'notebook' ? 'notebook' : pose === 'cash' ? 'cash' : null);
  const ear = pose === 'phone' && S.hold === 'mug';   // pose phone + mug: a glass pressed to the ear (eavesdropping at the wall)
  if (pose === 'phone' && !ear) { const p = C.prop('phone'); p.visible = true; p.position.copy(tC.set(-0.118, 0.095, 0.035).applyMatrix4(C.head.matrix)); p.quaternion.copy(C.head.quaternion); p.rotateY(-Math.PI / 2); p.rotateX(-0.5); }
  if (hold && hold !== 'phone') {
    const p = C.prop(hold); p.visible = true; p.rotation.set(0, 0, 0); p.scale.setScalar(1);
    if (ear) { p.position.copy(tC.set(-0.2, 0.08, 0.04).applyMatrix4(C.head.matrix)); p.quaternion.copy(C.head.quaternion); p.rotateZ(Math.PI / 2); p.scale.setScalar(1.35); }
    else if (hold === 'binoculars') { p.position.copy(tC.set(0, C.EY, C.FZ + 0.07).applyMatrix4(C.head.matrix)); p.quaternion.copy(C.head.quaternion); }
    else if (hold === 'box' || hold === 'tray') p.position.set(0, 1.06, 0.38);
    else if (hold === 'franz' || hold === 'butter') p.position.set(0, 1.11, 0.42);   // rests on the hands, so they do not cover the corners
    else if (hold === 'dough') { const k = kneadAt(t); p.position.set(0, 0.985, 0.44); p.scale.set(1.15 - 0.2 * k, 0.62 + 0.45 * k, 1.15 - 0.2 * k); }
    else if (hold === 'cash') { p.position.set(0.15, 1.12, 0.29); p.rotation.set(0.35, 0.5, 0.05); }
    else if (hold.startsWith('dial')) { p.position.set(0.1, 1.31, 0.31); p.rotation.set(-0.45, 0, 0); }   // clear of the typing hand
    else if (hold === 'notebook' || hold === 'handy' || hold.startsWith('note:')) { p.position.set(0.06, 1.24, 0.31); p.rotation.set(-0.6, 0, 0); }
    else if (hold === 'brief') { p.position.set(0, 1.24, 0.4); p.rotation.set(-0.25, 0, 0); }   // pose hold: the hands keep the lower corners, the text stays free
    else if (hold === 'key') { p.position.copy(armHand(C, 'R')).add(tC.set(0, -0.055, 0.02)); p.rotation.z = 0.1 * Math.sin(t * 3.2); }
    else if (hold === 'bag') { p.position.set(Math.abs(C.SR.x) + 0.06, 0.86, 0.06); }
    else { p.position.copy(armHand(C, 'R')); }   // croissant, mug, cup: in the right hand
    if (lift && DESK[pose] && p.position.z > 0.28 && !['key', 'croissant', 'mug', 'cup'].includes(hold)) p.position.y += lift;
  }
}
const armHand = (C, side) => { const m = C.arm[side][2]; m.updateMatrix(); return V(0, 0.5, 0).applyMatrix4(m.matrix); };   // bone() does not refresh .matrix: without this the prop used the last frame's hand (inside the body on a fresh page)
