// Shared PS1 helpers: renderer, materials with vertex snapping + 15-bit dither, pixel textures, primitives.
import * as THREE from '../lib/three.module.js';
export { THREE };

export const RW = 1080, RH = 1920;   // native 1080p; the PS1 feel comes from the 540×960 snap/dither grid below
let seed = 405;
export const setSeed = (s) => { seed = s | 0; };
export const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, k) => a + (b - a) * k;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const hex = (s) => typeof s === 'number' ? s : parseInt(String(s).replace('#', ''), 16);

export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });   // 4x MSAA: clean polygon edges, no stair-step crawl; textures stay pixel-sharp
renderer.setPixelRatio(1); renderer.setSize(RW, RH, false);

const SNX = '270.0', SNY = '480.0', DB = (540 / RW).toFixed(4);   // vertex grid and 2 px dither blocks, independent of RW
export function ps1(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      if (gl_Position.w > 0.0) { vec2 sn = vec2(${SNX}, ${SNY});
        gl_Position.xy = floor(gl_Position.xy / gl_Position.w * sn + 0.5) / sn * gl_Position.w; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { const float BY[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
        ivec2 q = ivec2(mod(floor(gl_FragCoord.xy * ${DB}), 4.0));
        float th = (BY[q.x + q.y * 4] + 0.5) / 16.0 - 0.5;
        gl_FragColor.rgb = clamp(floor(gl_FragColor.rgb * 31.0 + th + 0.5) / 31.0, 0.0, 1.0); }`);
  };
  m.customProgramCacheKey = () => 'ps1';
  return m;
}
export const lam = (o) => ps1(new THREE.MeshLambertMaterial(Object.assign({ flatShading: true }, o)));
export const basic = (o) => ps1(new THREE.MeshBasicMaterial(o));

export function tex(w, h, draw, repeat = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; draw(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const loader = new THREE.TextureLoader();
export async function loadTex(url, repeat = false) {
  const t = await loader.loadAsync(url);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export const rgbOf = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const col = (h, k = 1) => { h = hex(h); const [r, g, b] = rgbOf(h); return `rgb(${clamp(r * k, 0, 255) | 0},${clamp(g * k, 0, 255) | 0},${clamp(b * k, 0, 255) | 0})`; };
export const px = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
export const noise = (g, x0, y0, w, h, base, j) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px(g, x, y, col(base, 1 + (rnd() * 2 - 1) * j)); };
export function uvs(geo, sx, sy) { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * sx, a.getY(i) * sy); return geo; }
// text rendered with a real font into a tiny canvas, then thresholded to hard pixels
export function textMask(str, font, w, h, thr = 110, rot = 0) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.translate(w / 2, h / 2); g.rotate(rot); g.fillText(str, 0, 0);
  const d = g.getImageData(0, 0, w, h).data, out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > thr) out.push([x, y]);
  return out;
}
export const stamp = (g, mask, ox, oy, c) => { for (const [x, y] of mask) px(g, ox + x, oy + y, c); };
// pixel sign text: centred in the box (x, y, w, h)
export const sign = (g, str, x, y, w, h, c, font = `700 ${Math.max(6, h - 1)}px Pixel`, thr = 120) => stamp(g, textMask(str, font, w, h, thr), x, y, c);

export const box = (parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
};
export const plane = (parent, w, h, mat, x, y, z, rx = 0, ry = 0, sx = 1, sy = 1) => {
  const m = new THREE.Mesh(uvs(new THREE.PlaneGeometry(w, h), sx, sy), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0); parent.add(m); return m;
};
export const cyl = (parent, rt, rb, h, seg, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); parent.add(m); return m; };
export function headGeo(w, h, d) { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * 0.84); p.setZ(i, p.getZ(i) * 0.9); } return g; }

// A unit-height box stretched from a to b. Its +y points a -> b and its +z face turns toward `fwd`
// (so textures stay upright when b is the proximal end, and prints stay on the front).
const _y = V(), _z = V(), _x = V(), _m = new THREE.Matrix4(), FWD = V(0, 0, 1), ALT = V(0, 1, 0);
export function bone(mesh, a, b, fwd = FWD) {
  _y.subVectors(b, a); const len = _y.length() || 1e-4; _y.divideScalar(len);
  _z.copy(fwd).addScaledVector(_y, -fwd.dot(_y));
  if (_z.lengthSq() < 1e-4) _z.copy(ALT).addScaledVector(_y, -ALT.dot(_y));
  _z.normalize(); _x.crossVectors(_y, _z);
  _m.makeBasis(_x, _y, _z); mesh.quaternion.setFromRotationMatrix(_m);
  mesh.position.copy(a).addScaledVector(_y, len * 0.5);
  mesh.scale.y = len;
}
export const limb = (parent, w, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), mat); parent.add(m); return m; };

// deterministic per-name random stream
export function hashSeed(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
// crescent croissant: a fat middle and two bent tips (trunk trays, held prop)
export function croissant(a = lam({ color: 0xd99a45 }), b = lam({ color: 0xb8722c }), s = 1) {
  const g = new THREE.Group(), cap = (r, l, m, x, z, ry) => { const c = new THREE.Mesh(new THREE.CapsuleGeometry(r * s, l * s, 2, 6), m); c.rotation.set(0, ry, Math.PI / 2, 'YXZ'); c.position.set(x * s, r * s * 0.8, z * s); g.add(c); };
  cap(0.034, 0.05, a, 0, 0, 0); cap(0.022, 0.035, b, -0.055, 0.022, -0.65); cap(0.022, 0.035, b, 0.055, 0.022, 0.65);
  return g;
}
