// The people of the town: round-edged block figures. Origin between the feet, face to +z, the person's RIGHT hand is at -x.
import { THREE, rbox, mat, pic, tex, mesh, box, cyl, ball, group, put, shade, bright, clamp, lerp, rng, hash } from './core.js';

export const ART = {};   // p, script (logo pictures), camo-khaki, camo-gray (fabric cut out of the shop photo, 1.04 units wide), colors: filled by main.js
const HIP = 1.12, TOR = 1.08, HEAD = 0.92;

// ------------------------------------------------------------------ the brand's pieces, drawn like the shop photos
export function piece(name, color) {   // -> how a shop piece looks in 3D
  const a = ART.colors[name + '|' + color], b = { White: '#f1f1f1', 'Sky Blue': '#bac4d2', 'Mild Apricot': '#ecebdf', 'Navy Blue': '#202633' }[color.split(' with ')[1]];
  if (!a || (color.includes(' with ') && !b)) throw new Error(`no colour value for "${color}" (run: python3 tools/products.py colors)`);
  const ink = bright(a) > 0.72 && color !== 'Light Purple' ? '#0c0c0e' : '#ffffff', base = { c: a, c2: b, ink, heather: /Flower Gray|Light Gray|Oat Gray/.test(color) };
  if (/^New Era v1 Boxy Zipper$/.test(name)) return { ...base, kind: 'zipper', chest: 'p', sleeve: true };
  if (/^Script Zipper$/.test(name)) return { ...base, kind: 'zipper', chest: 'script' };
  if (/^Basic Zipper$/.test(name)) return { ...base, kind: 'zipper', chest: 'p' };
  if (/^Basic Quarter Zip$/.test(name)) return { ...base, kind: 'quarter', chest: 'p' };
  if (/^Script Club Jacket$/.test(name)) return { ...base, kind: 'club', chest: 'script' };
  if (/^New Era v1 Tee$/.test(name)) return { ...base, kind: 'tee', chest: 'big' };
  if (/^Basic Waffle Long Sleeve Tee$/.test(name)) return { ...base, kind: 'long', chest: 'p', ...(/Camo/.test(color) && { camo: /Khaki/.test(color) ? 'camo-khaki' : 'camo-gray', trim: /Khaki/.test(color) ? '#cdb287' : '#414c48' }) };
  if (/^New Era v1 Open Leg Jogger$/.test(name)) return { ...base, kind: 'jogger', thigh: true, leg: true };
  if (/^Script Open Leg Jogger$/.test(name)) return { ...base, kind: 'jogger', leg: true };
  throw new Error(`"${name}" has no 3D version yet: add it to piece() in engine/js/people.js after looking at the shop photo`);
}
function fabric(g, W, H, s, u = 1.04, o = 0) {   // even heavy fleece: one clean colour, only a breath of weave. Camo: u = width of this side in units, o = which part of the print
  if (s.camo) { const im = ART[s.camo], w = W * 1.04 / u, h = w * im.height / im.width; g.drawImage(im, -(w - W) * o, -Math.max(0, h - H) * (1 - o), w, Math.max(h, H)); return; }
  g.fillStyle = s.c; g.fillRect(0, 0, W, H); const r = rng(7);
  if (s.heather) for (let i = 0; i < W * H / 14; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,92,98,.16)' : 'rgba(255,255,255,.22)'; g.fillRect(r() * W, r() * H, 2, 1); }
}
const inks = {};
function logo(g, which, ink, x, y, w, rot = 0) {   // centre x,y and width in px
  const key = which + ink; if (!inks[key]) { const im = ART[which], c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const q = c.getContext('2d'); q.drawImage(im, 0, 0); const D = q.getImageData(0, 0, c.width, c.height), n = parseInt(ink.slice(1), 16); for (let i = 0; i < D.data.length; i += 4) { D.data[i + 3] = D.data[i]; D.data[i] = n >> 16; D.data[i + 1] = n >> 8 & 255; D.data[i + 2] = n & 255; } q.putImageData(D, 0, 0); inks[key] = c; }
  const im = inks[key], h = w * im.height / im.width; g.save(); g.translate(x, y); g.rotate(rot); g.imageSmoothingQuality = 'high'; g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
}
const bright2 = (hex, k) => shade(hex, k);
const seam = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
function rib(g, W, y, h, c) { g.fillStyle = shade(c, 0.93); g.fillRect(0, y, W, h); for (let x = 3; x < W; x += 9) { g.fillStyle = shade(c, 0.82); g.fillRect(x, y, 3, h); } g.fillStyle = shade(c, 0.72); g.fillRect(0, y, W, 3); }

