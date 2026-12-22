"""Make the clothes in a storyboard frame look like the real product: exact colour, clean fabric, the real prints.

    python3 tools/wear.py colors                  # work/products.json -> assets/art/colors.json (measured from the shop photos)
    python3 tools/wear.py check episodes/002      # qa/wear.jpg: every garment before and after, next to the shop photo

The image model paints blotchy fabric, wrong blues and invented logos. episodes/NNN/wear.json says what is worn where:

    {"finale": [{"color": "Haze Blue", "seeds": [[0.5, 0.45], [0.52, 0.7]], "box": [0.3, 0.2, 0.7, 0.9],
                 "prints": [{"art": "p", "at": [0.55, 0.42], "w": 0.05, "rot": 0}, {"art": "script", "at": [0.41, 0.72], "w": 0.17, "rot": -78}]}]}

seeds: points on the fabric. box: nothing outside it is touched. at: centre of the print, w: its length as a part of the picture width, rot: degrees
counter-clockwise is negative; "not" / "and": outlines (lists of points) that are never / always fabric (a beard; a dirty patch, a sleeve edge under a print); "close": how far the mask jumps over a zip or a gap (15, small figures 5); "metal": 0 if dirt next to the zip survives as metal; "clean": outlines of dirt or leftovers on the fabric; "dust": flour all over the garment, size of the specks in px (15), then draw the whole garment with "and"; "erase": [x0, y0, x1, y1] where the invented print sits, if it is somewhere else or bigger; "skew": lean of a print in perspective.
Prints: "p" (the P of New Era v1, left chest and left thigh), "script" (the word mark: right sleeve and right leg of New Era v1, left chest of Script).
"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'assets', 'art')
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a + 1e-9), 0, 1))
_a = {}


def art(name):
    if name not in _a:
        _a[name] = cv2.imread(os.path.join(ART, name + '.png'), cv2.IMREAD_GRAYSCALE).astype(np.float32) / 255
    return _a[name]


def fabric(lab, g, w, h):
    return np.median(np.concatenate([lab[int(y * h) - 15:int(y * h) + 16, int(x * w) - 15:int(x * w) + 16].reshape(-1, 3) for x, y in g['seeds']]), 0).astype(np.float32)


def garment(im, lab, g, w, h, ref):
    """soft mask of the fabric around the seeds: same colour family, connected, inside the box, edges on the edges of the picture"""
    q = 3; s = cv2.GaussianBlur(cv2.resize(lab, (w // q, h // q), interpolation=cv2.INTER_AREA), (0, 0), 2)
    pts = [(int(x * w / q), int(y * h / q)) for x, y in g['seeds']]
    chroma = np.hypot(ref[1] - 128, ref[2] - 128)
    d = np.hypot((s[..., 1] - ref[1]), (s[..., 2] - ref[2])) + np.clip(np.abs(s[..., 0] - ref[0]) - g.get('light', 70 if chroma > 10 else 30), 0, None)
    m = (d < g.get('tol', max(9, chroma * .55))).astype(np.uint8)
    x0, y0, x1, y1 = g.get('box', [0, 0, 1, 1]); b = np.zeros_like(m); b[int(y0 * h / q):int(y1 * h / q), int(x0 * w / q):int(x1 * w / q)] = 1
    never, always = [np.maximum.reduce([np.zeros_like(m)] + [cv2.fillPoly(np.zeros_like(m), [(np.float32(v) * [w / q, h / q]).astype(np.int32)], 1) for v in g.get(k, [])]) for k in ('not', 'and')]   # one by one: where outlines overlap fillPoly would leave a hole
    b[never > 0] = 0
    E = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    m = cv2.morphologyEx(m * b, cv2.MORPH_OPEN, E(5)); _, l = cv2.connectedComponents(m)
    keep = {l[y, x] for x, y in pts} - {0}; m = np.isin(l, list(keep)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, E(g.get('close', 15))) * b                        # the zip belongs to it
    m = np.maximum(m, always); n, l, st, _ = cv2.connectedComponentsWithStats(1 - m)
    at = [l[slice(max(0, int(p['at'][1] * h / q - r)), int(p['at'][1] * h / q + r)), slice(max(0, int(p['at'][0] * w / q - r)), int(p['at'][0] * w / q + r))] for p in g.get('prints', []) for r in [max(2, p['w'] * w / q * .4)]]
    ink = {i for z in at for i in np.unique(z)} - {0}                            # a big print leaves holes, hands and faces stay out
    m = np.where((m > 0) | np.isin(l, [i for i in ink if st[i, 4] < .006 * m.size]), 1, 0).astype(np.uint8) * (1 - never)
    guide = cv2.resize(im, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
    a = cv2.ximgproc.guidedFilter(guide, cv2.resize(m.astype(np.float32), (w // 2, h // 2), interpolation=cv2.INTER_LINEAR), 7, 40)
    return cv2.resize(smooth(.45, .85, a).astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)


def dress(im, spec):
    """im: BGR uint8, spec: list of garments of this frame"""
    h, w = im.shape[:2]; colors = json.load(open(os.path.join(ART, 'colors.json'))); tint = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).reshape(-1, 3).mean(0) - 128
    for g in spec:
        lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB); ref = fabric(lab, g, w, h); chroma = np.hypot(ref[1] - 128, ref[2] - 128)
        ink = None; M = garment(im, lab, g, w, h, ref); E = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
        inside = cv2.dilate((M > .5).astype(np.uint8), E(9))
        if g.get('dust'):                                                       # flour all over it: bright specks and clouds go, the dark folds stay
            l = lab.astype(np.float32); o = cv2.morphologyEx(lab[..., 0], cv2.MORPH_OPEN, E(g['dust'])).astype(np.float32); top = ref[0] + 6
            l[..., 0] = np.where(o > top, top + (o - top) * .2, o); l[..., 1:] = ref[1:]
            im = (im * (1 - M[..., None]) + cv2.cvtColor(np.clip(l, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR) * M[..., None]).astype(np.uint8); lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB)
        for p in g.get('prints', []):                                           # take the invented print off
            r = p['w'] * w * .62; c, si = abs(np.cos(np.deg2rad(p.get('rot', 0)))), abs(np.sin(np.deg2rad(p.get('rot', 0)))); A = art(p['art']); k = A.shape[0] / A.shape[1]
            ex, ey = r * (c + max(k, .9 if p['art'] == 'p' else .45) * si) / w, r * (si + max(k, .9 if p['art'] == 'p' else .45) * c) / h
            x0, y0, x1, y1 = p.get('erase', [p['at'][0] - ex, p['at'][1] - ey, p['at'][0] + ex, p['at'][1] + ey])
            x0, y0, x1, y1 = [int(max(0, v)) for v in (x0 * w, y0 * h, x1 * w, y1 * h)]
            zone = np.zeros((h, w), np.uint8); kk = max(k, .9 if p['art'] == 'p' else .45) * p.get('squash', 1)
            cv2.fillPoly(zone, [cv2.boxPoints(((p['at'][0] * w, p['at'][1] * h), (2 * r, 2 * r * kk), p.get('rot', 0))).astype(np.int32)], 1) if 'erase' not in p else zone.fill(1)
            zone = (zone * inside)[y0:y1, x0:x1]
            reg = im[y0:y1, x0:x1]; l = lab[y0:y1, x0:x1].astype(np.float32); base = np.clip(cv2.medianBlur(l[..., 0].astype(np.uint8), 61).astype(np.float32), ref[0] - 25, ref[0] + 12)
            white = ((l[..., 0] - base > 14) & (np.hypot(l[..., 1] - ref[1], l[..., 2] - ref[2]) >= chroma * .3)).astype(np.uint8) * zone
            thin = (cv2.morphologyEx(l[..., 0].astype(np.uint8), cv2.MORPH_TOPHAT, E(25)) > 12).astype(np.uint8) * zone
            if white.sum() > 20:
                top = reg[white > 0].astype(np.float32); top = top[top.sum(1) >= np.percentile(top.sum(1), 80)].mean(0); ink = top if ink is None or top.sum() > ink.sum() else ink
            white = cv2.dilate(np.maximum(white, thin), E(11)) * inside[y0:y1, x0:x1]; hole = np.maximum(white, 1 - cv2.erode(inside[y0:y1, x0:x1], E(15))); s = (max(1, reg.shape[1] // 3), max(1, reg.shape[0] // 3))
            f = cv2.resize(cv2.inpaint(cv2.resize(reg, s, interpolation=cv2.INTER_AREA), cv2.resize(hole, s, interpolation=cv2.INTER_NEAREST), 5, cv2.INPAINT_TELEA), (reg.shape[1], reg.shape[0]), interpolation=cv2.INTER_CUBIC)
            a = cv2.GaussianBlur(white.astype(np.float32), (0, 0), 1.5)[..., None]; im[y0:y1, x0:x1] = (reg * (1 - a) + f * a).astype(np.uint8)
        if g.get('clean'):                                                      # dirt and leftovers: paint them over from the fabric around
            z = cv2.fillPoly(np.zeros((h // 3, w // 3), np.uint8), [(np.float32(v) * [w / 3, h / 3]).astype(np.int32) for v in g['clean']], 1); hole = np.maximum(z, 1 - cv2.resize(inside, (w // 3, h // 3), interpolation=cv2.INTER_NEAREST))
            f = cv2.resize(cv2.inpaint(cv2.resize(im, (w // 3, h // 3), interpolation=cv2.INTER_AREA), hole, 7, cv2.INPAINT_TELEA), (w, h), interpolation=cv2.INTER_CUBIC)
            a = cv2.resize(cv2.GaussianBlur(z.astype(np.float32), (0, 0), 2), (w, h))[..., None] * inside[..., None]; im = (im * (1 - a) + f * a).astype(np.uint8)
        lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB); L = lab[..., 0]; M = np.maximum(M, garment(im, lab, g, w, h, ref))
        # fabric: small blotches go, folds, seams and the zip stay visible
        R = cv2.ximgproc.rollingGuidanceFilter(L, None, 17, 16, 9, 3).astype(np.float32); D = L.astype(np.float32) - R; B = cv2.GaussianBlur(R, (0, 0), w / 26); R = B + (R - B) * g.get('folds', .7)
        N = np.random.default_rng(5).normal(0, 1, (h, w)).astype(np.float32); N = cv2.GaussianBlur(N, (0, 0), 1.1) * 1.6
        Lc = R + D * (.15 + .7 * smooth(6, 20, np.abs(D))) + N
        t = np.array(colors[g['color']], np.float32); med = np.median(L[M > .8]); goal = med + g.get('match', .35) * (t[0] - med)
        Lc = Lc * (goal / max(med, 1)) if goal < med else Lc + (goal - med)
        new = np.empty_like(lab, np.float32); new[..., 0] = Lc
        for c in (1, 2):                                                          # the shop colour, in the light of the scene
            new[..., c] = 128 + (t[c] - 128) * np.sqrt(np.clip(Lc / goal, .2, 1.2)) + .22 * tint[c] * np.clip(Lc / 60, .4, 1) + .35 * min(1, chroma / 10) * (cv2.GaussianBlur(lab[..., c], (0, 0), 9).astype(np.float32) - ref[c])
        metal = smooth(13, 24, np.abs(D)) * (np.hypot(lab[..., 1].astype(np.float32) - ref[1], lab[..., 2].astype(np.float32) - ref[2]) > 9) * g.get('metal', 1)   # the zip keeps its own colour
        m = (M * (1 - cv2.GaussianBlur(metal.astype(np.float32), (0, 0), 1.2)))[..., None]
        out = im * (1 - m) + cv2.cvtColor(np.clip(new + .5, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR) * m
        # the real print, lit like the fabric under it
        S = cv2.GaussianBlur(R, (0, 0), 6)
        for p in g.get('prints', []):
            A = art(p['art']); ah, aw = A.shape; k = p['w'] * w / aw; th = np.deg2rad(-p.get('rot', 0)); sk = p.get('skew', 0); sq = p.get('squash', 1)
            T = np.array([[np.cos(th), np.sin(th)], [-np.sin(th), np.cos(th)]]) @ np.array([[k, sk * k], [0, k * sq]])
            T = np.hstack([T, np.array(p['at'])[:, None] * [[w], [h]] - T @ np.array([[aw / 2], [ah / 2]])]).astype(np.float32)
            a = cv2.warpAffine(cv2.GaussianBlur(A, (0, 0), max(.01, .42 / k)), T, (w, h), flags=cv2.INTER_LINEAR)
            lit = np.clip(S / max(1, np.median(S[a > .5]) if (a > .5).any() else 1), .7, 1.1)
            a = (a * smooth(.25, .75, M) * .97)[..., None]; col = np.array(p.get('ink', ink if ink is not None else [236, 236, 238]), np.float32); col *= max(1, min(250, goal + 60) / col.mean())
            out = out * (1 - a) + np.clip(col * lit[..., None], 0, 255) * a
        im = np.clip(out, 0, 255).astype(np.uint8)
        if os.environ.get('WEAR_DEBUG'):
            print(g['color'], 'fabric before', ref, 'shop', t, 'after', fabric(cv2.cvtColor(im, cv2.COLOR_BGR2LAB), g, w, h), 'tint', tint.round(1), 'area %.3f' % M.mean())
    return im


def colors():
    out = {}
    for p in json.load(open(os.path.join(ROOT, 'work', 'products.json'))):
        for c, u in p['colors'].items():
            if c in out or not u:
                continue
            raw = subprocess.run(['curl', '-fsSL', '--retry', '4', '--retry-all-errors', u + ('&' if '?' in u else '?') + 'width=500'], capture_output=True, check=True).stdout
            a = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_UNCHANGED)
            if a.ndim < 3 or a.shape[2] < 4:
                continue
            px = cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2LAB)[a[..., 3] > 250]; out[c] = [round(float(v), 1) for v in np.median(px, 0)]
    json.dump(out, open(os.path.join(ART, 'colors.json'), 'w'), ensure_ascii=False, indent=0); print(len(out), 'colours'); return out


def check(ep_dir):
    import prep
    spec = json.load(open(os.path.join(ep_dir, 'wear.json'))); rows = []
    for f, gs in spec.items():
        a, _, _ = prep.prep(prep.find(f, ep_dir), wear=False); b, _, _ = prep.prep(prep.find(f, ep_dir)); h, w = a.shape[:2]
        for g in gs:
            x0, y0, x1, y1 = g.get('box', [0, 0, 1, 1]); s = (slice(int(y0 * h), int(y1 * h)), slice(int(x0 * w), int(x1 * w)))
            t = [cv2.resize(v[s], (int(520 * (x1 - x0) * w / ((y1 - y0) * h)), 520), interpolation=cv2.INTER_AREA) for v in (a, b)]; rows.append(np.hstack(t + [np.zeros((520, 14, 3), np.uint8)]))
    W = max(r.shape[1] for r in rows); os.makedirs(os.path.join(ep_dir, 'qa'), exist_ok=True)
    cv2.imwrite(os.path.join(ep_dir, 'qa', 'wear.jpg'), np.vstack([cv2.copyMakeBorder(r, 0, 10, 0, W - r.shape[1], cv2.BORDER_CONSTANT) for r in rows]), [1, 93])


if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    colors() if sys.argv[1] == 'colors' else check(sys.argv[2])
