"""timeline.json -> picture. Every frame of the storyboard becomes a moving shot: depth parallax, camera moves, breathing and
swaying people, talking mouths, blinking, rain, light, handwriting on the cake; plus captions, rule label and outfit popup.

    python3 tools/render.py episodes/001 out.mp4            # picture only, near lossless
    python3 tools/render.py episodes/001 --snap 0.0,1.2,5   # stills -> episodes/001/snaps/
"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import prep  # noqa: E402

ROOT = prep.ROOT
W, H, FPS, Q = 1080, 1920, 30, 4          # Q: the warp field is computed at quarter size, that keeps it smooth and fast
w4, h4 = W // Q, H // Q
UU, VV = np.meshgrid((np.arange(w4, dtype=np.float32) + .5) * Q, (np.arange(h4, dtype=np.float32) + .5) * Q)
GOLD, WHITE, BLACK = (230, 190, 98), (255, 255, 255), (12, 11, 13)
SPEAKER = {'nino': WHITE, 'vesna': (222, 190, 245), 'ferro': (205, 205, 210), 'halber': (214, 176, 134)}
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a + 1e-9), 0, 1))
full = lambda m: cv2.resize(m.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
font = lambda n, s: ImageFont.truetype(os.path.join(ROOT, 'assets', 'fonts', n + '.otf'), s)
_n = {}


def noise(seed):
    """big soft cloud texture for fog, tileable in x"""
    if seed not in _n:
        r = np.random.default_rng(seed); a = np.zeros((h4, w4 * 2), np.float32)
        for k, g in ((6, 1.0), (12, .5), (24, .25)):
            t = r.random((k, k), np.float32); t = np.hstack([t, t[:, :1]])
            a += g * cv2.resize(t, (w4 * 2, h4), interpolation=cv2.INTER_CUBIC)
        _n[seed] = np.clip((a - a.mean()) / a.std() * .25 + .5, 0, 1)
    return _n[seed]


_layers = {}


def layers(path, im, d, faces):
    """Cut the picture into two: the people (and what stands close) and the place behind them, painted in where they stood.
    Returns soft mask, background picture and the depth of each layer continued under the other one, or None for a flat picture."""
    if path not in _layers:
        dh, dw = d.shape; h, w = im.shape[:2]
        # the cut runs behind the people, never through them: a face in the back layer could not talk or blink
        big = [F for F in faces if F['w'] > .6 * max(G['w'] for G in faces) and F['w'] > .045]
        deep = [np.median(d[int((F['y'] + .3 * F['h']) * dh):int((F['y'] + .8 * F['h']) * dh) + 1, int((F['x'] + .3 * F['w']) * dw):int((F['x'] + .7 * F['w']) * dw) + 1]) for F in big]
        thr = min([.5] + [v - .07 for v in deep]); m = (d > thr - .06).astype(np.uint8); area = m.mean()
        if not .06 < area < .85:
            _layers[path] = None
        else:
            K = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))

            def carry(keep):               # every other pixel takes the depth of the nearest one that is kept
                _, lab = cv2.distanceTransformWithLabels(1 - keep, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
                val = np.zeros(lab.max() + 1, np.float32); val[lab[keep > 0]] = d[keep > 0]
                return cv2.GaussianBlur(val[lab], (0, 0), 3)
            q = (w // 4, h // 4); hole = cv2.resize(cv2.dilate(m, K(13)), q, interpolation=cv2.INTER_NEAREST)
            fill = cv2.inpaint(cv2.resize(im, q, interpolation=cv2.INTER_AREA), hole, 4, cv2.INPAINT_TELEA)
            fill = cv2.resize(cv2.GaussianBlur(fill, (0, 0), 1.2), (w, h), interpolation=cv2.INTER_CUBIC)
            soft = cv2.resize(cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 1.5), (w, h))[..., None]
            guide = cv2.resize(im, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
            a = cv2.ximgproc.guidedFilter(guide, cv2.resize(d, (w // 2, h // 2), interpolation=cv2.INTER_CUBIC), 9, 60)
            _layers[path] = (cv2.resize(smooth(thr - .10, thr - .02, a).astype(np.float32), (w, h)), (im * (1 - soft) + fill * soft).astype(np.uint8),
                             carry(cv2.erode(m, K(7))), carry(1 - cv2.dilate(m, K(9))))
    return _layers[path]


class Shot:
    def __init__(self, s, ep_dir, tl, i):
        self.s, self.tl, self.i = s, tl, i
        path = prep.find(s['f'], ep_dir); self.im, self.d, self.faces = prep.prep(path)
        self.lay = None if s.get('write') or s.get('flat') else layers(path, self.im, self.d, self.faces)
        self.fh, self.fw = self.im.shape[:2]
        self.s0 = max(W / self.fw, H / self.fh) * 1.03     # 3 % spare picture for parallax and sway
        c = s.get('cam', {})
        self.a = np.array(c.get('from', [.5, .5, 1.0]), float); self.b = np.array(c.get('to', [*self.a[:2], self.a[2] + .08]), float)
        self.ease, self.par = c.get('ease', 'linear'), np.array(c.get('par', [26 if i % 2 else -26, 0]), float)
        self.rng = np.random.default_rng(tl['n'] * 100 + i)
        self.who = s.get('talk')
        ids = s.get('faces', list(range(len(self.faces))))
        self.people = [self.faces[j] for j in ids if j < len(self.faces) and self.faces[j]['w'] > .045]
        self.blinks = [np.cumsum(self.rng.uniform(1.4, 3.2, 12)) - .6 for _ in self.people]
        self.fx = {f if isinstance(f, str) else f['name']: ({} if isinstance(f, str) else f) for f in s.get('fx', [])}
        n = 90
        self.pt = self.rng.random((n, 5))
        if s.get('write'):
            self.init_write(s['write'])
        if s.get('spin'):                                  # light and colour stay where they are, only the surface moves
            self.low = cv2.resize(cv2.GaussianBlur(cv2.resize(self.im, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), (0, 0), 7), (self.fw, self.fh))
            self.hi = np.clip(self.im.astype(np.int16) - self.low + 128, 0, 255).astype(np.uint8)

    # ---- handwriting on the cake: the text is taken off the picture and comes back word by word with the voice
    def init_write(self, wr):
        L = np.array(wr['lines'], float) * [self.fw, self.fh, self.fw, self.fh]
        x0, y0, x1, y1 = int(L[:, 0].min()) - 20, int(L[:, 1].min()) - 20, int(L[:, 2].max()) + 20, int(L[:, 3].max()) + 20
        reg = self.im[y0:y1, x0:x1]; g = cv2.cvtColor(reg, cv2.COLOR_BGR2GRAY).astype(np.float32)
        m = (g < cv2.GaussianBlur(cv2.dilate(g, np.ones((41, 41))), (0, 0), 20) * .72).astype(np.uint8)
        inside = np.zeros_like(m)
        for a in L:
            inside[int(a[1]) - y0:int(a[3]) - y0, int(a[0]) - x0:int(a[2]) - x0] = 1
        # every stroke belongs to the line its centre is closest to: slanted handwriting reaches into the line above
        K = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)); cnt, lab, _, cen = cv2.connectedComponentsWithStats(m * inside)
        own = np.array([-1] + [int(np.argmin([abs(cen[c][1] + y0 - (a[1] + a[3]) / 2) for a in L])) for c in range(1, cnt)])[lab]
        self.ink = [cv2.GaussianBlur(cv2.dilate((own == q).astype(np.uint8), K).astype(np.float32), (0, 0), 1.5)[..., None] for q in range(len(L))]
        # empty icing: the soft shadow around the strokes goes too, so nobody reads the words before he writes them
        out = 1 - cv2.dilate(m * inside, np.ones((31, 31), np.uint8)).astype(np.float32)
        w = cv2.GaussianBlur(out, (0, 0), 28) + 1e-4; fill = cv2.GaussianBlur(reg * out[..., None], (0, 0), 28) / w[..., None]
        k = cv2.GaussianBlur(out, (0, 0), 5)[..., None]
        self.clean, self.reg, self.lines = (reg * k + fill * (1 - k)).astype(np.uint8), (x0, y0, x1, y1), L
        words = wr['text'].split(); allw = [w for q in self.tl['subs'] for w in q['w']]
        k = next(k for k in range(len(allw)) if [prep_norm(a[0]) for a in allw[k:k + len(words)]] == [prep_norm(b) for b in words] and allw[k][1] >= self.s['t0'] - .05)
        t = [allw[k + j][1] for j in range(len(words))] + [allw[k + len(words) - 1][1] + .55]
        self.spans, j = [], 0
        for li, cnt in enumerate(wr['words']):
            ln = [len(x) + 1 for x in words[j:j + cnt]]; e = np.concatenate([[0], np.cumsum(ln)]) / sum(ln)
            on = np.nonzero((own == li).any(0))[0]; g = np.diff(on)         # the widest gaps between strokes are the spaces between the words
            if cnt > 1 and (g > 6).sum() >= cnt - 1:
                e[1:-1] = [((on[q] + on[q + 1]) / 2 + x0 - L[li][0]) / (L[li][2] - L[li][0]) for q in sorted(np.argsort(g)[-(cnt - 1):])]
            self.spans += [(li, e[q], e[q + 1], t[j + q], t[j + q + 1]) for q in range(cnt)]; j += cnt

    def written(self, t):
        x0, y0, x1, y1 = self.reg
        reg = self.im[y0:y1, x0:x1]; out = self.clean.copy()
        for li, a, b, ta, tb in self.spans:
            if t <= ta:
                continue
            L = self.lines[li]; k = min(1, (t - ta) / (tb - ta) * 1.15)
            xa, xe = L[0] + (L[2] - L[0]) * a - x0, L[0] + (L[2] - L[0]) * (a + (b - a) * k) - x0
            m = np.clip((xe - np.arange(x1 - x0)) / 14, 0, 1) * (np.arange(x1 - x0) >= xa - 2)
            m = self.ink[li] * m[None, :, None].astype(np.float32)
            out = (out * (1 - m) + reg * m).astype(np.uint8)
        im = self.im.copy(); im[y0:y1, x0:x1] = out
        return im

    def talk(self, t):
        for L in self.tl['lines']:
            if L['who'] == self.who and L['t0'] <= t < L['t1']:
                return L['env'][min(len(L['env']) - 1, int((t - L['t0']) * FPS))] * (.8 + .2 * np.sin(t * 41))
        return 0.0

    def frame(self, t):
        s, fw, fh = self.s, self.fw, self.fh
        k = np.clip((t - s['t0']) / max(.1, s['t1'] - s['t0']), 0, 1); st = t - s['t0']
        e = 1 - (1 - np.clip(st / .28, 0, 1)) ** 3 if self.ease == 'snap' else 1 - (1 - k) ** 2 if self.ease == 'out' else k
        cx, cy, z = self.a + (self.b - self.a) * e
        if self.ease == 'snap':
            z += .03 * k
        sc = self.s0 * z
        hx, hy = W / 2 / sc / fw, H / 2 / sc / fh        # half window in frame units: the window may not leave the picture
        cx, cy = np.clip(cx, hx, 1 - hx) if hx < .5 else .5, np.clip(cy, hy, 1 - hy) if hy < .5 else .5
        sh = s.get('shake', 0) * max(0, 1 - st / .45)
        ox = (3 * np.sin(t * 1.3 + self.i) + 2 * np.sin(t * 2.9)) + sh * 26 * np.sin(t * 95)
        oy = (2 * np.sin(t * 1.7 + 1)) + sh * 20 * np.cos(t * 83)
        fx = (cx * fw + (UU - W / 2 + ox) / sc).astype(np.float32); fy = (cy * fh + (VV - H / 2 + oy) / sc).astype(np.float32)
        dh, dw = self.d.shape
        look = lambda d: cv2.remap(d, fx * dw / fw, fy * dh / fh, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        px, py = self.par * (2 * e - 1) * (1 if self.lay else .4)
        dol = (.22 if self.lay else .10) * (z - self.a[2]) + (.035 * e if s.get('walk') else 0)      # moving in: near things grow faster than the background

        def move(d):
            near = d - .45
            return fx - px * near / sc - dol * near * (fx - cx * fw), fy - py * near / sc - dol * near * (fy - cy * fh)
        D = look(self.lay[2] if self.lay else self.d)
        if self.lay:
            Db = look(self.lay[3]); bx, by = move(Db)
        fx, fy = move(D)
        fg = 1.0 if self.lay else smooth(.38, .62, D)
        fy += fg * 2.6 / sc * np.sin(t * 2 * np.pi / 3.1 + self.i)                   # breathing
        if s.get('walk'):                                                              # people walking towards us: step bob and sway
            f = s['walk'] if isinstance(s['walk'], (int, float)) else 1.9
            fy += fg * 9 / sc * np.abs(np.sin(np.pi * f * t)); fx += fg * 5 / sc * np.sin(np.pi * f * t)
        op = self.talk(t) if self.who else 0.0
        skin, dark = [], None
        for j, F in enumerate(self.people):
            x, y, w, h = F['x'] * fw, F['y'] * fh, F['w'] * fw, F['h'] * fh
            mine = self.who and j == s.get('mouth', 0)
            # head: slow sway around the neck, a nod with every loud syllable
            pxv, pyv = x + w / 2, y + h * 1.12
            wt = np.exp(-(((fx - x - w / 2) / (1.05 * w)) ** 2 + ((fy - y - h * .42) / (.95 * h)) ** 2) ** 2)
            th = np.deg2rad(s.get('sway', 1.0) * (1.1 * np.sin(t * 1.9 + j * 2 + self.i) + .5 * np.sin(t * 3.7 + j)) + (1.6 * op if mine else 0))
            dx, dy = (fy - pyv) * th * wt, -(fx - pxv) * th * wt
            fx += dx; fy += dy + (h * .012 * op * wt if mine else 0)
            if mine:                                                                  # jaw
                mx, my = np.mean(F['mouth'], 0) * [fw, fh]; mw = abs(F['mouth'][1][0] - F['mouth'][0][0]) * fw
                (ux, uy), (vx, vy) = sorted(F['mouth']); tilt = np.clip((vy - uy) * fh / max(1, (vx - ux) * fw), -.4, .4)
                seam = my + h * s.get('lip', .012) + (fx - mx) * tilt                 # the line between the lips, also on a tilted head
                q = (fy - seam) / max(1, y + h - my); amp = op * h * (.05 if s.get('teeth') else .085) * s.get('jaw', 1.0)
                jw = smooth(0, .2 if s.get('teeth') else .07, q) * (1 - smooth(1.02, 1.6, q)) * np.exp(-((fx - mx) / (.46 * w)) ** 4)
                if not s.get('teeth'):                                                 # "teeth": the picture already shows an open mouth
                    gap = amp * np.clip(1 - ((fx - mx) / (.50 * mw)) ** 2, 0, 1)      # lens shape, closed at the corners
                    dark = smooth(-h * .006, h * .006, fy - seam) * (1 - smooth(-h * .006, h * .006, fy - seam - gap)) * (gap > h * .008)
                fy -= amp * jw
            if F['w'] > .13 and not s.get('noblink'):
                bl = max(0, 1 - min(abs(st - b) for b in self.blinks[j]) / .085)
                if bl > 0:
                    for (ex, ey) in F['eyes']:
                        ex, ey = ex * fw, ey * fh
                        m = np.exp(-(((fx - ex) / (.115 * w)) ** 4 + ((fy - ey) / (.040 * h)) ** 4))
                        yy, xx = int(ey - .085 * h), int(ex); p = self.im[max(0, yy - 6):yy + 6, max(0, xx - 14):xx + 14].reshape(-1, 3)
                        skin.append((m * smooth(0, .6, bl), p.mean(0) * .80))
        src = self.written(t) if s.get('write') else self.im
        out = cv2.remap(src, full(fx), full(fy), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        if s.get('spin'):
            x, y, rx, ry, v = s['spin']; u = (fx / fw - x) / rx
            q = (np.arcsin(np.clip(u, -.999, .999)) + v * t) / np.pi + .5; q = 1 - np.abs(q % 2 - 1)     # the side we never see is the mirrored front
            turned = cv2.remap(self.hi, full((x + rx * np.sin((q - .5) * np.pi)) * fw), full(fy), cv2.INTER_LINEAR).astype(np.int16) - 128 + cv2.remap(self.low, full(fx), full(fy), cv2.INTER_LINEAR)
            m = full((1 - smooth(.86, .98, np.abs(u))) * (1 - smooth(.9, 1, np.abs((fy / fh - y) / ry))))[..., None]
            out = np.clip(out * (1 - m) + turned * m, 0, 255).astype(np.uint8)
        if dark is not None:
            m = full((dark * .92).astype(np.float32))[..., None]
            out = (out * (1 - m) + np.array([14, 11, 22], np.float32) * m).astype(np.uint8)
        for m, col in skin:
            m = full(m.astype(np.float32))[..., None]
            out = (out * (1 - m) + col.astype(np.float32) * m).astype(np.uint8)
        if self.lay:
            a = cv2.remap(self.lay[0], full(fx), full(fy), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            back = cv2.remap(self.lay[1], full(bx), full(by), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
            out = cv2.blendLinear(out, back, a, 1 - a); a4 = cv2.resize(a, (w4, h4), interpolation=cv2.INTER_AREA); D = D * a4 + Db * (1 - a4)
        return self.effects(out, t, st, k, fx / fw, fy / fh, D)

    def effects(self, im, t, st, k, nx, ny, D):
        add = np.zeros((h4, w4, 3), np.float32); gain = 1.0; P = self.pt
        for name, f in self.fx.items():
            if name == 'glow':                     # light that comes up somewhere in the picture, e.g. out of the box
                g = f.get('from', 0) + (f.get('to', 1) - f.get('from', 0)) * smooth(0, f.get('at_s', .8), st)
                m = np.exp(-(((nx - f['x']) / f.get('r', .3)) ** 2 + ((ny - f['y']) * 1.78 / f.get('r', .3)) ** 2))
                add += (m * g * (1 + .06 * np.sin(t * 13)))[..., None] * np.array(f.get('color', [60, 150, 230]), np.float32)
            elif name == 'police':                 # blue light bar
                p = max(0, np.sin(t * 2 * np.pi * 2.1)) ** 6 + .8 * max(0, np.sin(t * 2 * np.pi * 2.1 + .9)) ** 6
                m = np.exp(-(((nx - f.get('x', .08)) / .42) ** 2 + ((ny - f.get('y', .4)) * 1.78 / .5) ** 2))
                add += (m * p)[..., None] * np.array([190, 70, 20], np.float32)
            elif name == 'fog':
                n = noise(7); o = int(t * 9) % w4; m = n[:, o:o + w4] * (1 - smooth(.15, .6, D)) * smooth(.05, .5, ny)
                add += m[..., None] * np.array(f.get('color', [38, 60, 92]), np.float32) * f.get('k', 1)
            elif name == 'flicker':
                b = np.sin(t * 47) * np.sin(t * 31 + 2) * np.sin(t * 5.1); gain *= 1 - (.30 if b > .42 else 0)
            elif name in ('dust', 'flour'):
                L = np.zeros((h4 * 2, w4 * 2), np.float32)
                for a, b, c, d, e in P[:60]:
                    x = (a + .02 * np.sin(t * (.5 + c) + d * 9) + t * .012 * (c - .5)) % 1; y = (b - t * (.012 + .03 * d)) % 1
                    cv2.circle(L, (int(x * w4 * 2), int(y * h4 * 2)), 1 + int(e * 2.4), float((.25 + .75 * c) * (.6 + .4 * np.sin(t * 2 + d * 20))), -1, cv2.LINE_AA)
                L = cv2.GaussianBlur(L, (0, 0), 1.3)
                add += cv2.resize(L, (w4, h4), interpolation=cv2.INTER_AREA)[..., None] * np.array([120, 170, 215], np.float32) * (1.5 if name == 'flour' else 1)
        rain = 'rain' in self.fx
        if gain != 1:
            im = cv2.convertScaleAbs(im, alpha=gain)
        if add.any():
            L = cv2.resize(np.clip(add, 0, 255), (W, H), interpolation=cv2.INTER_LINEAR).astype(np.uint8)
            im = cv2.addWeighted(cv2.add(im, cv2.multiply(L, im, scale=1.1 / 255)), 1, L, .28, 0)      # light falls on things: black stays black
        if rain:
            L = np.zeros((H // 2, W // 2), np.uint8)
            for a, b, c, d, e in P:
                v = 1.6 + 1.2 * c; y = ((b + t * v) % 1.15 - .1) * H / 2; x = (a * 1.2 - .1 + .035 * y / (H / 2)) * W / 2; l = 26 + 40 * c
                cv2.line(L, (int(x), int(y)), (int(x + l * .06), int(y + l)), int(60 + 90 * c), 1, cv2.LINE_AA)
            im = cv2.add(im, cv2.cvtColor(cv2.resize(cv2.GaussianBlur(L, (0, 0), .7), (W, H)), cv2.COLOR_GRAY2BGR))
        return im


prep_norm = lambda w: ''.join(c for c in w.lower() if c.isalnum())

VIG = np.clip(1.06 - .42 * smooth(.55, 1.25, np.sqrt(((UU / W - .5) / .62) ** 2 + ((VV / H - .47) / .62) ** 2)), 0, 1).astype(np.float32)
VIG3 = cv2.merge([full(VIG)] * 3)
_x = np.arange(256) / 255.0
CURVE = np.clip((_x + .10 * (_x - .5) * (1 - np.abs(2 * _x - 1))) * 255, 0, 255).astype(np.uint8)   # mild contrast


def grade(im):
    s = cv2.resize(im, (w4, h4), interpolation=cv2.INTER_AREA)
    b = cv2.GaussianBlur(cv2.subtract(s, (150, 150, 150, 0)), (0, 0), 9)           # early-2000s console bloom
    im = cv2.addWeighted(im, 1, cv2.resize(b, (W, H), interpolation=cv2.INTER_LINEAR), .55, 0)
    im = cv2.LUT(im, CURVE)
    return cv2.multiply(im, VIG3, dtype=cv2.CV_8U)


# ------------------------------------------------------------------ transitions
def steel():
    r = np.random.default_rng(4); a = r.normal(0, 1, (1, W // 2, 1)).astype(np.float32); a = cv2.GaussianBlur(a, (0, 0), 2)
    g = 92 + 26 * np.sin(np.linspace(0, 3.0, W // 2))[None, :, None] + 9 * a.reshape(1, -1, 1)
    p = np.broadcast_to(g, (H, W // 2, 3)) * np.array([.92, .97, 1.0]) * np.linspace(1.08, .62, H)[:, None, None]
    p = p.copy(); p[:, -10:] *= .35; p[:, :4] *= 1.3
    return np.clip(p, 0, 255).astype(np.uint8)


def transition(im, s, st, left):
    tr = s.get('trans')
    if tr == 'flash' and st < .2:
        return cv2.addWeighted(im, 1, np.full_like(im, 255), .85 * (1 - st / .2), 0)
    if tr == 'whip' and st < .16:                      # fast pan into the shot
        k = 1 - st / .16; o = int(W * .55 * k * k); im = np.roll(im, o * (1 if s.get('dir', 1) > 0 else -1), 1); b = max(3, int(190 * k) | 1)
        return cv2.blur(im, (b, 1))
    if tr == 'doors' and st < .62:                     # elevator doors slide apart
        k = smooth(.06, .62, st); o = int(W / 2 * k); P = steel(); out = im.copy()
        if o < W // 2:
            out[:, :W // 2 - o] = P[:, o:]; out[:, W // 2 + o:] = P[:, ::-1][:, :W // 2 - o]
        return out
    if s.get('out') == 'whip' and left < .1:           # and out of the one before
        k = 1 - left / .1; return cv2.blur(im, (max(3, int(130 * k) | 1), 1))
    return im


# ------------------------------------------------------------------ text
def layer(w, h):
    i = Image.new('RGBA', (w, h), (0, 0, 0, 0)); return i, ImageDraw.Draw(i)


def paste(im, L, x, y, a=1.0):
    A = np.asarray(L); h, w = A.shape[:2]; x, y = int(round(x)), int(round(y))
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0:
        return
    A = A[y0 - y:y1 - y, x0 - x:x1 - x]; m = A[..., 3:].astype(np.float32) / 255 * a
    r = im[y0:y1, x0:x1]; r[:] = (r * (1 - m) + A[..., 2::-1] * m).astype(np.uint8)


_c = {}


def caption(ch, active):
    key = (ch['t0'], active)
    if key not in _c:
        words = [w for w, _ in ch['w']]; size = 92
        F = font('InterDisplay-Black', size)
        while F.getlength(' '.join(words)) > 900 and size > 60:
            size -= 4; F = font('InterDisplay-Black', size)
        sp = F.getlength(' '); wd = sum(F.getlength(w) for w in words) + sp * (len(words) - 1)
        L, d = layer(int(wd) + 60, size + 60); x = 30
        base = SPEAKER.get(ch['who'], WHITE)
        for i, w in enumerate(words):
            if i <= active:
                d.text((x, 22), w, font=F, fill=(GOLD if i == active and ch['who'] == 'nino' else base) + (255,), stroke_width=9, stroke_fill=BLACK + (255,))
            x += F.getlength(w) + sp
        _c[key] = L
    return _c[key]


def panel(w, h):
    """the pastry box as a label: matte black, thin gold line"""
    L, d = layer(w, h); d.rectangle((0, 0, w - 1, h - 1), fill=BLACK + (238,)); d.rectangle((9, 9, w - 10, h - 10), outline=GOLD + (255,), width=3)
    return L, d


def spaced(d, xy, txt, F, fill, sp):
    x, y = xy
    for c in txt:
        d.text((x, y), c, font=F, fill=fill); x += F.getlength(c) + sp
    return x


def wrap(txt, F, mx):
    out, cur = [], ''
    for w in txt.split():
        if F.getlength((cur + ' ' + w).strip()) > mx and cur:
            out.append(cur); cur = w
        else:
            cur = (cur + ' ' + w).strip()
    return out + [cur]


def label(head, body, w=880, size=78):
    key = ('label', head, body)
    if key not in _c:
        F1, F2 = font('InterDisplay-ExtraBold', 44), font('InterDisplay-Black', size); ls = wrap(body, F2, w - 110) if body else []
        h = 96 + (len(ls) * int(size * 1.12) + 26 if ls else 0)
        L, d = panel(w, h); hw = sum(F1.getlength(c) + 9 for c in head) - 9
        spaced(d, ((w - hw) / 2, 28), head, F1, GOLD + (255,), 9)
        for i, l in enumerate(ls):
            d.text((w / 2, 88 + i * int(size * 1.12)), l, font=F2, fill=WHITE + (255,), anchor='ma')
        _c[key] = L
    return _c[key]


def popup(p):
    key = ('pop', p['who'], p['t0'])
    if key not in _c:
        F0, F1, F2, F3 = font('InterDisplay-ExtraBold', 27), font('InterDisplay-ExtraBold', 37), font('InterDisplay-Bold', 31), font('InterDisplay-ExtraBold', 33)
        w = int(max(F1.getlength(n) for n, _ in p['items'])) + 80; h = 78 + 92 * len(p['items']) + 62
        L, d = panel(max(w, 470), h)
        spaced(d, (32, 28), 'AUSRÜSTUNG ERHALTEN' if p['new'] else f"{p['name'].upper()} TRÄGT", F0, GOLD + (255,), 3)
        for i, (n, c) in enumerate(p['items']):
            d.text((32, 72 + 92 * i), n, font=F1, fill=WHITE + (255,)); d.text((32, 114 + 92 * i), c, font=F2, fill=(168, 164, 172, 255))
        d.text((32, h - 60), 'patissierclo.com', font=F3, fill=GOLD + (255,)); _c[key] = L
    return _c[key]


def overlays(im, t, tl, cur):
    hk = tl['hook']; t1 = hk.get('t1', 3.0)
    if t < t1:                                           # the rule, readable from the very first frame
        L = label(hk['head'], hk['text']); k = smooth(t1 - .16, t1, t)
        paste(im, L, (W - L.width) / 2 - k * W, hk.get('y', 1190), 1)
    else:
        for ch in tl['subs']:
            if ch['t0'] <= t < ch['t1'] and not cur.get('write') and t < tl['dur'] - (tl.get('next') or {'s': 0}).get('s', .9):   # the icing on the cake is its own caption, the end label replaces it
                a = max(i for i, (_, s) in enumerate(ch['w']) if s <= t + 1e-6)
                L = caption(ch, a); q = 1 + .10 * (1 - smooth(0, .09, t - ch['w'][a][1])) if len(ch['w']) == 1 else 1
                if q > 1.005:
                    L = L.resize((int(L.width * q), int(L.height * q)), Image.BILINEAR)
                paste(im, L, (W - L.width) / 2, 1330 - L.height / 2)
                break
    for p in tl['popups']:
        if p['t0'] <= t < p['t1']:
            L = popup(p); k = 1 - smooth(0, .2, t - p['t0']); paste(im, L, W - L.width - 34 + k * 700, 214)
    nx = tl.get('next')
    if nx and t >= tl['dur'] - nx.get('s', .9):
        L = label(nx['head'], nx.get('text', ''), size=64); paste(im, L, (W - L.width) / 2, 1230, smooth(0, .1, t - tl['dur'] + nx.get('s', .9)))


def main(ep_dir, out):
    tl = json.load(open(os.path.join(ep_dir, 'timeline.json'))); shots = tl['shots']; cache = {}

    def get(t):
        i = next((i for i, s in enumerate(shots) if s['t0'] <= t < s['t1']), len(shots) - 1); s = shots[i]
        if i not in cache:
            for k in [k for k in cache if k < i - 1]:
                del cache[k]
            cache[i] = Shot(s, ep_dir, tl, i)
        im = transition(grade(cache[i].frame(t)), s, t - s['t0'], s['t1'] - t)
        overlays(im, t, tl, s)
        return im
    if out.startswith('snap:'):
        os.makedirs(os.path.join(ep_dir, 'snaps'), exist_ok=True)
        for v in out[5:].split(','):
            cv2.imwrite(os.path.join(ep_dir, 'snaps', f'{float(v):05.2f}.jpg'), get(float(v)), [cv2.IMWRITE_JPEG_QUALITY, 92])
        return
    n = int(round(tl['dur'] * FPS))
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-pix_fmt', 'yuv444p', out], stdin=subprocess.PIPE)
    for f in range(n):
        p.stdin.write(get(f / FPS).tobytes())
        if f % 150 == 149:
            print(f'{f + 1}/{n} frames', flush=True)
    p.stdin.close()
    if p.wait():
        raise SystemExit('encoder failed')


if __name__ == '__main__':
    main(sys.argv[1], 'snap:' + sys.argv[3] if sys.argv[2] == '--snap' else sys.argv[2])
