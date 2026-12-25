// Shared helpers: geometry, materials, textures. 1 unit = about 55 cm (a person is 3.3 units tall).
import * as THREE from '../lib/three.module.js';
export { THREE };
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const out = (k) => 1 - Math.pow(1 - clamp(k), 3);
export const back = (k) => { k = clamp(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };   // overshoots a little
export const rng = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
export const hash = (str) => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// box with round edges; six material groups (+x -x +y -y +z -z), each side with a clean 0..1 picture
const geos = {};
export function rbox(w, h, d, r = 0.07) {
  r = Math.min(r, w / 2, h / 2, d / 2); const key = [w, h, d, r].map((v) => v.toFixed(3)).join();
  if (geos[key]) return geos[key];
  const n = 5, g = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), p = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, v = new THREE.Vector3(), b = [w / 2 - r, h / 2 - r, d / 2 - r];
  const per = p.count / 6;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const s = [Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)]; v.normalize();
    const x = b[0] * s[0] + v.x * r, y = b[1] * s[1] + v.y * r, z = b[2] * s[2] + v.z * r;
    p.setXYZ(i, x, y, z); N.setXYZ(i, v.x, v.y, v.z);
    const f = Math.floor(i / per), q = [[-z / d, y / h], [z / d, y / h], [x / w, -z / d], [x / w, z / d], [x / w, y / h], [-x / w, y / h]][f];
    U.setXY(i, q[0] + 0.5, q[1] + 0.5);
  }
  g.clearGroups(); for (let k = 0; k < 6; k++) g.addGroup(k * per, per, k);
  return (geos[key] = g);
}
const mats = {};
export const col = (c) => new THREE.Color(c);
export function mat(c, o = {}) {
  const key = c + JSON.stringify(o); if (mats[key]) return mats[key];
  return (mats[key] = o.glow ? new THREE.MeshBasicMaterial({ color: col(c) }) : o.shine ? new THREE.MeshPhongMaterial({ color: col(c), shininess: 90, specular: 0xfff0c0, emissive: col(c), emissiveIntensity: 0.18 }) : new THREE.MeshLambertMaterial({ color: col(c) }));
}
export function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return t;
}
export const pic = (w, h, draw, o = {}) => new THREE.MeshLambertMaterial({ map: tex(w, h, draw), ...o });
export function mesh(g, m, x = 0, y = 0, z = 0, cast = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; }
// box standing on y
export const box = (w, h, d, c, x = 0, y = 0, z = 0, r = 0.06) => mesh(rbox(w, h, d, r), typeof c === 'string' ? mat(c) : c, x, y + h / 2, z);
export const cyl = (r0, r1, h, c, x = 0, y = 0, z = 0, n = 20) => mesh(new THREE.CylinderGeometry(r0, r1, h, n), typeof c === 'string' ? mat(c) : c, x, y + h / 2, z);
export const ball = (r, c, x = 0, y = 0, z = 0) => mesh(new THREE.SphereGeometry(r, 16, 12), typeof c === 'string' ? mat(c) : c, x, y, z);
export const group = (...a) => { const g = new THREE.Group(); a.forEach((o) => o && g.add(o)); return g; };
export const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
export const shade = (hex, k) => { const c = col(hex); c.convertLinearToSRGB(); return `rgb(${[c.r, c.g, c.b].map((v) => Math.round(clamp(v * k) * 255)).join()})`; };
export const bright = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
// text on a flat board; w/h in units
export function board(text, w, h, bg, fg, o = {}) {
  const k = 160, m = pic(Math.round(w * k), Math.round(h * k), (g, W, H) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    const L = String(text).split('\n'); let s = H / L.length * (o.fill || 0.72); g.font = `900 ${s}px Town`; const mw = Math.max(...L.map((l) => g.measureText(l).width)); if (mw > W * 0.9) s *= W * 0.9 / mw;
    g.font = `900 ${s}px Town`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; L.forEach((l, i) => g.fillText(l, W / 2, H / L.length * (i + 0.54)));
  }, { transparent: !bg });
  return mesh(new THREE.PlaneGeometry(w, h), m, 0, 0, 0, false);
}