function topFront(s, backside, wide = 1) {   // wide: the zipper for several people, stretched only between the details
  return pic(560 * wide | 0, 580, (g, W, H) => {
    fabric(g, W, H, s); const d = shade(s.c, 0.78), dd = shade(s.c, 0.6), m = W / 2;
    if (s.kind === 'zipper' || s.kind === 'quarter' || s.kind === 'club') rib(g, W, H - 62, 62, s.kind === 'club' ? s.c2 : s.c);
    if (s.kind === 'long') { g.strokeStyle = s.trim || shade(s.c, 0.93); g.lineWidth = 44; g.beginPath(); g.ellipse(m, -22, 128, 62, 0, 0, Math.PI); g.stroke(); seam(g, shade(s.trim || s.c, 0.78), 3, [0, H - 22], [W, H - 22]); }
    if (backside) return;
    if (s.kind === 'zipper') {
      const q = (wide - 1) * 200; seam(g, d, 5, [m - 190 - q, H - 62], [m - 128 - q, H - 235], [m - 14, H - 235]); seam(g, d, 5, [m + 190 + q, H - 62], [m + 128 + q, H - 235], [m + 14, H - 235]);
    }
    if (s.kind === 'club') { seam(g, d, 5, [m - 170, H - 90], [m - 150, H - 230]); seam(g, d, 5, [m + 170, H - 90], [m + 150, H - 230]); }
    if (s.kind === 'zipper' || s.kind === 'club') {
      g.fillStyle = dd; g.fillRect(m - 9, 0, 18, H); for (let y = 0; y < H; y += 9) { g.fillStyle = y % 18 ? '#c9ccd2' : '#8b9098'; g.fillRect(m - 4, y, 8, 6); }
      g.fillStyle = '#e8eaee'; g.fillRect(m - 9, 34, 18, 26); g.fillStyle = '#9aa0a8'; g.fillRect(m - 5, 58, 10, 26);
    }
    if (s.kind === 'quarter') { g.fillStyle = dd; g.fillRect(m - 8, 0, 16, 190); for (let y = 0; y < 185; y += 9) { g.fillStyle = y % 18 ? '#c9ccd2' : '#8b9098'; g.fillRect(m - 4, y, 8, 6); } seam(g, d, 5, [m - 60, 0], [m - 46, 200], [m + 46, 200], [m + 60, 0]); }
    if (s.kind === 'tee') { g.strokeStyle = d; g.lineWidth = 9; g.beginPath(); g.ellipse(m, -14, 118, 58, 0, 0, Math.PI); g.stroke(); }
    if (s.chest === 'p') logo(g, 'p', s.ink, m + 132 + (wide - 1) * 110, 165, 122);
    if (s.chest === 'script') logo(g, 'script', s.ink, s.kind === 'club' ? m - 140 : m + 140, 175, 190);
    if (s.chest === 'big') logo(g, 'p', s.ink, m, 235, 372);
    if (s.kind === 'suit' || s.kind === 'shirt') {
      if (s.kind === 'suit') { g.fillStyle = s.c2 || '#ffffff'; g.beginPath(); g.moveTo(m - 95, 0); g.lineTo(m + 95, 0); g.lineTo(m, 330); g.fill(); seam(g, dd, 8, [m - 110, 0], [m - 60, 190], [m, 335], [m, H]); seam(g, dd, 8, [m + 110, 0], [m + 60, 190], [m, 335]); }
      else { seam(g, d, 5, [m, 0], [m, H]); for (let y = 60; y < H; y += 100) { g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(m, y, 9, 0, 7); g.fill(); } }
      if (s.tie) { g.fillStyle = s.tie; g.beginPath(); g.moveTo(m - 26, 0); g.lineTo(m + 26, 0); g.lineTo(m + 15, 44); g.lineTo(m + 34, 260); g.lineTo(m, 306); g.lineTo(m - 34, 260); g.lineTo(m - 15, 44); g.fill(); }
    }
    if (s.kind === 'stripes') for (let y = 40; y < H; y += 110) { g.fillStyle = s.c2; g.fillRect(0, y, W, 52); }
    if (s.kind === 'puffer') for (let y = 90; y < H; y += 110) seam(g, d, 10, [0, y], [W, y]);
    if (s.kind === 'apron') { g.fillStyle = s.c2; g.fillRect(m - 170, 90, 340, H); seam(g, s.c2, 26, [m - 150, 100], [m - 110, 0]); seam(g, s.c2, 26, [m + 150, 100], [m + 110, 0]); }
    if (s.kind === 'armor') { const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, bright2(s.c, 1.25)); l.addColorStop(0.45, s.c); l.addColorStop(1, shade(s.c, 0.7)); g.fillStyle = l; g.fillRect(0, 0, W, H); if (s.rust) for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${120 + i % 40},60,20,.35)`; g.beginPath(); g.arc((i * 137) % W, (i * 211) % H, 12 + (i * 7) % 34, 0, 7); g.fill(); } seam(g, dd, 9, [m, 40], [m, 330]); seam(g, dd, 9, [30, 330], [W - 30, 330]); seam(g, dd, 9, [30, 420], [W - 30, 420]); seam(g, dd, 9, [90, 60], [m, 150], [W - 90, 60]); g.fillStyle = dd; for (const x of [50, W - 50]) for (const y of [60, 200, 375, 470]) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); } }
    if (s.kind === 'robe') { g.fillStyle = s.c2; g.beginPath(); g.moveTo(m - 100, 0); g.lineTo(m + 100, 0); g.lineTo(m, 300); g.fill(); seam(g, d, 34, [m - 110, 0], [m, 310], [m, H]); seam(g, d, 34, [m + 110, 0], [m, 310]); g.fillStyle = shade(s.c, 0.86); g.fillRect(0, 380, W, 64); g.fillRect(m + 20, 400, 46, 150); g.fillRect(m - 70, 400, 46, 130); }
    if (s.kind === 'feathers') { for (let y = 40; y < H + 40; y += 62) for (let x = (y / 62 | 0) % 2 ? 0 : 38; x < W + 40; x += 76) { g.fillStyle = shade(s.c, 0.9); g.beginPath(); g.arc(x, y, 42, 0, Math.PI); g.fill(); g.fillStyle = s.c; g.beginPath(); g.arc(x, y - 7, 42, 0, Math.PI); g.fill(); } }
    if (s.kind === 'cardigan') { g.fillStyle = s.c2; g.beginPath(); g.moveTo(m - 90, 0); g.lineTo(m + 90, 0); g.lineTo(m, 260); g.fill(); seam(g, dd, 6, [m, 260], [m, H]); }
  });
}
const side = (s) => pic(200, 400, (g, W, H) => { fabric(g, W, H, s, 0.58, 0.8); if (/zipper|quarter|club/.test(s.kind)) rib(g, W, H - 43, 43, s.kind === 'club' ? s.c2 : s.c); });
function sleeve(s, part, outer) {   // part 0 upper arm, 1 forearm; outer: the side with the word mark
  return pic(200, 330, (g, W, H) => {
    fabric(g, W, H, s, 0.33, part ? 0.7 : 0.25); if (s.kind === 'club') { g.fillStyle = s.c2; g.fillRect(outer ? 52 : W, 0, 96, H); }
    if (part && /zipper|quarter|club|long/.test(s.kind)) rib(g, W, H - 52, 52, s.kind === 'club' ? s.c2 : s.trim || s.c);
    if (s.kind === 'puffer') for (let y = 80; y < H; y += 95) seam(g, shade(s.c, 0.78), 9, [0, y], [W, y]);
    if (s.kind === 'stripes') for (let y = 30; y < H; y += 110) { g.fillStyle = s.c2; g.fillRect(0, y, W, 52); }
    if (outer && s.sleeve) logo(g, 'script', s.ink, W / 2, part ? -20 : H - 20, 470, -Math.PI / 2);   // runs over the elbow, one half on each part
  });
}
function legTex(s, part, right, front) {   // part 0 thigh, 1 shin
  return pic(260, 300, (g, W, H) => {
    fabric(g, W, H, s); if (s.kind === 'jogger' && part === 0) { rib(g, W, 0, 26, s.c); }
    if (s.kind === 'jogger' && part === 1) seam(g, shade(s.c, 0.8), 4, [0, H - 26], [W, H - 26]);
    if (s.thigh && !part && !right && front) logo(g, 'p', s.ink, W * 0.56, 110, 108);
    if (s.leg && part && right && front) logo(g, 'script', s.ink, W * 0.34, H * 0.46, 262, -Math.PI / 2);
    if (s.kind === 'jeans') { seam(g, shade(s.c, 1.3), 3, [W - 22, 0], [W - 22, H]); }
  });
}
const M6 = (a, b, c, d, e, f) => [a, b, c, d, e, f];   // +x -x top bottom front back

// ------------------------------------------------------------------ faces: drawn, one picture per expression / mouth / blink
const MOUTH = { neutral: 'flat', happy: 'smile', smug: 'smirk', shock: 'o', sad: 'frown', angry: 'grit', love: 'smile', dead: 'flat', cold: 'teeth', sus: 'smirk', strict: 'flat', cry: 'frown', nervous: 'wobble', sleep: 'o', grin: 'grin' };
function face(L, expr, talk, blink, look) {
  return tex(384, 384, (g, W, H) => {
    g.fillStyle = L.skin; g.fillRect(0, 0, W, H); const dark = shade(L.skin, 0.72), hair = L.brow || L.hair?.c || '#1a1210', cx = W / 2, ey = 178, ex = 78;
    if (L.blush !== false) { g.fillStyle = 'rgba(255,96,96,.20)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 122, 248, 34, 20, 0, 0, 7); g.fill(); } }
    if (L.old) { seam(g, dark, 5, [cx - 60, 84], [cx + 60, 84]); seam(g, dark, 4, [cx - 128, 226], [cx - 108, 236]); seam(g, dark, 4, [cx + 128, 226], [cx + 108, 236]); }
    const lid = blink ? 1 : { smug: 0.42, sus: 0.5, dead: 0.42, strict: 0.2, sad: 0.2, cry: 0.3, love: 0 }[expr] || 0, wide = expr === 'shock' ? 1.22 : expr === 'grin' ? 1.16 : expr === 'cold' ? 1.1 : 1;
    for (const s of [-1, 1]) {
      const x = cx + s * ex, rx = 40 * wide, ry = 50 * wide;
      if (expr === 'love' && !blink) { g.fillStyle = '#ff2f55'; g.save(); g.translate(x, ey + 4); g.scale(1.5, 1.5); g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-46, -4, -24, -34, 0, -12); g.bezierCurveTo(24, -34, 46, -4, 0, 26); g.fill(); g.restore(); continue; }
      if (blink) { g.strokeStyle = 'rgba(20,10,10,.85)'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.arc(x, ey - 22, 44, 0.5, Math.PI - 0.5); g.stroke(); }
      else { g.save(); g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, 7); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(20,10,10,.55)'; g.stroke(); g.clip();
      const px = x + look[0] * 14, py = ey + 4 + look[1] * 14, pr = expr === 'shock' ? 13 : expr === 'grin' ? 15 : 25;
      g.fillStyle = L.eyes || '#3a2114'; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill(); g.fillStyle = '#0b0708'; g.beginPath(); g.arc(px, py, pr * 0.62, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px - pr * 0.36, py - pr * 0.4, pr * 0.32, 0, 7); g.fill();
      if (lid) { g.fillStyle = shade(L.skin, 0.93); g.fillRect(x - 60, ey - 70, 120, 70 - 50 + 100 * lid); seam(g, 'rgba(20,10,10,.8)', 7, [x - 44, ey - 50 + 100 * lid], [x + 44, ey - 50 + 100 * lid]); }
      g.restore(); }
      if (L.lashes) { seam(g, '#1a0d10', 9, [x + s * 20, ey - 48 * wide], [x + s * 48, ey - 62 * wide]); seam(g, '#1a0d10', 8, [x + s * 34, ey - 36 * wide], [x + s * 58, ey - 42 * wide]); }
      if (expr === 'cry') { g.fillStyle = '#6cc7ff'; g.beginPath(); g.ellipse(x + s * 8, ey + 92, 13, 30, 0, 0, 7); g.fill(); }
      // brows carry the emotion
      const up = { shock: -26, grin: -30, happy: -10, love: -12, sad: -4, cry: -4, cold: -6, nervous: -10, angry: 14, strict: 12, dead: 6 }[expr] || 0, tilt = { angry: 24, strict: 22, sad: -22, cry: -24, cold: -18, nervous: -18 }[expr] || 0, one = (expr === 'smug' || expr === 'sus') && s === 1 ? -22 : 0;
      seam(g, hair, L.lashes ? 11 : 17, [x - s * 34, ey - 78 + up + tilt + one], [x + s * 38, ey - 80 + up - tilt * 0.5 + one]);
    }
    if (L.glasses) { g.strokeStyle = L.glasses; g.lineWidth = 11; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(cx + s * ex - 56, ey - 58, 112, 116, 26); g.stroke(); } seam(g, L.glasses, 11, [cx - 22, ey - 6], [cx + 22, ey - 6]); }
    seam(g, dark, 8, [cx - 9, 246], [cx + 9, 246]);
    // mouth
    const my = 300, kind = MOUTH[expr] || 'flat', lip = L.lips || dark, mw = 1;
    g.lineCap = 'round';
    if (talk > 0) {
      const o = 14 + talk * 17, w = (talk > 2 ? 44 : 52) * mw; g.fillStyle = '#4a0f17'; g.beginPath(); g.ellipse(cx, my, w, o, 0, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(cx - 60, my - o - 4, 120, 15); g.fillStyle = '#e4566a'; g.beginPath(); g.ellipse(cx, my + o, w * 0.7, o * 0.62, 0, 0, 7); g.fill(); g.restore(); g.strokeStyle = lip; g.lineWidth = L.lips ? 9 : 5; g.beginPath(); g.ellipse(cx, my, w, o, 0, 0, 7); g.stroke();
    } else if (kind === 'grin') { g.beginPath(); g.moveTo(cx - 136, my - 58); g.quadraticCurveTo(cx, my + 4, cx + 136, my - 58); g.quadraticCurveTo(cx + 92, my + 74, cx, my + 76); g.quadraticCurveTo(cx - 92, my + 74, cx - 136, my - 58); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.save(); g.clip(); for (let x = -120; x <= 120; x += 27) seam(g, '#b9b2b4', 4, [cx + x, my - 70], [cx + x * 0.9, my + 90]); seam(g, '#8a8488', 5, [cx - 130, my - 30], [cx - 60, my + 12], [cx, my + 22], [cx + 60, my + 12], [cx + 130, my - 30]); g.restore(); g.strokeStyle = lip; g.lineWidth = 12; g.stroke();   // far too many teeth, from ear to ear
    } else if (kind === 'o') { g.fillStyle = '#4a0f17'; g.beginPath(); g.ellipse(cx, my + 6, 30, 40, 0, 0, 7); g.fill(); g.fillStyle = '#e4566a'; g.beginPath(); g.ellipse(cx, my + 30, 19, 13, 0, 0, 7); g.fill(); }
    else if (kind === 'teeth' || kind === 'grit') { g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(cx - 54, my - 18, 108, 36, 12); g.fill(); g.strokeStyle = '#3a1518'; g.lineWidth = 7; g.stroke(); for (let x = -36; x <= 36; x += 18) seam(g, '#8a8488', 3, [cx + x, my - 15], [cx + x, my + 15]); seam(g, '#3a1518', 4, [cx - 50, my], [cx + 50, my]); }
    else {
      g.strokeStyle = L.lips || shade(L.skin, 0.42); g.lineWidth = 12; g.beginPath();
      if (kind === 'smile') { g.fillStyle = '#4a0f17'; g.moveTo(cx - 54, my - 14); g.quadraticCurveTo(cx, my + 62, cx + 54, my - 14); g.closePath(); g.fill(); g.save(); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(cx - 60, my - 20, 120, 20); g.restore(); }
      if (kind === 'smirk') { g.moveTo(cx - 36, my + 6); g.quadraticCurveTo(cx + 14, my + 22, cx + 52, my - 18); }
      if (kind === 'frown') { g.moveTo(cx - 42, my + 20); g.quadraticCurveTo(cx, my - 26, cx + 42, my + 20); }
      if (kind === 'flat') { g.moveTo(cx - 36, my); g.lineTo(cx + 36, my); }
      if (kind === 'wobble') { g.moveTo(cx - 44, my); g.bezierCurveTo(cx - 24, my - 22, cx - 12, my + 22, cx, my); g.bezierCurveTo(cx + 12, my - 22, cx + 24, my + 22, cx + 44, my); }
      g.stroke();
    }
    if (L.beard) { g.fillStyle = L.beard; if (L.moustache) { g.beginPath(); g.ellipse(cx - 34, 274, 44, 17, -0.18, 0, 7); g.ellipse(cx + 34, 274, 44, 17, 0.18, 0, 7); g.fill(); } else { g.globalCompositeOperation = 'destination-over'; g.globalCompositeOperation = 'source-over'; g.beginPath(); g.moveTo(0, 236); g.lineTo(44, 262); g.quadraticCurveTo(60, 352, cx, 352); g.quadraticCurveTo(W - 60, 352, W - 44, 262); g.lineTo(W, 236); g.lineTo(W, H); g.lineTo(0, H); g.fill(); } }
  });
}

// ------------------------------------------------------------------ hair and things on the head (head box: 0.92 wide, 0.88 high, 0.84 deep, centre at 0)
function hair(h = {}) {
  const g = new THREE.Group(), c = h.c || '#1a1210', m = mat(c), r = rng(hash(h.style || 'x')); const add = (w, hh, d, x, y, z, rr = 0.09) => g.add(mesh(rbox(w, hh, d, rr), m, x, y, z));
  const st = h.style || 'short';
  if (st === 'bald') return g;
  if (st === 'curls' || st === 'strip') {
    for (let i = 0; i < 46; i++) {
      const a = r() * 6.283, q = Math.sqrt(r()), x = Math.cos(a) * q * 0.47, z = Math.sin(a) * q * 0.44 - 0.02, y = 0.5 + (1 - q * q) * 0.16 + r() * 0.05;
      if (st === 'strip' && Math.abs(x - 0.02) < 0.16) continue;   // the barber did not ask
      const b = mesh(new THREE.IcosahedronGeometry(0.115 + r() * 0.035, 1), m, x, y, z); g.add(b);
    }
    if (st === 'curls') add(0.92, 0.16, 0.84, 0, 0.44, -0.02, 0.07);
    if (st === 'curls') for (let i = 0; i < 9; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.1, 1), m, -0.4 + i * 0.1, 0.42 + r() * 0.05, 0.4));
    for (const s of [-1, 1]) add(0.08, 0.36, 0.62, s * 0.46, 0.26, -0.08, 0.03); add(0.9, 0.5, 0.1, 0, 0.2, -0.42, 0.04);
  }
  if (st === 'buzz') add(0.95, 0.2, 0.87, 0, 0.41, -0.01, 0.1);
  if (st === 'short' || st === 'side') { add(0.98, 0.26, 0.92, 0, 0.44, -0.02, 0.12); add(0.96, 0.5, 0.14, 0, 0.2, -0.4, 0.06); for (const s of [-1, 1]) add(0.1, 0.34, 0.5, s * 0.46, 0.27, -0.12, 0.04); add(st === 'side' ? 0.62 : 0.8, 0.18, 0.2, st === 'side' ? -0.14 : 0, 0.43, 0.4, 0.08); }
  if (st === 'long' || st === 'pony' || st === 'bun') {
    add(1.0, 0.24, 0.94, 0, 0.45, -0.02, 0.12); add(0.5, 0.2, 0.16, -0.2, 0.4, 0.42, 0.07); add(0.46, 0.16, 0.16, 0.24, 0.42, 0.42, 0.07);
    if (st === 'long') { add(1.02, 1.32, 0.24, 0, -0.14, -0.42, 0.11); for (const s of [-1, 1]) add(0.17, 1.12, 0.36, s * 0.49, -0.1, -0.12, 0.08); }
    else { add(0.98, 0.6, 0.16, 0, 0.18, -0.4, 0.07); for (const s of [-1, 1]) add(0.09, 0.4, 0.5, s * 0.47, 0.24, -0.14, 0.04); if (st === 'pony') { add(0.26, 0.26, 0.26, 0, 0.38, -0.56, 0.1); add(0.24, 0.9, 0.24, 0, -0.08, -0.62, 0.11); } else g.add(mesh(new THREE.IcosahedronGeometry(0.27, 2), m, 0, 0.66, -0.16)); }
  }
  return g;
}
function wear(n) {
  const g = new THREE.Group();
  if (n === 'headphones') { const b = mesh(new THREE.TorusGeometry(0.56, 0.05, 8, 24, Math.PI), mat('#f2f3f5'), 0, 0.06, 0); g.add(b); for (const s of [-1, 1]) { const e = cyl(0.2, 0.2, 0.16, '#ff4d6d', 0, 0, 0); e.rotation.z = Math.PI / 2; e.position.set(s * 0.56, 0, 0); g.add(e); } }
  if (n === 'tophat') { g.add(cyl(0.62, 0.62, 0.06, '#17171c', 0, 0.46, 0, 28), cyl(0.42, 0.4, 0.6, '#17171c', 0, 0.5, 0, 28), cyl(0.425, 0.42, 0.12, '#d4a72c', 0, 0.53, 0, 28)); }
  if (n === 'cap') { g.add(box(0.98, 0.26, 0.92, '#24262c', 0, 0.36, -0.02, 0.12), box(0.8, 0.06, 0.42, '#24262c', 0, 0.38, 0.6, 0.03)); }
  if (n === 'beanie') { g.add(box(1.0, 0.4, 0.94, '#c8452f', 0, 0.32, -0.02, 0.16), box(1.03, 0.16, 0.97, '#a53622', 0, 0.28, -0.02, 0.06), ball(0.13, '#f4f0e8', 0, 0.8, 0)); }
  if (n === 'police') { g.add(box(1.0, 0.22, 0.94, '#1c3566', 0, 0.42, -0.02, 0.1), box(0.8, 0.05, 0.36, '#0d0f14', 0, 0.41, 0.56, 0.02), ball(0.07, '#e8c040', 0, 0.53, 0.47)); }
  if (n === 'crown') { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.add(box(0.2, i % 2 ? 0.36 : 0.24, 0.08, mat('#f0b429', { shine: 1 }), Math.sin(a) * 0.4, 0.42, Math.cos(a) * 0.36, 0.03)); g.children.at(-1).rotation.y = a; } }
  if (n === 'towel') { const m = mat('#ffffff'), q = mat('#dfe7ee'); g.add(mesh(rbox(1.04, 0.34, 1.0, 0.15), m, 0, 0.42, -0.02), mesh(rbox(0.8, 0.42, 0.78, 0.2), m, 0.05, 0.68, -0.08), mesh(rbox(0.3, 0.28, 0.3, 0.12), q, 0.16, 0.93, -0.1), mesh(rbox(1.06, 0.06, 1.02, 0.03), q, 0, 0.36, -0.02)); }
  if (n === 'helmet' || n === 'helmet_rust') { const c = n === 'helmet' ? '#b7bfca' : '#a5673a', m = mat(c), d = mat(shade(c, 0.72)); g.add(mesh(rbox(1.12, 0.42, 1.08, 0.18), m, 0, 0.42, -0.03), mesh(rbox(1.12, 0.9, 0.3, 0.1), m, 0, -0.02, -0.42), mesh(rbox(0.14, 0.86, 0.72, 0.06), m, -0.55, -0.02, -0.12), mesh(rbox(0.14, 0.86, 0.72, 0.06), m, 0.55, -0.02, -0.12), mesh(rbox(1.0, 0.16, 0.3, 0.05), d, 0, 0.5, 0.52)); for (let i = 0; i < 3; i++) g.add(box(0.72, 0.03, 0.02, '#2b3038', 0, 0.45 + i * 0.045, 0.68, 0.01)); for (let i = 0; i < 4; i++) g.add(mesh(rbox(0.16, 0.42 - i * 0.05, 0.2, 0.07), mat('#d32f3f'), 0, 0.76 - i * 0.04, 0.12 - i * 0.18)); }
  if (n === 'chicken') { const w = mat('#fbfaf4'), r = mat('#e0322b'), y = mat('#f5a623'); g.add(mesh(rbox(1.16, 0.5, 1.1, 0.2), w, 0, 0.44, -0.04), mesh(rbox(1.16, 1.0, 0.34, 0.14), w, 0, -0.04, -0.42)); for (const s of [-1, 1]) g.add(mesh(rbox(0.16, 0.95, 0.78, 0.07), w, s * 0.55, -0.05, -0.1), ball(0.1, '#17171c', s * 0.3, 0.62, 0.47), ball(0.035, '#ffffff', s * 0.3 - 0.03, 0.66, 0.56)); for (let i = 0; i < 4; i++) g.add(mesh(rbox(0.16, 0.36 - Math.abs(i - 1) * 0.07, 0.24, 0.08), r, 0, 0.8, 0.3 - i * 0.2)); const b = mesh(new THREE.ConeGeometry(0.17, 0.42, 4), y, 0, 0.5, 0.7); b.rotation.x = Math.PI / 2; b.rotation.z = 0; g.add(b, mesh(rbox(0.12, 0.2, 0.08, 0.04), r, 0, 0.32, 0.6)); }
  if (n === 'goggles') { g.add(mesh(rbox(0.86, 0.3, 0.16, 0.08), mat('#ff7a3d'), 0, 0.42, 0.5), mesh(rbox(0.72, 0.18, 0.04, 0.02), mat('#9fdcff', { glow: 1 }), 0, 0.42, 0.585), mesh(rbox(1.02, 0.1, 0.94, 0.04), mat('#33373e'), 0, 0.42, -0.02), cyl(0.05, 0.05, 1.0, '#ff7a3d', 0.6, 0.0, 0.1)); }
  if (n === 'peel') { const y = mat('#ffd93b'); g.add(mesh(rbox(0.3, 0.12, 0.3, 0.05), y, 0, 0.93, -0.12)); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4, q = mesh(rbox(0.17, 0.56, 0.06, 0.03), y, Math.sin(a) * 0.3, 0.74, -0.12 + Math.cos(a) * 0.3); q.rotation.set(0.55 * -Math.cos(a), 0, 0.55 * Math.sin(a)); g.add(q); } g.add(box(0.09, 0.16, 0.09, '#7a5133', 0, 0.96, -0.12, 0.02)); }
  if (n === 'halo') { const h = mesh(new THREE.TorusGeometry(0.42, 0.055, 10, 32), mat('#ffd23f', { glow: 1 }), 0, 0.98, -0.02); h.rotation.x = Math.PI / 2 - 0.22; g.add(h); }
  if (n === 'santa') { const c = cyl(0.03, 0.46, 0.7, '#d32f2f', 0, 0.44, -0.02); c.rotation.z = 0.25; g.add(c, box(1.02, 0.18, 0.96, '#ffffff', 0, 0.36, -0.02, 0.08), ball(0.13, '#ffffff', -0.24, 1.12, -0.02)); }
  return g;
}
// a paper tag on a string, hangs on the chest beside the zip: {"hang": "NEU"}
export function hangtag(text) {
  const f = pic(170, 260, (g, W, H) => { g.fillStyle = '#fffdf6'; g.fillRect(0, 0, W, H); g.fillStyle = '#2b2b30'; g.beginPath(); g.arc(W / 2, 24, 10, 0, 7); g.fill(); let f = 88; g.font = `900 ${f}px Town`; f *= Math.min(1, (W - 22) / g.measureText(text).width); g.font = `900 ${f}px Town`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e0322b'; g.fillText(text, W / 2, 104); const r = rng(6); g.fillStyle = '#17171c'; for (let x = 24; x < W - 24;) { const w = 3 + r() * 6; g.fillRect(x, 172, w, 62); x += w + 3 + r() * 6; } }), w = mat('#fffdf6');
  return group(cyl(0.012, 0.012, 0.2, '#f4f4f4', 0, -0.2, 0, 6), mesh(rbox(0.36, 0.55, 0.025, 0.012), M6(w, w, w, w, f, w), 0, -0.45, 0));
}
// a sticker on the forehead: {"sticker": "RETOURE"}
function sticker(text) { const f = pic(420, 150, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#e0322b'; g.fillRect(10, 10, W - 20, H - 20); let f = 92; g.font = `900 ${f}px Town`; f *= Math.min(1, (W - 60) / g.measureText(text).width); g.font = `900 ${f}px Town`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText(text, W / 2, H / 2 + 5); }), w = mat('#ffffff'), m = mesh(rbox(0.78, 0.28, 0.02, 0.01), M6(w, w, w, w, f, w), 0.03, 0.4, 0.55); m.rotation.z = 0.1; return group(m); }
// a swimming ring round the hips: {"ring": "duck"}, {"ring": 2} = two of them, one on the other
function ring() { const g = group(); for (let i = 0; i < 12; i++) { const s = mesh(new THREE.TorusGeometry(0.8, 0.27, 14, 8, Math.PI / 6 + 0.02), mat(i % 2 ? '#ffffff' : '#ffc93c'), 0, 0, 0); s.rotation.set(Math.PI / 2, 0, i * Math.PI / 6); g.add(s); } g.add(mesh(rbox(0.5, 0.52, 0.48, 0.2), mat('#ffc93c'), 0, 0.42, 1.0), mesh(rbox(0.34, 0.12, 0.26, 0.05), mat('#f07a1f'), 0, 0.36, 1.3), ball(0.05, '#17171c', -0.14, 0.52, 1.23), ball(0.05, '#17171c', 0.14, 0.52, 1.23)); return g; }
function held(n) {
  const g = new THREE.Group();
  if (n === 'bag') { const b = mesh(new THREE.IcosahedronGeometry(0.62, 2), mat('#2f6fe0'), 0, -0.62, 0); b.scale.set(1, 1.15, 0.8); g.add(b); const r = rng(3); for (let i = 0; i < 9; i++) { const q = bottle(['#3aa655', '#8b5a2b', '#bfe8f5'][i % 3]); q.position.set((r() - 0.5) * 0.7, -0.15 + r() * 0.25, (r() - 0.5) * 0.5); q.rotation.set(r() - 0.5, 0, r() - 0.5); g.add(q); } }
  if (n === 'megaphone') { const c = cyl(0.34, 0.09, 0.6, mat('#f0b429', { shine: 1 }), 0, 0, 0); c.rotation.x = Math.PI / 2; c.position.set(0.1, 0.02, 0.42); g.add(c); }
  if (n === 'stick') { const c = cyl(0.03, 0.03, 1.5, '#7a4a22'); c.position.y = -0.7; g.add(c); }
  if (n === 'scissors') { g.add(box(0.04, 0.5, 0.03, '#d9dde3', 0.03, -0.55, 0, 0.01), box(0.04, 0.5, 0.03, '#d9dde3', -0.05, -0.55, 0.02, 0.01)); }
  if (n === 'phone') g.add(box(0.26, 0.46, 0.04, '#111318', 0, -0.1, 0.1, 0.03), put(mesh(new THREE.PlaneGeometry(0.22, 0.4), mat('#7fd0ff', { glow: 1 }), 0, 0, 0, false), 0, 0.13, 0.075, Math.PI));
  if (n === 'bottle') { const b = bottle('#3aa655'); b.position.y = -0.1; g.add(b); }
  if (n === 'coin') { const c = coin(); c.scale.setScalar(1.5); c.position.set(0, -0.2, 0.05); g.add(c); }
  if (n === 'milk') { const m = milk(); m.rotation.x = 1.7; m.position.set(0, -0.32, -0.3); g.add(m); }   // upright with do "give"
  if (n === 'pen') g.add(cyl(0.035, 0.035, 0.5, '#e0322b', 0, -0.42, 0.04, 8), cyl(0.036, 0.005, 0.09, '#f4e2c0', 0, -0.51, 0.04, 8));
  if (n.startsWith('note:')) { const f = pic(300, 390, (q, W, H) => { q.fillStyle = '#fdfdf8'; q.fillRect(0, 0, W, H); q.fillStyle = '#b9c6d8'; for (let y = 60; y < H - 20; y += 30) q.fillRect(24, y, W - 48, 4); q.fillStyle = '#17171c'; q.font = '900 46px Town'; q.fillText('MATHE', 26, 46); q.fillStyle = q.strokeStyle = '#e0322b'; q.lineWidth = 14; q.beginPath(); q.arc(W / 2, 228, 118, 0, 7); q.stroke(); q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '900 180px Town'; q.fillText(n.slice(5), W / 2, 240); }), w = mat('#fdfdf8'), m = mesh(rbox(0.78, 1.0, 0.03, 0.01), M6(w, w, w, w, f, w), 0, 0, 0), h = group(m); h.name = 'note'; g.add(h); }   // a marked test, held upright and facing the same way as the person
  if (n === 'kelle') { const h = group(put(kelle(), 0, 0.02, 0)); h.name = 'note'; g.add(h); }   // the one NEIN everybody has: upright, faces the same way as the person
  if (n.startsWith('piece:')) { const q = garment(...n.slice(6).split('|')); q.scale.setScalar(0.92); q.position.y = -1.2; const h = group(q, box(0.05, 0.3, 0.05, '#8a9098', 0, -0.02, 0, 0.01)); h.name = 'note'; g.add(h); }   // a shop piece on a hanger: "hold": "piece:New Era v1 Boxy Zipper|Navy Blue"
  if (n === 'paper') g.add(put(box(0.5, 0.66, 0.02, '#fbfbf5', 0, 0, 0, 0.01), 0, -0.3, 0.1));
  return g;
}
// the one NEIN everybody has for the day: a red sign on a stick, the stick starts at y 0. "broken": in two halves
export function kelle(broken) {
  const r = 0.5, half = (s) => { const t = pic(256, 256, (g, W, H) => { g.fillStyle = '#e5322d'; g.fillRect(0, 0, W, H); g.lineWidth = 14; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(W / 2, H / 2, 106, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.font = '900 78px Town'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(W / 2, H / 2); g.rotate(-Math.PI / 2); g.fillText('NEIN', 0, 5); }), red = mat('#b81f1b'), c = mesh(new THREE.CylinderGeometry(r, r, 0.09, 36, 1, false, s < 0 ? Math.PI : 0, Math.PI), [red, t, t], 0, 0, 0); c.rotation.x = Math.PI / 2; c.rotation.y = 0; return group(c); };
  const a = half(-1), b = half(1), st = cyl(0.045, 0.045, 0.62, '#f4f4f4', 0, -0.22, 0, 10); a.position.y = b.position.y = 0.8; if (broken) { a.position.set(-0.16, 0.75, 0); a.rotation.z = 0.42; b.position.set(0.18, 0.7, 0.02); b.rotation.z = -0.5; } return group(a, b, st);
}
// an open hood, big enough for somebody very small: {"sack": true} on a person in a zipper, who sits in it has {"ride": {"on": person, "at": [0.7, 1.18, -0.3]}}
function hoodSack(c) {
  const out = mesh(new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), mat(c)), inn = mesh(new THREE.SphereGeometry(0.95, 36, 18, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), new THREE.MeshLambertMaterial({ color: shade(c, 0.62), side: THREE.BackSide })), rim = mesh(new THREE.TorusGeometry(0.985, 0.075, 12, 44), mat(shade(c, 0.9))); rim.rotation.x = Math.PI / 2; rim.scale.z = 1.5;
  const g = group(out, inn, rim); g.scale.set(0.96, 0.66, 0.6); g.position.set(0, TOR + 0.2, -0.38); g.rotation.x = -0.1; return g;
}
// a shop piece on its own, front to +z, hanging in the air (a prop: {"prop": "piece", "piece": [product, colour]})
export function garment(name, color, hood) {
  const T = piece(name, color), sd = side(T), g = group();
  if (T.kind === 'jogger') { for (const s of [-1, 1]) for (const p of [0, 1]) { const m = legTex(T, p, s < 0, true), n = legTex(T, p, s < 0, false); g.add(mesh(rbox(0.54, 0.62, 0.3, 0.08), M6(n, n, n, n, m, n), s * 0.27, 1.0 - p * 0.58, 0)); } return g; }
  g.add(mesh(rbox(1.16, 1.12, 0.36, 0.12), M6(sd, sd, T.camo ? sd : mat(T.c), mat(T.c), topFront(T), topFront(T, true)), 0, 0.6, 0));
  for (const s of [-1, 1]) { const a = group(), o = sleeve(T, 0, s < 0 || T.kind === 'club'), o1 = sleeve(T, 1, s < 0 || T.kind === 'club'); a.position.set(s * 0.58, 1.02, 0); a.rotation.z = s * 0.42; const k = T.kind === 'tee' ? 0 : 1; a.add(mesh(rbox(0.36, 0.6, 0.32, 0.1), M6(o, o, T.camo ? o : mat(T.c), o, o, o), 0, -0.22, 0)); if (k) a.add(mesh(rbox(0.36, 0.56, 0.32, 0.1), M6(o1, o1, o1, o1, o1, o1), 0, -0.68, 0)); g.add(a); }
  if (T.kind === 'long') g.add(mesh(rbox(0.6, 0.12, 0.3, 0.05), mat(T.trim || shade(T.c, 0.93)), 0, 1.17, 0));
  if (T.kind === 'zipper' && hood) { const a = Math.PI * 0.62, s = mesh(new THREE.SphereGeometry(0.56, 32, 24, 0, Math.PI * 2, 0, a), new THREE.MeshLambertMaterial({ color: T.c })), i = mesh(new THREE.SphereGeometry(0.52, 32, 24, 0, Math.PI * 2, 0, a), new THREE.MeshLambertMaterial({ color: shade(T.c, 0.55), side: THREE.BackSide })), h = mesh(new THREE.TorusGeometry(0.56 * Math.sin(a), 0.045, 10, 40), mat(shade(T.c, 0.85)), 0, -0.56 * Math.cos(a), 0), q = group(s, i, h); q.rotation.x = Math.PI / 2; q.scale.set(1, 0.8, 1.12); h.rotation.x = Math.PI / 2; s.rotation.x = i.rotation.x = Math.PI; h.position.y = -0.56 * Math.cos(a) * -1; q.position.set(0, 1.55, -0.02); g.add(q); }   // hangs on a hook with the hood open
  else if (T.kind === 'zipper') g.add(mesh(rbox(0.8, 0.34, 0.34, 0.14), mat(T.c), 0, 1.24, -0.05), mesh(rbox(0.5, 0.1, 0.36, 0.05), mat(shade(T.c, 0.66)), 0, 1.2, 0)); return g;
}
// one zipper for several people: {"prop": "zipperxl", "piece": [product, colour], "n": 2 | 3, "skins": [left, right], "arms": "walk" | "wide" | "wave" | "point", "walk": true}. The people stand in it with "in": true at x = +-0.6 (n 2) or -1, 0, 1 (n 3)
export function zipperXL(p) {
  const T = piece(...p.piece), n = p.n || 2, w = n === 2 ? 2.5 : 3.25, d = 0.8, sd = side(T), m = mat(T.c), g = group(), b = group(); b.position.y = HIP; g.add(b);
  b.add(mesh(rbox(w, TOR + 0.06, d, 0.13), M6(sd, sd, m, m, topFront(T, false, w / 1.16), topFront(T, true, w / 1.16)), 0, TOR / 2 - 0.02, 0), mesh(rbox(w * 0.86, 0.32, 0.36, 0.13), m, 0, TOR + 0.05, -0.42), mesh(rbox(w * 0.66, 0.12, 0.2, 0.05), mat(shade(T.c, 0.8)), 0, TOR + 0.16, -0.4));
  for (const s of [-1, 1]) b.add(mesh(rbox(0.26, 0.28, 0.6, 0.11), m, s * w * 0.41, TOR + 0.03, -0.08));
  const arms = [-1, 1].map((s) => { const right = s < 0, sh = group(), el = group(), hand = mat(p.skins?.[right ? 0 : 1] || '#c98d62'), am = (part) => { const o = sleeve(T, part, right), q = sleeve({ ...T, sleeve: false }, part, false); return M6(q, right ? o : q, m, q, q, q); }; sh.position.set(s * (w / 2 + 0.14), TOR - 0.16, 0); sh.add(mesh(rbox(0.38, 0.62, 0.38, 0.11), am(0), 0, -0.2, 0)); el.position.y = -0.46; el.add(mesh(rbox(0.38, 0.54, 0.38, 0.1), am(1), 0, -0.2, 0), mesh(rbox(0.25, 0.25, 0.27, 0.09), hand, 0, -0.52, 0.01)); sh.add(el); b.add(sh); return { s, sh, el }; });
  const sin = Math.sin, A = { walk: (t, s) => [s * sin(t * 7.4) * 0.5, 0.16, 0.4], wide: (t) => [0.1, 1.38 + sin(t * 9) * 0.05, 0.05], wave: (t, s) => s < 0 ? [0.1, 2.6, 0.3 + sin(t * 13) * 0.35] : [0.06, 0.16, 0.2], point: (t, s) => s < 0 ? [1.5 + sin(t * 9) * 0.05, 0.1, 0.05] : [0.06, 0.16, 0.2], rest: () => [0.06, 0.16, 0.2] }[p.arms || 'walk'];
  g.userData.tick = (t) => { b.position.y = HIP + (p.walk ? Math.abs(Math.cos(t * 7.4)) * 0.07 - 0.03 : sin(t * 2.4) * 0.012); b.rotation.z = p.walk ? sin(t * 7.4) * 0.02 : 0; for (const { s, sh, el } of arms) { const [r, o, e] = A(t, s); sh.rotation.set(-r, 0, s * o, 'ZXY'); el.rotation.x = -e; } }; g.userData.tick(0); return g;
}
// a dummy in a shop window: {"prop": "dummy", "top": {"kind": "suit", …}, "bottom": {…}}
export function dummy(p) { const d = new Person({ skin: '#e6dfd0', hair: { style: 'bald' }, shoes: '#17171c' }, { top: { c: '#ffffff', ...p.top }, bottom: { kind: 'plain', c: '#ffffff', ...p.bottom } }); d.pose({ id: 'dummy', do: 'stand' }, 0, 0, 0, 0); d.skull.visible = false; return d.g; }
export const milk = () => { const f = pic(200, 280, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#3b8fe0'; g.fillRect(0, H - 90, W, 90); g.fillRect(0, 0, W, 26); g.font = '900 58px Town'; g.textAlign = 'center'; g.fillText('MILCH', W / 2, 128); }), w = mat('#ffffff'), r = mesh(rbox(0.42, 0.16, 0.06, 0.02), mat('#3b8fe0'), 0, 0.8, 0); return group(mesh(rbox(0.42, 0.62, 0.42, 0.03), M6(f, f, w, w, f, f), 0, 0.31, 0), mesh(rbox(0.36, 0.14, 0.28, 0.05), w, 0, 0.67, 0), r); };
export const bottle = (c) => group(cyl(0.09, 0.1, 0.34, c, 0, 0, 0, 10), cyl(0.035, 0.07, 0.14, c, 0, 0.34, 0, 10), cyl(0.045, 0.045, 0.04, '#f4f4f4', 0, 0.47, 0, 10));
export function coin() { const c = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.035, 22), mat('#f2b632', { shine: 1 })); c.rotation.x = Math.PI / 2; return group(c, mesh(new THREE.TorusGeometry(0.115, 0.02, 6, 22), mat('#ffdc73', { shine: 1 }))); }

// ------------------------------------------------------------------ one person in one outfit
export class Person {
  constructor(L, fit) {
    this.L = L; const g = (this.g = new THREE.Group()), skin = mat(L.skin), T = fit.top, B = fit.bottom, wide = B.kind === 'jogger' ? 1.12 : 1, big = /zipper|quarter|club|puffer|feathers|armor|robe/.test(T.kind);
    this.hips = group(); this.hips.position.y = HIP; g.add(this.hips);
    // legs
    this.legs = [-1, 1].map((s) => {
      const right = s < 0, w = 0.47 * wide, thigh = group(), shin = group(); thigh.position.set(s * 0.26, 0, 0);
      const lm = (part) => { const p = legTex(B, part, right, false); return M6(p, p, p, p, legTex(B, part, right, true), p); };
      if (B.kind === 'skirt') thigh.add(mesh(rbox(0.36, 0.6, 0.36, 0.08), skin, 0, -0.28, 0)); else thigh.add(mesh(rbox(w, 0.62, 0.5 * wide, 0.08), lm(0), 0, -0.27, 0));
      shin.position.y = -0.52; shin.add(mesh(rbox(B.kind === 'skirt' ? 0.34 : w * (wide > 1 ? 1.03 : 0.96), 0.52, B.kind === 'skirt' ? 0.34 : 0.5 * wide, 0.08), B.kind === 'skirt' ? skin : lm(1), 0, -0.22, 0));
      const shoe = L.shoes || '#f4f4f4'; shin.add(mesh(rbox(0.42, 0.2, 0.66, 0.08), mat(shoe), 0, -0.47, 0.09), mesh(rbox(0.44, 0.07, 0.69, 0.03), mat('#dfe2e6'), 0, -0.565, 0.09)); thigh.add(shin); this.hips.add(thigh); return { thigh, shin };
    });
    if (B.kind === 'skirt') this.hips.add(mesh(new THREE.CylinderGeometry(0.5, 0.72, 0.6, 14), mat(B.c), 0, -0.2, 0));
    this.pock = group(...[-1, 1].map((s) => { const p = box(0.2, 0.34, 0.12, '#f7f7f4', s * 0.62, -0.42, 0.02, 0.05); p.rotation.z = s * 0.35; return p; })); this.hips.add(this.pock);
    // torso
    this.tor = group(); this.hips.add(this.tor); const tw = big ? 1.16 : 1.04, td = big ? 0.66 : 0.58, sd = side(T);
    this.tor.add(mesh(rbox(tw, TOR + (T.kind === 'tee' ? 0.08 : 0.02), td, 0.12), M6(sd, sd, T.camo ? sd : mat(T.c), mat(T.c), topFront(T), topFront(T, true)), 0, TOR / 2 - 0.02, 0));
    if (T.kind === 'zipper') { const hm = mat(T.c), hd = mat(shade(T.c, 0.8)); this.hoodDown = group(mesh(rbox(0.86, 0.3, 0.34, 0.13), hm, 0, TOR + 0.03, -0.36), mesh(rbox(0.22, 0.26, 0.5, 0.1), hm, -0.4, TOR + 0.02, -0.06), mesh(rbox(0.22, 0.26, 0.5, 0.1), hm, 0.4, TOR + 0.02, -0.06), mesh(rbox(0.6, 0.12, 0.2, 0.05), hd, 0, TOR + 0.13, -0.33)); this.tor.add(this.hoodDown); this.hoodCol = T.c; this.sack = hoodSack(T.c); this.tor.add(this.sack); }
    if (T.kind === 'club') this.tor.add(mesh(rbox(0.7, 0.24, 0.6, 0.08), mat(T.c2), 0, TOR + 0.02, 0));
    if (T.kind === 'long') this.tor.add(mesh(rbox(0.6, 0.12, 0.52, 0.05), mat(T.trim || shade(T.c, 0.93)), 0, TOR + 0.01, 0));
    if (T.kind === 'quarter') this.tor.add(mesh(rbox(0.68, 0.34, 0.58, 0.1), mat(shade(T.c, 0.94)), 0, TOR + 0.04, 0));
    if (T.kind === 'feathers') { const f = mat(T.c); this.tor.add(mesh(rbox(0.9, 0.34, 0.7, 0.14), f, 0, TOR + 0.02, 0)); for (const [x, y, z, r] of [[0, 0.3, -0.55, 0.5], [-0.2, 0.4, -0.62, 0.75], [0.2, 0.4, -0.62, 0.75]]) { const q = mesh(rbox(0.24, 0.7, 0.16, 0.07), f, x, y, z); q.rotation.x = -r; this.tor.add(q); } }
    if (T.kind === 'armor') { const f = mat(shade(T.c, 0.92)); for (const s of [-1, 1]) this.tor.add(mesh(new THREE.SphereGeometry(0.34, 16, 10, 0, 7, 0, 1.7), f, s * 0.74, TOR - 0.22, 0)); }
    if (T.kind === 'puffer') this.tor.add(mesh(rbox(0.86, 0.3, 0.66, 0.12), mat(T.c), 0, TOR + 0.04, 0));
    // arms
    this.arms = [-1, 1].map((s) => {
      const right = s < 0, aw = big ? 0.38 : 0.33, sh = group(), el = group(); sh.position.set(s * (tw / 2 + aw / 2 - 0.05), TOR - 0.16, 0);
      const am = (part) => { const o = sleeve(T, part, right || T.kind === 'club'), n = sleeve(T.sleeve ? { ...T, sleeve: false } : T, part, false), l = T.kind === 'club' ? o : n; return M6(right ? n : l, right ? o : n, T.camo ? n : mat(T.kind === 'club' ? T.c2 : T.c), n, n, n); };
      const short = T.kind === 'tee' || T.short;
      sh.add(mesh(rbox(aw + (short ? 0.05 : 0), 0.62, aw + (short ? 0.05 : 0), 0.11), am(0), 0, -0.2, 0)); if (short) sh.children[0].scale.y = 0.72, sh.children[0].position.y = -0.12, sh.add(mesh(rbox(0.25, 0.4, 0.25, 0.08), skin, 0, -0.36, 0));
      el.position.y = -0.46; el.add(mesh(rbox(short ? 0.25 : aw, 0.54, short ? 0.25 : aw, 0.1), short ? skin : am(1), 0, -0.2, 0), mesh(rbox(0.25, 0.25, 0.27, 0.09), skin, 0, -0.52, 0.01)); const hand = group(); hand.position.set(0, -0.56, 0.02); el.add(hand); sh.add(el); this.tor.add(sh); return { sh, el, hand };
    });
    // head
    this.neck = group(); this.neck.position.y = TOR; this.tor.add(this.neck); this.neckMesh = mesh(rbox(0.36, 1, 0.34, 0.08), skin, 0, 0, 0); this.neck.add(this.neckMesh);
    this.head = group(); this.neck.add(this.head); this.skull = group(); this.skull.position.y = 0.5; this.head.add(this.skull);
    this.faceMat = new THREE.MeshLambertMaterial({ color: 0xffffff }); this.skull.add(mesh(rbox(0.94, 0.9, 0.86, 0.17), M6(skin, skin, skin, skin, this.faceMat, skin), 0, 0, 0));
    for (const s of [-1, 1]) this.skull.add(mesh(rbox(0.1, 0.2, 0.18, 0.05), skin, s * 0.49, -0.04, 0));
    if (L.earrings) for (const s of [-1, 1]) this.skull.add(mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 14), mat('#f0b429', { shine: 1 }), s * 0.53, -0.2, 0));
    this.body = this.tor.children.filter((o) => o !== this.neck && o !== this.hoodDown && o !== this.sack); this.tags = {}; this.stick = {}; this.rings = {}; this.front = td / 2; this.hairs = {}; this.hats = {}; this.holds = {}; this.holds2 = {}; this.faces = {};
    if (this.hoodCol) { const m = mat(this.hoodCol), q = mat(shade(this.hoodCol, 0.7)); const R = 0.74, sh = mesh(new THREE.SphereGeometry(R, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.585), new THREE.MeshLambertMaterial({ color: m.color, side: THREE.DoubleSide }), 0, 0.06, -0.02), hem = mesh(new THREE.TorusGeometry(R * Math.sin(Math.PI * 0.585), 0.05, 10, 40), q, 0, 0.06, -0.02 - R * Math.cos(Math.PI * 0.585)); sh.rotation.x = -Math.PI / 2; this.hoodUp = group(sh, hem); this.hoodUp.scale.set(1, 1.06, 1); this.skull.add(this.hoodUp); }
  }
  swap(store, key, make, parent) { for (const k in store) store[k].visible = k === key; if (key && !store[key]) { store[key] = make(key); parent.add(store[key]); } }
  // s: merged state of this person in this cut, t: seconds since the cut began, T: absolute time, k: 0..1 in the cut
  pose(s, t, T, k, mouth) {
    const L = this.L, act = s.do || 'idle', seed = (hash(s.id) % 100) / 16, [aR, aL] = this.arms, [lR, lL] = this.legs, sin = Math.sin, W = T * 6.283;
    const st = s.hair || L.hair?.style || 'short'; this.swap(this.hairs, s.hood || (['tophat', 'cap', 'beanie', 'police', 'santa'].includes(s.hat) && /curls|strip/.test(st) || /helmet|chicken|towel/.test(s.hat)) ? 'buzz' : st, (x) => hair({ ...L.hair, style: x }), this.skull);
    this.swap(this.hats, s.hat ?? L.hat ?? '', (x) => wear(x), this.skull); this.swap(this.holds, s.hold || '', (x) => held(x), s.left ? aL.hand : aR.hand); this.swap(this.holds2, s.hold2 || '', (x) => held(x), aL.hand);   // hold2: something in the left hand as well
    this.swap(this.tags, s.hang || '', (x) => put(hangtag(x), -0.3, TOR * 0.8, this.front + 0.05), this.tor); this.swap(this.stick, s.sticker || '', (x) => sticker(x), this.skull); if (s.hang) this.tags[s.hang].rotation.z = Math.sin(T * 5) * 0.16;
    this.swap(this.rings, `${s.ring || ''}`, (n) => put(group(...Array.from({ length: +n || 1 }, (_, i) => put(ring(), 0, i * 0.5, 0, i * 0.9))), 0, 0.02, 0), this.hips);
    if (this.hoodUp) { this.hoodUp.visible = !!s.hood; this.hoodDown.visible = !s.hood && !s.sack; this.sack.visible = !!s.sack && !s.in; }
    for (const o of this.body) o.visible = !s.in; if (s.in && this.hoodDown) this.hoodDown.visible = false;   // "in": true = only head and legs, the body is inside the prop "zipperxl"
    this.pock.visible = act === 'pockets';
    // rest pose; r = arm forward, o = arm out, e = elbow bend, hz = head tilt
    const P = { y: 0, tx: 0, ty: 0, tz: 0, hx: 0, hy: 0, hz: 0, rR: 0.06, rL: 0.06, oR: 0.12, oL: 0.12, eR: 0.18, eL: 0.18, iR: 0, iL: 0, lR: 0, lL: 0, kR: 0, kL: 0, gx: 0, gz: 0, sp: 0 };
    const b = sin(T * 2.4 + seed); P.y = b * 0.012; P.tx = 0.01 * b; P.hz = 0.03 * sin(T * 1.3 + seed);
    const A = {
      idle() {}, stand() { P.y = 0; P.hz = 0; },
      walk() { const p = T * 7.4 + seed; P.lR = sin(p) * 0.62; P.lL = -sin(p) * 0.62; P.kR = Math.max(0, -Math.cos(p)) * 0.75; P.kL = Math.max(0, Math.cos(p)) * 0.75; P.rR = -sin(p) * 0.55; P.rL = sin(p) * 0.55; P.eR = P.eL = 0.4; P.y = Math.abs(Math.cos(p)) * 0.07 - 0.03; P.ty = sin(p) * 0.09; },
      run() { const p = T * 15 + seed; P.lR = sin(p) * 1.15; P.lL = -sin(p) * 1.15; P.kR = Math.max(0, -Math.cos(p)) * 1.5 + 0.25; P.kL = Math.max(0, Math.cos(p)) * 1.5 + 0.25; P.rR = -sin(p) * 1.25; P.rL = sin(p) * 1.25; P.eR = P.eL = 1.5; P.y = Math.abs(Math.cos(p)) * 0.2 - 0.04; P.tx = 0.3; P.hx = -0.2; P.ty = sin(p) * 0.16; },
      sneak() { const p = T * 5 + seed; P.lR = 0.35 + sin(p) * 0.6; P.lL = 0.35 - sin(p) * 0.6; P.kR = 0.6 + Math.max(0, -Math.cos(p)) * 0.8; P.kL = 0.6 + Math.max(0, Math.cos(p)) * 0.8; P.y = -0.16 + Math.abs(Math.cos(p)) * 0.05; P.tx = 0.34; P.hx = -0.24; P.rR = 0.9; P.rL = 0.9; P.eR = P.eL = 1.35; },
      talk() { P.rR = 0.42 + sin(T * 5.3 + seed) * 0.22; P.eR = 1.35 + sin(T * 6.7) * 0.3; P.rL = 0.36 + sin(T * 4.4 + 2) * 0.22; P.eL = 1.3 + sin(T * 5.9 + 1) * 0.3; P.oR = P.oL = 0.22; P.hz = sin(T * 3.1) * 0.06; P.hx = sin(T * 6) * 0.03; P.y += Math.abs(sin(T * 5)) * 0.02; },
      point() { P.rR = 1.5 + sin(T * 9) * 0.05; P.eR = 0.05; P.rL = 0.1; P.eL = 1.5; P.oL = 0.5; P.tx = 0.08; P.y += sin(T * 9) * 0.01; },
      board() { P.rR = 2.0 + sin(T * 10) * 0.22; P.eR = 0.15; P.oR = 0.55; P.rL = -0.2; P.oL = 0.55; P.eL = 1.7; P.y += Math.abs(sin(T * 10)) * 0.03; },
      shock() { const q = Math.min(1, t * 7); P.rR = P.rL = 2.35 * q; P.eR = P.eL = 1.75 * q; P.oR = P.oL = 0.3; P.hx = -0.12; P.y = Math.max(0, sin(Math.min(1, t * 4) * 3.14)) * 0.2; P.hz = sin(T * 40) * 0.02; },
      cheer() { const j = Math.abs(sin(T * 6)); P.y = j * 0.35; P.rR = P.rL = 2.9; P.oR = P.oL = 0.35 + sin(T * 12) * 0.1; P.eR = P.eL = 0.3; P.kR = P.kL = j * 0.4; P.lR = P.lL = j * 0.2; },
      shiver() { P.rR = P.rL = 0.85; P.eR = P.eL = 1.9; P.iR = P.iL = 0.75; P.tx = 0.12; P.hx = 0.1; P.gx = sin(T * 62) * 0.018; P.hz = sin(T * 55) * 0.03; P.kR = P.kL = 0.18; P.lR = P.lL = 0.1; P.y = -0.02; },
      give() { const q = smoothstep(t * 3); P.rR = P.rL = 1.35 * q; P.eR = P.eL = 0.35; P.iR = P.iL = 0.15; P.tx = 0.08 * q; },
      reach() { P.rR = 1.4 * smoothstep(t * 3); P.eR = 0.2; },
      shrug() { P.rR = P.rL = 0.5; P.eR = P.eL = 1.5; P.oR = P.oL = 0.75; P.iR = P.iL = -0.5; P.hz = 0.16; P.y += 0.03; },
      pockets() { P.rR = P.rL = -0.05; P.oR = P.oL = 0.42; P.eR = P.eL = 0.5; P.hx = 0.05; },
      hug() { P.rR = P.rL = 0.95; P.eR = P.eL = 1.75; P.iR = P.iL = 0.7; P.hz = 0.14 + sin(T * 2.4) * 0.05; P.ty = sin(T * 2.4) * 0.12; },
      vibe() { P.hx = 0.1 * sin(T * 14.6); P.y = 0.03 * Math.abs(sin(T * 7.3)); P.tz = 0.04 * sin(T * 7.3); P.rR = P.rL = 0.25; P.eR = P.eL = 1.2; P.iR = P.iL = 0.4; },
      dance() { const p = T * 14.66; P.y = Math.abs(sin(p / 2)) * 0.14; P.tz = sin(p / 2) * 0.16; P.ty = sin(p / 2) * 0.3; P.rR = 1.2 + sin(p) * 0.8; P.rL = 1.2 - sin(p) * 0.8; P.eR = P.eL = 1.5; P.lR = Math.max(0, sin(p / 2)) * 0.7; P.lL = Math.max(0, -sin(p / 2)) * 0.7; P.kR = P.lR * 1.4; P.kL = P.lL * 1.4; },
      sit() { P.lR = P.lL = 1.5; P.kR = P.kL = 1.45; P.y = -0.42; P.rR = P.rL = 0.5; P.eR = P.eL = 0.9; P.iR = P.iL = 0.3; },
      desk() { A.sit(); P.rR = 0.95; P.rL = 0.95; P.eR = 0.75 + sin(T * 13) * 0.05; P.eL = 0.75; P.iR = 0.25 + sin(T * 13) * 0.08; P.iL = 0.3; P.tx = 0.12; P.hx = -0.02; },   // sits at a school desk (prop "schooldesk" at the same place) and writes
      dangle() { P.lR = P.lL = 1.5; P.kR = 1.4 + sin(T * 5) * 0.3; P.kL = 1.4 - sin(T * 5) * 0.3; P.y = -0.42; P.rR = P.rL = 0.35; P.eR = P.eL = 0.5; P.oR = P.oL = 0.2; },
      yay() { A.dangle(); P.rR = P.rL = 2.75; P.eR = P.eL = 0.3; P.oR = P.oL = 0.45 + sin(T * 12) * 0.12; P.tz = sin(T * 6) * 0.05; },
      nope() { A.crossed(); P.hy = sin(T * 10) * 0.42; },
      push() { A.walk(); P.rR = P.rL = 1.35; P.eR = P.eL = 0.3; P.iR = P.iL = 0.1; P.tx = 0.22; P.hx = -0.18; },
      peek() { P.rR = P.rL = 0.95; P.eR = P.eL = 1.0; P.iR = P.iL = 0.15; P.tx = 0.12; P.hx = 0.42; },
      dig() { P.tx = 0.5; P.hx = -0.25; P.rR = 1.0 + sin(T * 17) * 0.75; P.rL = 1.0 - sin(T * 17) * 0.75; P.eR = P.eL = 0.7; P.oR = P.oL = 0.35; P.ty = sin(T * 17) * 0.12; },
      lie() { P.oR = 0.9; P.oL = 0.5; P.eR = 0.5; P.eL = 0.2; P.lR = 0.02; P.lL = 0.12; P.kL = 0.2; P.hz = 0.08; P.y = sin(T * 2) * 0.01; },   // with "pitch": -1.5708 flat on the back, head towards -z
      zeig() { P.rR = 1.0; P.eR = 1.35; P.oR = 0.5; P.iR = -0.35; P.rL = -0.1; P.oL = 0.42; P.eL = 1.05; P.iL = 0.55; P.y += Math.abs(sin(T * 6)) * 0.03; P.hz = sin(T * 3) * 0.05; },   // holds something up beside the face: "hold": "note:6"
      trag() { A.walk(); P.rR = P.rL = 1.25; P.eR = P.eL = 1.75; P.iR = P.iL = 0.1; P.lR *= 0.6; P.lL *= 0.6; P.kR += 0.25; P.kL += 0.25; P.tz = sin(T * 7.4) * 0.05; P.tx = 0.06; },   // carries somebody on the shoulders, holds the legs ...
      reit() { P.lR = P.lL = 1.5; P.kR = P.kL = 1.5; P.sp = 0.3; P.rR = P.rL = 0.5; P.eR = P.eL = 1.2; P.tz = sin(T * 7.4 - 0.5) * 0.06; },   // ... and the one who sits up there (model: episodes/035)
      haelt() { P.oR = 1.42 + sin(T * 6) * 0.03; P.rR = 0.1; P.eR = 0.06; P.oL = 0.42; P.eL = 1.05; P.iL = 0.55; P.hz = -0.08; },   // holds something far out at the side: "hold": "piece:…|…"
      scheuch() { P.oR = 2.45 + sin(T * 19) * 0.16; P.rR = 0.3; P.eR = 0.95 + sin(T * 19) * 0.3; P.iR = -0.5; P.hz = -0.16; P.hy = 0.12 + sin(T * 7) * 0.08; },   // waves something away from the ear
      climb() { const p = T * 11 + seed; P.oR = P.oL = 0.42; P.rR = 2.75 + sin(p) * 0.38; P.rL = 2.75 - sin(p) * 0.38; P.eR = 0.5 - sin(p) * 0.35; P.eL = 0.5 + sin(p) * 0.35; P.lR = 1.0 + sin(p) * 0.55; P.lL = 1.0 - sin(p) * 0.55; P.kR = 1.5 + sin(p) * 0.4; P.kL = 1.5 - sin(p) * 0.4; P.tz = sin(p) * 0.07; P.hx = -0.25; },   // hand over hand up something, with rot 180 towards it
      snip() { P.rR = 1.75 + sin(T * 13) * 0.12; P.eR = 0.75 + sin(T * 17) * 0.12; P.rL = 1.3; P.eL = 0.7; P.tx = 0.1; P.ty = sin(T * 4) * 0.1; },
      megaphone() { P.rR = 1.25; P.eR = 1.55; P.iR = 0.35; P.rL = 1.6 + sin(T * 8) * 0.5; P.oL = 0.7; P.eL = 0.4; P.hx = -0.1; P.tz = sin(T * 6) * 0.05; },
      phone() { P.rR = 0.75; P.eR = 1.55; P.iR = 0.3; P.hx = 0.3; },
      breit() { P.oR = P.oL = 1.38 + sin(T * 9) * 0.05; P.eR = P.eL = 0.05; P.rR = P.rL = 0.1; P.hz = sin(T * 4.5) * 0.05; },   // shows how wide the piece is
      notiz() { P.rL = 0.75; P.eL = 1.45; P.iL = 0.4; P.rR = 0.95 + sin(T * 9) * 0.05; P.eR = 1.3 + sin(T * 23) * 0.07; P.iR = 0.5 + sin(T * 13) * 0.1; P.tx = 0.04; },   // writes something down: "hold": "pen", "hold2": "paper"
      wave() { P.oR = 2.6; P.rR = 0.1; P.eR = 0.3; P.iR = sin(T * 13) * 0.4; },
      facepalm() { P.rR = 1.55; P.eR = 2.15; P.iR = 0.42; P.hx = 0.28; },
      fall() { P.gx = 0; P.tx = -0.2; P.rR = P.rL = 2.4 + sin(T * 18) * 0.5; P.oR = P.oL = 0.7; P.lR = 0.6 + sin(T * 16) * 0.4; P.lL = 0.6 - sin(T * 16) * 0.4; P.kR = P.kL = 0.8; },
      carry() { P.rR = P.rL = 1.25; P.eR = P.eL = 0.5; P.iR = P.iL = 0.1; P.tx = -0.1; const p = T * 9; P.lR = sin(p) * 0.4; P.lL = -sin(p) * 0.4; P.kR = P.kL = 0.3; P.tz = sin(p) * 0.05; },
      pray() { P.rR = P.rL = 1.0; P.eR = P.eL = 1.7; P.iR = P.iL = 0.62; P.hx = 0.16; },
      crossed() { P.rR = P.rL = 0.8; P.eR = P.eL = 1.8; P.iR = 0.95; P.iL = 0.85; P.hx = -0.05; },
      slam() { const q = clamp(t * 6); P.rR = lerp(2.6, 1.05, q * q); P.eR = 0.25; P.tx = 0.16 * q; },
      arme() { P.rR = P.rL = 0.8; P.oR = P.oL = 1.15 + sin(T * 5) * 0.06; P.eR = P.eL = 0.45 + sin(T * 7) * 0.12; P.iR = P.iL = -0.1; P.tx = 0.05; },   // arms wide open: come here
      jagd() { A.run(); P.rR = P.rL = 1.3; P.oR = P.oL = 0.55 + sin(T * 12) * 0.08; P.eR = P.eL = 0.25; },   // runs after somebody with open arms
      umarm() { P.rR = P.rL = 1.3; P.eR = P.eL = 0.42; P.iR = P.iL = 0.42; P.tx = 0.02; P.tz = sin(T * 2.2) * 0.02; },   // hugs who stands right in front, arms over the shoulders ...
      umarmt() { A.umarm(); P.rR = P.rL = 0.98; P.eR = P.eL = 0.62; P.oR = P.oL = 0.2; },   // ... and the other one round the waist (model: episodes/034)
      hero() { P.oR = P.oL = 0.42; P.eR = P.eL = 1.05; P.iR = P.iL = 0.55; P.rR = P.rL = -0.15; P.hx = -0.06; P.ty = sin(T * 1.6) * 0.05; },
    };
    if (!A[act]) throw new Error(`unknown "do": "${act}" (have: ${Object.keys(A).join(', ')})`);
    A[act]();
    if (s.lean) P.tx += s.lean; if (s.nod) P.hx += s.nod; if (s.turn) P.hy += s.turn; if (s.tilt) P.hz += s.tilt;
    this.hips.position.set(P.gx, HIP + P.y, 0); this.tor.rotation.set(P.tx, P.ty, P.tz); this.head.rotation.set(P.hx, P.hy, P.hz);
    for (const [a, r, o, e, i, s1] of [[aR, P.rR, P.oR, P.eR, P.iR, -1], [aL, P.rL, P.oL, P.eL, P.iL, 1]]) { a.sh.rotation.set(-r, 0, s1 * o, 'ZXY'); a.el.rotation.set(-e, 0, 0); a.sh.rotation.y = -s1 * i; }
    for (const [l, r, kn] of [[lR, P.lR, P.kR], [lL, P.lL, P.kL]]) { l.thigh.rotation.x = -r; l.thigh.rotation.z = (l === lR ? -1 : 1) * P.sp; l.shin.rotation.x = kn; l.thigh.visible = !s.ride; }
    // sizes that change: {"grow": {"head": [1, 2.4]}} etc.
    const G = (n) => { const v = s.grow?.[n]; return v == null ? 1 : Array.isArray(v) ? lerp(v[0], v[1], smoothstep(k * 1.4)) : v; };
    this.head.scale.setScalar(G('head')); const nk = 0.1 + (G('neck') - 1); this.neckMesh.scale.y = nk + 0.24; this.neckMesh.position.y = nk / 2; this.head.position.y = nk - 0.06; this.g.scale.setScalar((L.size || 1) * G('all'));
    if (/^(note:|piece:|kelle)/.test(s.hold)) { const q = this.holds[s.hold], h = q.getObjectByName('note'), a = new THREE.Quaternion(), b = new THREE.Quaternion(); this.g.updateMatrixWorld(true); q.getWorldQuaternion(a).invert(); h.quaternion.copy(a.multiply(this.g.getWorldQuaternion(b))); h.position.set(0, s.hold[0] === 'n' ? 0.36 : 0, 0.16).applyQuaternion(h.quaternion); }
    const at = s.at || [0, 0], to = s.to || at, q = s.ease === 'out' ? 1 - (1 - k) ** 3 : k; const y0 = s.y || 0, y1 = s.toY ?? y0;
    this.g.position.set(lerp(at[0], to[0], q), lerp(y0, y1, s.ease === 'out' ? q : k * k), lerp(at[1], to[1], q)); this.g.rotation.set(s.pitch || 0, (s.rot || 0) * Math.PI / 180 + (s.spin || 0) * t, 0);
    // face
    const bl = s.face === 'sleep' || (T * 0.37 + seed) % 1 < 0.035 && s.face !== 'shock', look = s.look || [0, 0], key = [s.face || 'neutral', mouth, bl, look].join('|');
    this.faces[key] ||= face(L, s.face || 'neutral', mouth, bl, look); if (this.faceMat.map !== this.faces[key]) { this.faceMat.map = this.faces[key]; this.faceMat.needsUpdate = true; }
  }
  point(name) { const o = { head: this.skull, mouth: this.skull, chest: this.tor, hand: this.arms[0].hand, body: this.hips }[name] || this.skull, v = new THREE.Vector3(0, name === 'mouth' ? -0.2 : name === 'chest' ? 0.72 : 0, name === 'mouth' ? 0.45 : 0); this.g.updateMatrixWorld(true); return o.localToWorld(v); }
}
const smoothstep = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
