"""Real human figures for the night format, baked once from the MakeHuman base mesh (CC0): face, body, hair, clothes, bones, expressions.

    git clone --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/makehuman.git DIR && git -C DIR sparse-checkout set makehuman/data
    python3 tools/humans.py DIR/makehuman/data [person ...]      -> engine/humans/<person>.json, .bin, .png

Only needed for a NEW person: the finished files are in the repository. People are described in `PEOPLE` below; clothes are generated
on every body (zipper and jogger follow the shop photos: boxy, hood down, ribbed hem, barrel leg). Metres, feet at y = 0, face looks at +z, the person's left is +x.
"""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BONES = ['hips', 'spine', 'chest', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm', 'fore', 'hand', 'fingA', 'fingB', 'thigh', 'shin', 'foot')]
PARENT = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', **{b + s: p + (s if p in ('clav', 'arm', 'fore', 'hand', 'fingA', 'thigh', 'shin') else '') for s in 'LR' for b, p in
          (('clav', 'chest'), ('arm', 'clav'), ('fore', 'arm'), ('hand', 'fore'), ('fingA', 'hand'), ('fingB', 'fingA'), ('thigh', 'hips'), ('shin', 'thigh'), ('foot', 'shin'))}}
HEAD_OF = {'hips': 'root', 'spine': 'spine04', 'chest': 'spine02', 'neck': 'neck01', 'head': 'head', 'clav': 'clavicle', 'arm': 'upperarm01', 'fore': 'lowerarm01', 'hand': 'wrist', 'fingA': 'finger3-1', 'fingB': 'finger3-2', 'thigh': 'upperleg01', 'shin': 'lowerleg01', 'foot': 'foot'}

M = 'macrodetails/'
PEOPLE = {
    # base: macro shapes with weights, shape: single controls ("lr:" = both sides), look: what is painted
    'kaspar': {'base': {M + 'caucasian-male-young': .55, M + 'african-male-young': .45, M + 'universal-male-young-averagemuscle-averageweight': 1, M + 'height/male-young-averagemuscle-averageweight-maxheight': .06},
               'shape': {'chin/chin-width-incr': .35, 'chin/chin-jaw-drop-incr': .25, 'head/head-rectangular': .3, 'lr:cheek/{}-cheek-bones-incr': .5, 'nose/nose-scale-horiz-decr': .15, 'eyebrows/eyebrows-trans-down': .5, 'neck/neck-scale-horiz-incr': .4},
               'skin': (171, 118, 84), 'hair': 'curls', 'hairc': (24, 17, 15), 'brow': 1.25, 'stubble': .09, 'iris': (62, 38, 24), 'lid': .3},
    'rico': {'base': {M + 'caucasian-male-young': 1, M + 'universal-male-young-minmuscle-averageweight': .6, M + 'universal-male-young-averagemuscle-minweight': .4},
             'shape': {'nose/nose-hump-incr': .55, 'nose/nose-scale-vert-incr': .4, 'nose/nose-scale-depth-incr': .35, 'head/head-invertedtriangular': .5, 'chin/chin-prominent-incr': .4, 'lr:cheek/{}-cheek-inner-decr': .6, 'lr:eyes/{}-eye-scale-incr': .35, 'forehead/forehead-scale-vert-incr': .3, 'ears/l-ear-scale-incr': .25, 'ears/r-ear-scale-incr': .25},
             'skin': (212, 160, 128), 'hair': 'slick', 'hairc': (34, 24, 18), 'brow': 1.05, 'moustache': 1, 'stubble': .05, 'iris': (74, 92, 70), 'lid': .05},
    'falk': {'base': {M + 'caucasian-male-old': .8, M + 'caucasian-male-young': .2, M + 'universal-male-old-averagemuscle-averageweight': .8, M + 'universal-male-young-averagemuscle-averageweight': .2},
             'shape': {'nose/nose-point-width-incr': .3, 'chin/chin-width-incr': .3, 'head/head-square': .3, 'lr:eyes/{}-eye-bag-incr': .5, 'mouth/mouth-laugh-lines-in': .5, 'forehead/forehead-scale-vert-incr': .3},
             'skin': (206, 160, 134), 'hair': 'crown', 'hairc': (176, 172, 166), 'brow': 1.2, 'browc': (168, 162, 154), 'stubble': .08, 'iris': (84, 104, 122), 'lid': .10, 'old': True},
}


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def blur_noise(p, f, seed):                         # smooth 3D noise from a few random waves
    r = np.random.default_rng(seed); k = r.normal(size=(14, 3)) * f; return np.sin(p @ k.T + r.uniform(0, 6.28, 14)).sum(1) / 5.3


class Base:
    def __init__(self, data):
        self.d = data; V, F, g = [], {}, None
        for l in open(os.path.join(data, '3dobjs/base.obj')):
            if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
            elif l.startswith('g '): g = l.split()[1]
            elif l.startswith('f '): F.setdefault(g, []).append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
        self.V = np.array(V); self.F = {k: np.array([f if len(f) == 4 else f + f[-1:] for f in v]) for k, v in F.items()}
        sk = json.load(open(os.path.join(data, 'rigs/default.mhskel'))); self.sk = sk; wt = json.load(open(os.path.join(data, 'rigs/default_weights.mhw')))['weights']
        self.W = np.zeros((len(V), len(BONES)))
        for b, l in wt.items():
            j = BONES.index(self.major(b)); i = np.array([x[0] for x in l]); self.W[i, j] += np.array([x[1] for x in l])
        self.W /= self.W.sum(1, keepdims=True) + 1e-9

    def major(self, b):
        B = self.sk['bones']; s = b[-1] if b.endswith(('.L', '.R')) else ''; n = b[:-2] if s else b
        for pre, m in (('finger1', 'hand'), ('metacarpal', 'hand'), ('wrist', 'hand'), ('upperarm', 'arm'), ('lowerarm', 'fore'), ('clavicle', 'clav'), ('shoulder', 'clav'), ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')):
            if n.startswith(pre): return m + s
        if n.startswith('finger'): return ('fingA' if n.endswith('-1') else 'fingB') + s
        for pre, m in (('spine05', 'hips'), ('spine04', 'spine'), ('spine03', 'spine'), ('spine', 'chest'), ('breast', 'chest'), ('neck', 'neck'), ('pelvis', 'hips'), ('root', 'hips'), ('head', 'head')):
            if n.startswith(pre): return m
        return self.major(B[b]['parent']) if B[b]['parent'] else 'hips'

    def target(self, name):
        o = np.zeros_like(self.V)
        for l in open(os.path.join(self.d, 'targets', name + '.target')):
            p = l.split()
            if len(p) == 4 and p[0][0] != '#': o[int(p[0])] = [float(x) for x in p[1:]]
        return o

    def region(self, pattern):                       # how much every vertex moves in these controls: finds lips, ears, brows
        m = np.zeros(len(self.V))
        for f in glob.glob(os.path.join(self.d, 'targets', pattern + '.target')):
            t = np.linalg.norm(self.target(os.path.relpath(f, os.path.join(self.d, 'targets'))[:-7]), axis=1); m = np.maximum(m, t / (t.max() + 1e-9))
        return m


def normals(P, F):
    n = np.zeros_like(P); a, b, c, d = (P[F[:, i]] for i in range(4)); fn = np.cross(c - a, d - b)
    for i in range(4): np.add.at(n, F[:, i], fn)
    return unit(n)


def compact(P, F, *extra):
    u, inv = np.unique(F, return_inverse=True); return (P[u], inv.reshape(F.shape)) + tuple(x[u] for x in extra)


def neighbours(F, n):
    from scipy.sparse import coo_matrix
    i = np.concatenate([F[:, k] for k in range(4)] * 2); j = np.concatenate([F[:, (k + 1) % 4] for k in range(4)] + [F[:, (k - 1) % 4] for k in range(4)]); keep = i != j
    A = coo_matrix((np.ones(keep.sum()), (i[keep], j[keep])), shape=(n, n)).tocsr(); A.data[:] = 1; return A.multiply(1 / np.maximum(1, np.asarray(A.sum(1))).ravel()[:, None]).tocsr()


def smooth(P, A, it, k=.5, mask=1.0):
    for _ in range(it): P = P + k * np.reshape(mask, (-1, 1) if np.ndim(mask) else ()) * (A @ P - P)
    return P


def subdivide(P, F, *attr):                          # every quad into four, attributes averaged
    n = len(P); fc = P[F].mean(1); E = {}; pts = [P, fc]; at = [[a, a[F].mean(1)] for a in attr]; mids, idx = [], np.zeros((len(F), 4), int)
    for f in range(len(F)):
        for k in range(4):
            e = (min(F[f, k], F[f, (k + 1) % 4]), max(F[f, k], F[f, (k + 1) % 4]))
            if e not in E: E[e] = n + len(F) + len(mids); mids.append(e)
            idx[f, k] = E[e]
    mids = np.array(mids); pts.append(P[mids].mean(1)); c = n + np.arange(len(F))
    G = np.concatenate([np.stack([F[:, k], idx[:, k], c, idx[:, (k - 1) % 4]], 1) for k in range(4)]); return (np.concatenate(pts), G) + tuple(np.concatenate([x[0], x[1], a[mids].mean(1)]) for x, a in zip(at, attr))


class Out:                                           # triangles of one person, group by group
    def __init__(self): self.g = {}
    def add(self, name, P, F, W, uv=None, col=None, N=None, morph=None):
        N = normals(P, F) if N is None else N; T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        uv = np.zeros((len(P), 2)) if uv is None else uv; col = np.ones((len(P), 3)) if col is None else col
        o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True) + 1e-9
        self.g[name] = {'p': P, 'n': N, 'uv': uv, 'c': col, 'si': o, 'sw': w, 'i': T, 'm': morph or {}}
    def merge(self, name, parts):
        k = 0; r = [[], [], [], []]
        for P, F, W, uv in parts:
            r[0].append(P); r[1].append(F + k); r[2].append(W); r[3].append(uv); k += len(P)
        self.add(name, *(np.concatenate(r[0]), np.concatenate(r[1]), np.concatenate(r[2])), uv=np.concatenate(r[3]))
    def save(self, path, head):
        bin_, meta = b'', {}
        for n, g in self.g.items():
            e = {'count': int(len(g['p'])), 'tris': int(len(g['i']))}
            for k, t in (('p', 'f4'), ('n', 'f4'), ('uv', 'f4'), ('c', 'f4'), ('si', 'u2'), ('sw', 'f4'), ('i', 'u4')):
                b = np.ascontiguousarray(g[k], t).tobytes(); b += b'\0' * (-len(b) % 4); e[k] = [len(bin_), len(b)]; bin_ += b
            e['m'] = {}
            for k, d in g['m'].items():
                b = np.ascontiguousarray(d, 'f4').tobytes(); e['m'][k] = [len(bin_), len(b)]; bin_ += b
            meta[n] = e
        open(path + '.bin', 'wb').write(bin_); json.dump({**head, 'groups': meta}, open(path + '.json', 'w')); return len(bin_)


def tube(path, ra, rb, seg=12, up=np.array([0, 1., 0]), close=False):   # sweep an ellipse (ra across, rb along up) along a path
    path = np.asarray(path); n = len(path); d = unit(np.gradient(path, axis=0)) if not close else unit(np.roll(path, -1, 0) - np.roll(path, 1, 0)); s = unit(np.cross(d, up)); u = np.cross(s, d); a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    P = np.concatenate([path[i] + np.outer(np.cos(a) * np.broadcast_to(ra, n)[i], s[i]) + np.outer(np.sin(a) * np.broadcast_to(rb, n)[i], u[i]) for i in range(n)]); m = n if close else n - 1
    F = np.array([[i * seg + j, i * seg + (j + 1) % seg, ((i + 1) % n) * seg + (j + 1) % seg, ((i + 1) % n) * seg + j] for i in range(m) for j in range(seg)]); return P, F


def person(B, name, S):
    V = B.V.copy()
    for k, w in {**S['base'], **S['shape']}.items():
        for t in ([k[3:].format(s) for s in 'lr'] if k.startswith('lr:') else [k]): V = V + w * B.target(t)
    J = {k: V[v].mean(0) for k, v in B.sk['joints'].items()}; body = np.unique(B.F['body']); y0 = V[body, 1].min()
    V = (V - [0, y0, 0]) * .1; joint = lambda b: (J[b + '____head'] - [0, y0, 0]) * .1
    R = {b: joint(HEAD_OF[b[:-1]] + '.' + b[-1] if b[:-1] in HEAD_OF and b[-1] in 'LR' else HEAD_OF[b]) for b in BONES}
    W, O, bi = B.W, Out(), {b: i for i, b in enumerate(BONES)}
    eyeL, eyeR = (V[np.unique(B.F[f'helper-{s}-eye'])].mean(0) for s in 'lr'); eR = np.ptp(V[np.unique(B.F['helper-l-eye'])], axis=0).max() / 2; yE = eyeL[1]; head = V[body][W[body, bi['head']] > .6]; zF, zB = head[:, 2].max(), head[:, 2].min(); zC = (zF + zB) / 2 - .01; top = head[:, 1].max()
    lips = B.region('mouth/mouth-*lip-volume*'); ears = np.maximum(B.region('ears/l-ear-trans-up'), B.region('ears/r-ear-trans-up'))

    # ---------------------------------------------------------------- expressions
    E = 'expression/units/caucasian/'; mo = {'blink': [('eye-left-closure', 1), ('eye-right-closure', 1)], 'wide': [('eye-left-opened-up', 1), ('eye-right-opened-up', 1)], 'down': [('eyebrows-left-down', 1), ('eyebrows-right-down', 1)],
        'up': [('eyebrows-left-up', 1), ('eyebrows-right-up', 1)], 'inner': [('eyebrows-left-inner-up', 1), ('eyebrows-right-inner-up', 1)], 'open': [('mouth-open', 1)], 'smile': [('mouth-corner-puller', 1)], 'ooh': [('mouth-pursing', 1)], 'press': [('mouth-compression', 1)], 'snarl': [('mouth-retraction', .7), ('nose-left-elevation', .6), ('nose-right-elevation', .6)]}
    morph = {k: sum(w * B.target(E + t) for t, w in l) * .1 for k, l in mo.items()}
    pick = lambda u: {k: d[u] for k, d in morph.items()}

    # ---------------------------------------------------------------- painted face: one picture straight from the front
    TS = 1024; x0, y0t, sc = -.14, top + .03, TS / .30; px = lambda x, y: ((np.asarray(x) - x0 - 0) * sc, (y0t - np.asarray(y)) * sc)
    skin = np.array(S['skin'], float); hc = np.array(S['hairc'], float); im = Image.new('RGB', (TS, TS), S['skin']); FB = B.F['body']; An = neighbours(FB, len(V)); Nb = normals(V, FB)
    cav = np.einsum('ij,ij->i', An @ V - V, Nb); cav = An @ cav; dark = np.clip(1 - np.clip(cav, -.0004, .0011) * 170, .80, 1.07)                     # creases dark, edges light
    front = (Nb[FB].mean(1)[:, 2] > -.05) & (W[FB].mean(1)[:, bi['head']] + W[FB].mean(1)[:, bi['neck']] > .5); dr = ImageDraw.Draw(im)
    for f in FB[front]:
        c = V[f].mean(0); q = skin * dark[f].mean(); r = .5 * np.exp(-((abs(c[0]) - .042) ** 2 + (c[1] - yE + .045) ** 2) / .0007) + .6 * np.exp(-(c[0] ** 2 + (c[1] - yE + .043) ** 2) / .00022); q = q * (1 - r * np.array([-.05, .13, .13]))
        q = q * (1 - .20 * np.exp(-((abs(c[0]) - eyeL[0]) ** 2 / .0004 + (c[1] - yE) ** 2 / .00016))); l = lips[f].mean()
        if l > .18: q = q * (1 - min(1, l * 1.6) * np.array([.10, .36, .32]))
        dr.polygon(list(zip(*px(V[f, 0], V[f, 1]))), fill=tuple(int(np.clip(v, 0, 255)) for v in q))
    im = im.filter(ImageFilter.GaussianBlur(3.2)); lay = Image.new('L', (TS, TS), 0); rng = np.random.default_rng(3)
    mouth = V[lips > .4].mean(0); chin = V[body][(abs(V[body, 0]) < .01) & (V[body, 2] > zC) & (W[body, bi['head']] > .5)][:, 1].min()

    def hairs(region, dens, ln, wd, dirf, alpha=255):   # short strokes where region(x, y) says so
        d = ImageDraw.Draw(lay)
        for _ in range(int(dens)):
            x, y = rng.uniform(-.1, .1), rng.uniform(chin - .03, yE + .06)
            if rng.random() < region(x, y): a = dirf(x, y) + rng.normal(0, .25); p, q = px(x, y), px(x + ln * np.cos(a), y + ln * np.sin(a)); d.line([p, q], fill=int(alpha * rng.uniform(.6, 1)), width=wd)
    ax = eyeL[0]; bt = S.get('brow', 1) * .0036
    def brow(x, y):
        t = (abs(x) - ax + .019) / .043; c = yE + .0200 + .0050 * np.sin(np.clip(t, 0, 1) * 2.4) - .004 * max(0, t - .6); th = bt * (1 - .55 * np.clip(t, 0, 1) ** 2); return float(0 < t < 1 and abs(y - c) < th)
    hairs(brow, 60000, .007, 2, lambda x, y: (0.35 if x > 0 else np.pi - .35)); blay = lay.filter(ImageFilter.GaussianBlur(1.1)); im.paste(tuple(int(v) for v in S.get('browc', S['hairc'])), (0, 0), blay); lay.paste(0, (0, 0, TS, TS))
    st = S.get('stubble', 0)
    if st:
        def beard(x, y):
            u = abs(x) / .072; up = mouth[1] + .012 + .05 * max(0, u - .55) ** 1.0 * 2; ok = chin - .012 < y < up and np.hypot(x / .026, (y - mouth[1]) / .010) > 1; return st * ok * np.clip((up - y) / .012, 0, 1)
        hairs(beard, 90000, .0025, 1, lambda x, y: -1.57, 200); im.paste(tuple(int(v * .8) for v in S.get('browc', S['hairc'])), (0, 0), lay.filter(ImageFilter.GaussianBlur(1.6))); lay.paste(0, (0, 0, TS, TS))
    if S.get('moustache'):
        def mo_(x, y): c = mouth[1] + .0125 - .10 * abs(x) ** 1.0 * .5; return float(abs(x) < .029 and abs(y - c) < .0052 * (1 - (abs(x) / .031) ** 3))
        hairs(mo_, 90000, .007, 2, lambda x, y: (-.5 if x > 0 else np.pi + .5)); im.paste(tuple(int(v) for v in S['hairc']), (0, 0), lay.filter(ImageFilter.GaussianBlur(1))); lay.paste(0, (0, 0, TS, TS))
    # hairline: where the hair starts, as a height over the depth of the head
    ha = {'crown': (.20, .040, .002, -.03, -.075), 'slick': (.080, .056, -.004, -.030, -.080)}.get(S['hair'], (.074, .050, .004, -.028, -.078)); lo, hi = zC - .10, zF
    line = lambda z: np.interp((z - zC) / (hi - zC), [-1, -.4, 0, .42, .9], ha[::-1]) + yE
    fuzz = np.clip((V[:, 1] - line(V[:, 2]) + .012) / .012, 0, 1) * (ears < .75) * (W[:, bi['head']] > .5)          # shaved shade under the hair
    uvS = np.stack([(V[:, 0] - x0) * sc / TS, 1 - (y0t - V[:, 1]) * sc / TS], 1); flat = (W[:, bi['head']] + W[:, bi['neck']] < .5) | (Nb[:, 2] < -.12); uvS[flat] = [.985, .985]
    ImageDraw.Draw(im).rectangle([TS - 40, 0, TS, 40], fill=S['skin']); im = im.resize((512, 512), Image.LANCZOS); im.save(os.path.join(ROOT, 'engine/humans', name + '.png'))
    col = np.repeat(np.where(flat, dark, 1)[:, None], 3, 1); side = np.clip((.02 - Nb[:, 2]) * 3, 0, 1); col = col * (1 - fuzz[:, None] * .82 * (1 - hc / 255 * 1.0)) if S['hair'] != 'crown' else col * (1 - (fuzz * np.clip((yE + .080 - V[:, 1]) / .02, 0, 1) * np.clip((zC + .055 - V[:, 2]) / .02, 0, 1))[:, None] * np.array([.30, .22, .12]))

    # ---------------------------------------------------------------- skin: head, neck and the top of the chest, hands
    d = lambda F_, *b: W[F_][:, :, [bi[x] for x in b]].sum(2).mean(1); neckY = R['neck'][1]
    keep = (d(FB, 'head', 'neck') > .3) | ((V[FB][:, :, 1].mean(1) > neckY - .085) & (d(FB, 'chest', 'clavL', 'clavR') > .3) & (abs(V[FB][:, :, 0]).mean(1) < .13)) | (d(FB, 'handL', 'fingAL', 'fingBL', 'handR', 'fingAR', 'fingBR') > .35)
    u, F = np.unique(FB[keep], return_inverse=True); O.add('skin', V[u], F.reshape(-1, 4), W[u], uv=uvS[u], col=col[u], N=Nb[u], morph=pick(u))
    for g, src in (('teeth', ['helper-upper-teeth']), ('tongue', ['helper-tongue']), ('lash', ['helper-l-eyelashes-2', 'helper-r-eyelashes-2'])):
        q = np.concatenate([B.F[s] for s in src]); u, F = np.unique(q, return_inverse=True); O.add(g, V[u] - ([0, 0, .0075] if g != 'lash' else [0, 0, 0]), F.reshape(-1, 4), W[u], morph=pick(u))
    q = np.concatenate([B.F['helper-l-eye'], B.F['helper-r-eye']]); u, F = np.unique(q, return_inverse=True); P = V[u]; c = np.where(P[:, :1] > 0, eyeL, eyeR); O.add('eyes', P, F.reshape(-1, 4), W[u], uv=.5 + (P - c)[:, :2] / (2.15 * eR), N=unit(P - c))

    # ---------------------------------------------------------------- hair: the scalp pushed out, plus clumps for curls
    top_ = np.full(len(V), 9.) if S['hair'] != 'crown' else yE + .074 + .030 * np.clip((zC - V[:, 2]) / .08, 0, 1); F = FB[(fuzz[FB].mean(1) > .55) & (V[FB][:, :, 1].mean(1) > line(V[FB][:, :, 2].mean(1))) & (V[FB][:, :, 1].mean(1) < top_[FB].mean(1))]; P, F, Wh, Nh = compact(V, F, W, Nb); tt = np.clip((P[:, 1] - yE - .02) / .09, 0, 1); fr = np.clip((P[:, 2] - zC) / (zF - zC), 0, 1)
    edge = np.clip((P[:, 1] - line(P[:, 2])) / .02, 0, 1); st_ = S['hair']
    if st_ == 'curls': th = (.004 + .030 * tt) * edge + .011 * tt * blur_noise(P, 170, 1); P2 = P + Nh * th[:, None]
    elif st_ == 'slick': th = (.003 + .017 * tt + .016 * tt * fr) * edge + .0034 * tt * np.sin(P[:, 0] * 330 + 8 * P[:, 2]) + .0016 * np.sin(P[:, 0] * 900) * tt; P2 = P + Nh * th[:, None] + np.outer(tt * edge * .014, [0, .7, -1])
    else: th = .0060 * edge * np.clip((yE + .085 - P[:, 1]) / .03, .1, 1) + .0012 * blur_noise(P, 260, 4); P2 = P + Nh * th[:, None]
    parts = [(P2, F, Wh, np.stack([np.where(tt > .35, P[:, 0], P[:, 1]) * 11 + .5, P[:, 2] * 4], 1))]
    if st_ == 'curls':
        r = np.random.default_rng(5); cand = np.where(tt > .22)[0]; w1 = np.zeros(len(BONES)); w1[bi['head']] = 1
        a, b = np.meshgrid(np.linspace(0, np.pi, 6), np.linspace(0, 2 * np.pi, 8, endpoint=False), indexing='ij'); sp = np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], -1).reshape(-1, 3); sf = np.array([[i * 8 + j, (i + 1) * 8 + j, (i + 1) * 8 + (j + 1) % 8, i * 8 + (j + 1) % 8] for i in range(5) for j in range(8)])
        chosen = []
        for i in r.permutation(cand):
            if len(chosen) < 210 and all(np.sum((P[i] - P[j]) ** 2) > .0125 ** 2 for j in chosen): chosen.append(i)
        for i in chosen: k = r.uniform(.010, .0155); parts.append((P2[i] + Nh[i] * .002 + sp * k * r.uniform(.8, 1.2, 3), sf, np.tile(w1, (len(sp), 1)), np.tile([r.uniform(), r.uniform()], (len(sp), 1)) + sp[:, :2] * .15))
    O.merge('hair', parts)

    # ---------------------------------------------------------------- clothes: from the tights around the body
    TF = B.F['helper-tights']; P, F, WT = compact(V, TF, W); P, F, WT = subdivide(P, F, WT); A = neighbours(F, len(P)); P = smooth(P, A, 3)
    arm = lambda w: w[:, [bi[x + s] for s in 'LR' for x in ('arm', 'fore', 'hand')]].sum(1); leg = lambda w: w[:, [bi[x + s] for s in 'LR' for x in ('thigh', 'shin', 'foot')]].sum(1)
    crotch = P[(abs(P[:, 0]) < .012) & (P[:, 1] < R['hips'][1])][:, 1].min(); wrist = {s: R['hand' + s] for s in 'LR'}; elbow = {s: R['fore' + s] for s in 'LR'}; sh = {s: R['arm' + s] for s in 'LR'}; pit = min(sh['L'][1], sh['R'][1]) - .13

    def along(Q):                                    # 0 at the shoulder, 1 at the wrist, nearest arm
        s = np.where(Q[:, 0] > 0, 0, 1); a, b, w = (np.array([x['L'], x['R']])[s] for x in (sh, elbow, wrist)); la = np.linalg.norm(b - a, axis=1); lb = np.linalg.norm(w - b, axis=1); t1 = np.einsum('ij,ij->i', Q - a, unit(b - a)); t2 = np.einsum('ij,ij->i', Q - b, unit(w - b)); return np.where(t2 > 0, la + t2, np.minimum(t1, la)) / (la + lb), np.where(t2 > 0, np.linalg.norm(Q - b - t2[:, None] * unit(w - b), axis=1), 0)

    def coat(low, body_off, arm_off, box, hem, cuff, wr, sleeve=1.0, neck=.0, wrist_off=.012, close=False):   # close: lies flat around the neck (for a neckband)
        tb = P[F]; yb = tb[:, :, 1].mean(1); ar = arm(WT); k = ((yb > low) & (yb < neckY + .012 + neck)) | (ar[F].mean(1) > .5); s, _ = along(P); k &= ~((ar[F].mean(1) > .5) & (s[F].mean(1) > (.985 if sleeve >= 1 else sleeve)))
        Q, G, w = compact(P, F[k], WT); a = arm(w); A2 = neighbours(G, len(Q)); Q = smooth(Q, A2, 14, .5, 1 - .6 * np.clip(a * 1.5, 0, 1)); s, _ = along(Q); n = normals(Q, G); t = np.clip((Q[:, 1] - low) / (pit - low), 0, 1); torso = np.clip(1 - a * 1.6, 0, 1)
        off = torso * body_off + (1 - torso) * arm_off * (1 + .35 * np.sin(np.clip(s, 0, 1) * np.pi)); off = off + (torso * hem * np.exp(-((Q[:, 1] - low - .065) / .035) ** 2) - torso * hem * .9 * (Q[:, 1] < low + .045) + (1 - torso) * cuff * np.exp(-((s - .84) / .05) ** 2) )
        wk = np.clip((s - .865) / .05, 0, 1) * (1 - torso); off = off * (1 - wk) + wrist_off * wk; L_ = [bi[x + y] for y in 'LR' for x in ('thigh', 'shin', 'foot')]; w = w.copy(); w[:, bi['hips']] += w[:, L_].sum(1); w[:, L_] = 0          # the hem hangs on the hips, it does not bend with the legs
        fold = (1 - torso) * wr * (np.exp(-((s - .53) / .13) ** 2) + .8 * np.exp(-((s - .82) / .07) ** 2)) * np.sin(s * 120 + 2.2 * np.sin(np.arctan2(Q[:, 2] - .0, Q[:, 1]) * 40)) + torso * wr * (1.1 * np.exp(-((Q[:, 1] - low - .10) / .05) ** 2) * np.sin(Q[:, 1] * 210 + 9 * Q[:, 0] * np.sign(Q[:, 2]) + 3 * np.sin(Q[:, 0] * 25)) + .8 * blur_noise(Q, 16, 9))
        if close: d_ = np.hypot(Q[:, 0] * .8, Q[:, 2] - R['neck'][2] - .01); tp = np.clip((d_ - .066) / .085, 0, 1); tp = tp * tp * (3 - 2 * tp); tp = np.where(Q[:, 1] > neckY - .10, np.maximum(tp, np.clip((neckY - .055 - Q[:, 1]) / .045, 0, 1)), 1); off = off * tp + .004 * (1 - tp); fold = fold * tp
        Q = Q + n * (off + fold)[:, None]; hw = np.abs(Q[(torso > .8) & (Q[:, 1] > pit - .05) & (Q[:, 1] < pit + .02)][:, 0]).max(); m = torso * box * np.clip((pit + .02 - Q[:, 1]) / .06, 0, 1)
        for lo_ in np.arange(low - .01, pit + .03, .012):                 # straight sides instead of a waist
            i = (Q[:, 1] >= lo_) & (Q[:, 1] < lo_ + .012) & (torso > .5)
            if i.sum() > 4: r = hw / np.abs(Q[i, 0]).max(); Q[i, 0] *= 1 + (max(r, 1) - 1) * m[i]
        Q = smooth(Q, A2, 3, .5); col = np.clip(1 + (fold - A2 @ fold) * 55 - np.clip(np.einsum('ij,ij->i', A2 @ Q - Q, normals(Q, G)) * 90, -.1, .3), .55, 1.12); rib = (torso * (Q[:, 1] < low + .042) + (1 - torso) * (s > .905)) > .5; return Q, G, w, np.repeat((col * np.where(rib, .9, 1))[:, None], 3, 1), rib

    def frontUV(Q, G):                               # front of the chest: left half of the picture, everything else: plain cloth on the right half
        n = normals(Q, G); fz = n[:, 2] > .0; bx = .30; u = np.where(fz, .25 + Q[:, 0] / bx * .235, .75 + ((np.where(np.abs(n[:, 0]) > .7, Q[:, 2], Q[:, 0])) * 1.7 % 1) * .0 + np.clip(np.where(np.abs(n[:, 0]) > .7, Q[:, 2], Q[:, 0]) / .8, -.23, .23)); return np.stack([np.clip(u, 0, 1), np.clip((Q[:, 1] - (crotch - .16)) / (neckY + .06 - crotch + .16), 0, 1)], 1)

    def split(Q, G, w, c):                           # no triangle may mix front picture and plain cloth
        n = normals(Q, G); fz = (n[G][:, :, 2].mean(1) > .02) & (arm(w)[G].mean(1) < .5); a, b = G[fz], G[~fz]; m = len(Q); G2 = np.concatenate([a, b + m]); Q2, w2, c2, n2 = (np.concatenate([x, x]) for x in (Q, w, c, n)); v = np.clip((Q2[:, 1] - (crotch - .16)) / (neckY + .06 - crotch + .16), 0, 1)
        u = np.concatenate([.25 + np.clip(Q[:, 0] / .30, -1, 1) * .235, .75 + np.clip(np.where(np.abs(n[:, 0]) > .7, Q[:, 2], Q[:, 0]) / .8, -.23, .23)]); return Q2, G2, w2, c2, n2, np.stack([u, v], 1)

    def funnel(Q, w, top, r1, dip=.016, n=9):        # neckband or high collar: starts on the cloth around the neck, closes to the neck, goes up to `top`
        nz = R['neck'][2] + .010; a = np.linspace(0, 2 * np.pi, 56, endpoint=False); ft_ = (1 - np.cos(a)) / 2; an = np.arctan2(Q[:, 0], -(Q[:, 2] - nz)); rad = np.hypot(Q[:, 0], Q[:, 2] - nz); y0 = neckY - .016 - dip * ft_; rows = []
        body = (arm(w) < .3) & (Q[:, 1] > neckY - .12); hug = lambda y: np.array([np.percentile(np.append(rad[k_], .070), 88) if (k_ := body & (np.abs(np.angle(np.exp(1j * (an - x)))) < .16) & (np.abs(Q[:, 1] - yy) < .009)).any() else .078 for x, yy in zip(a, y)]); sm = lambda v: np.convolve(np.r_[v[-4:], v, v[:4]], np.ones(9) / 9, 'valid')
        for t in np.linspace(0, 1, n): y = y0 + (neckY + .012 - .010 * ft_ - y0) * t; rows.append((np.maximum(sm(hug(y)) * (1 - t ** 2) + r1 * t ** 2, r1) + .009 * min(1, t * 5) - .003, y))
        for t in np.linspace(0, 1, 6)[1:] if top > .013 else []: rows.append((np.full(56, r1 + .006 + .002 * t), rows[n - 1][1] + (top - .012) * t))
        rows.append((rows[-1][0] - .006, rows[-1][1] + .0015)); rows.append((rows[-1][0] - .001, rows[-1][1] - .020)); p = np.concatenate([np.stack([np.sin(a) * r, y, nz - np.cos(a) * r], 1) for r, y in rows]); m = len(rows)
        f = np.array([[i * 56 + k, (i + 1) * 56 + k, (i + 1) * 56 + (k + 1) % 56, i * 56 + (k + 1) % 56] for i in range(m - 1) for k in range(56)]); w_ = np.zeros((len(p), len(BONES))); t = np.clip((p[:, 1] - neckY + .03) / .06, 0, 1) * .5; w_[:, bi['chest']] = 1 - t; w_[:, bi['neck']] = t; return p, f, w_, np.stack([np.tile(a / 6.2832 * 6, m), p[:, 1] * 6], 1)

    def decal(on, name_, ctr, nrm, up, wh, lift=.0022):  # logo: the cloth under a small window, lifted a little
        Q, G, w = on; nrm, up = unit(np.array(nrm, float)), np.array(up, float); r = unit(np.cross(up, nrm)); up = np.cross(nrm, r); n = normals(Q, G); q = Q - ctr; u, v, dz = q @ r / wh[0] + .5, q @ up / wh[1] + .5, q @ nrm; k = ((u[G] > -.35).all(1) & (u[G] < 1.35).all(1) & (v[G] > -.35).all(1) & (v[G] < 1.35).all(1) & (n[G].mean(1) @ nrm > .15) & (np.abs(dz[G]).max(1) < .12))
        if not k.any(): raise SystemExit(f'{name}: decal {name_} misses the cloth')
        a, H, wd, nd, uv = compact(Q, G[k], w, n, np.stack([u, v], 1)); a, H, wd, nd, uv = subdivide(a, H, wd, nd, uv); O.add(name_, a + nd * lift, H, wd, uv=uv, N=unit(nd))

    # bare arms, only shown under short sleeves
    sv, _ = along(V); av = arm(W); k = (av[FB].mean(1) > .5) & (sv[FB].mean(1) > .28) & ~keep; u_, F_ = np.unique(FB[k], return_inverse=True); O.add('arms', V[u_], F_.reshape(-1, 4), W[u_], uv=uvS[u_], col=col[u_], N=Nb[u_])

    # zipper: boxy, ends on the hip, hood lies on the back
    low = crotch + .035; Q, G, w, c, _ = coat(low, .058, .037, 1.0, .024, .016, .0095, wrist_off=.0055); Q2, G2, w2, c2, n2, uv = split(Q, G, w, c); O.add('zipper', Q2, G2, w2, uv=uv, col=c2, N=n2); fz = lambda x, y: Q[np.argmin((Q[:, 0] - x) ** 2 + (Q[:, 1] - y) ** 2 + 9 * (normals(Q, G)[:, 2] < .2))]
    cx, cy = .088, pit + .045; decal((Q, G, w), 'zipper_p', fz(cx, cy), [.12, 0, 1], [0, 1, 0], (.118, .0545)); mid = (sh['R'] * .5 + elbow['R'] * .5) * .55 + wrist['R'] * .45; ad = unit(sh['R'] - wrist['R']); nn = unit(np.array([-.55, .45, .75])); nn = unit(nn - ad * (nn @ ad)); decal((Q, G, w), 'zipper_script', mid + nn * .05, nn, np.cross(nn, ad), (.36, .096))
    ys = np.linspace(low + .003, neckY - .045, 40); zz = np.array([np.max(Q[(abs(Q[:, 0]) < .02) & (abs(Q[:, 1] - y) < .02)][:, 2]) for y in ys]); zz = np.convolve(np.pad(zz, 3, 'edge'), np.ones(7) / 7, 'valid'); hw_ = .0065; p = np.concatenate([np.stack([np.full(40, s * hw_), ys, zz + .002], 1) for s in (-1, 1)]); f = np.array([[i, 40 + i, 41 + i, i + 1] for i in range(39)]); wz = np.zeros((80, len(BONES))); t = np.clip((np.tile(ys, 2) - R['spine'][1]) / (R['chest'][1] - R['spine'][1]), 0, 1); wz[:, bi['chest']] = t; wz[:, bi['spine']] = (1 - t) * .7; wz[:, bi['hips']] = (1 - t) * .3; O.add('zipper_zip', p, f, wz, uv=np.stack([np.repeat([0, 1], 40), np.tile(ys * 30, 2)], 1), N=np.tile([0, 0, 1.], (80, 1)))
    a = np.linspace(-2.80, 2.80, 44); nz = R['neck'][2] + .012; bk = ((1 + np.cos(a / 2.80 * np.pi)) / 2) ** .8                                # bk: 1 behind the neck, 0 at the zip
    an = np.arctan2(Q[:, 0], -(Q[:, 2] - nz)); rad = np.hypot(Q[:, 0], Q[:, 2] - nz); near = (Q[:, 1] > neckY - .060) & (arm(w) < .3); rr = np.array([np.percentile(rad[near & (np.abs(np.angle(np.exp(1j * (an - x)))) < .22) & (Q[:, 1] > neckY - .045)], 45) for x in a]); rr = np.convolve(np.pad(rr, 4, 'edge'), np.ones(9) / 9, 'valid')
    ring = np.stack([np.sin(a) * (rr + .004), neckY - .012 + .026 * bk - .022 * (1 - bk) ** 2, nz - np.cos(a) * (rr + .004 + .016 * bk)], 1); p, f = tube(ring, .015 + .026 * bk ** 1.4, .030 + .022 * bk ** 1.3, 14); p = p + normals(p, f) * (.0045 * blur_noise(p, 34, 12))[:, None]; wh = np.zeros((len(p), len(BONES))); wh[:, bi['chest']] = .85; wh[:, bi['neck']] = .15
    hp = np.stack([np.sin(np.linspace(-1.25, 1.25, 22)) * .135, np.linspace(0, 0, 22) + neckY - .030 - .060 * np.cos(np.linspace(-1.25, 1.25, 22)), nz - .140 - .040 * np.cos(np.linspace(-1.25, 1.25, 22))], 1); p2, f2 = tube(hp, .020 + .018 * np.cos(np.linspace(-1.3, 1.3, 22)), .035 + .045 * np.cos(np.linspace(-1.3, 1.3, 22)), 12); wh2 = np.zeros((len(p2), len(BONES))); wh2[:, bi['chest']] = 1
    O.merge('hood', [(p, f, wh, np.tile([.75, .5], (len(p), 1))), (p2, f2, wh2, np.tile([.75, .5], (len(p2), 1)))])

    # tee under open jackets and on its own
    Q, G, w, c, _ = coat(crotch + .0, .020, .016, .8, .0, .0, .003, sleeve=.40); Q2, G2, w2, c2, n2, uv = split(Q, G, w, c); O.add('tee', Q2, G2, w2, uv=uv, col=c2, N=n2); k = (np.abs(Q[G][:, :, 0]).mean(1) < .105) & (Q[G][:, :, 1].mean(1) > crotch - .01) & (arm(w)[G].mean(1) < .3); a_, H_, wu = compact(Q, G[k], w); O.add('under', a_, H_, wu)
    ft = lambda x, y: Q[np.argmin((Q[:, 0] - x) ** 2 + (Q[:, 1] - y) ** 2 + 9 * (normals(Q, G)[:, 2] < .2))]; O.merge('neckband', [funnel(Q, w, .0, .072, .010)]); decal((Q, G, w), 'tee_p', ft(0, pit + .012), [0, 0, 1], [0, 1, 0], (.29, .134))
    # waffle long sleeve: boxy, straight hem without rib, small P on the chest
    Q, G, w, c, _ = coat(crotch + .005, .042, .026, 1.0, .0, .012, .0065, wrist_off=.0055, close=True); Q2, G2, w2, c2, n2, uv = split(Q, G, w, c); O.add('long', Q2, G2, w2, uv=uv, col=c2, N=n2); decal((Q, G, w), 'long_p', ft(.088, pit + .045), [.12, 0, 1], [0, 1, 0], (.104, .048)); O.merge('band_long', [funnel(Q, w, .0, .074)])
    # quarter zip: like the zipper, but closed at the neck, plus the high collar `stand`; panel and short zip are painted (frontQuarter in human.js)
    Q, G, w, c, _ = coat(low, .054, .034, 1.0, .024, .016, .0085, wrist_off=.0055, close=True); Q2, G2, w2, c2, n2, uv = split(Q, G, w, c); O.add('quarter', Q2, G2, w2, uv=uv, col=c2, N=n2); decal((Q, G, w), 'quarter_p', ft(.098, pit + .040), [.12, 0, 1], [0, 1, 0], (.112, .052)); O.merge('stand', [funnel(Q, w, .050, .075, .020)])
    # suit jacket / leather jacket: longer, padded shoulders, the picture on the front shows lapels, shirt and tie
    for nm, lw, bo, wr_ in (('suit', crotch - .055, .026, .0030), ('leather', crotch + .02, .034, .0065)):
        Q, G, w, c, _ = coat(lw, bo, .017, .55 if nm == 'suit' else .85, .0, .0, wr_); s, _ = along(Q); Q[:, 1] += (.016 if nm == 'suit' else .006) * np.exp(-((s - .02) / .12) ** 2) * (Q[:, 1] > pit + .05); Q2, G2, w2, c2, n2, uv = split(Q, G, w, c); O.add(nm, Q2, G2, w2, uv=uv, col=c2, N=n2)
    a = np.linspace(-2.95, 2.95, 30); bk = (1 + np.cos(a)) / 2; ring = np.stack([np.sin(a) * .074, neckY - .012 + .034 * bk - .030 * (1 - bk), R['neck'][2] + .014 - np.cos(a) * .074 + .006 * (1 - bk)], 1); p, f = tube(ring, .0075, .021, 8); wc = np.zeros((len(p), len(BONES))); wc[:, bi['neck']] = .55; wc[:, bi['chest']] = .45; O.add('collar', p, f, wc)
    a = np.linspace(0, 2 * np.pi, 56, endpoint=False); fb = (1 + np.cos(a)) / 2; ch = np.stack([np.sin(a) * (.066 + .010 * fb), neckY + .012 - .105 * fb ** 1.6, R['neck'][2] + .006 + np.cos(a) * (.078 + .022 * fb)], 1); QQ = O.g['tee']['p']; ch[:, 2] = [max(z, QQ[(abs(QQ[:, 0] - x) < .02) & (abs(QQ[:, 1] - y) < .02)][:, 2].max(initial=-9) + .006) if f_ > .35 else z for (x, y, z), f_ in zip(ch, fb)]
    cp = [];  wk = np.zeros(len(BONES)); wk[bi['chest']] = .9; wk[bi['neck']] = .1
    for i in range(56): p, f = tube(ch[i] + np.array([[np.cos(t) * .0052 * (i % 2), np.sin(t) * .0062, np.cos(t) * .0052 * (1 - i % 2)] for t in np.linspace(0, 6.283, 7)[:-1]]), .0016, .0016, 4, close=True); cp.append((p, f, np.tile(wk, (len(p), 1)), np.zeros((len(p), 2))))
    O.merge('chain', cp)

    def pants(off0, barrel, hemy, hemw, wr_):
        k = (P[F][:, :, 1].mean(1) < crotch + .13) & (arm(WT)[F].mean(1) < .3) & (P[F][:, :, 1].mean(1) > hemy); Q, G, w = compact(P, F[k], WT); A2 = neighbours(G, len(Q)); Q = smooth(Q, A2, 16, .5); n = normals(Q, G); n[:, 1] *= .3; n = unit(n); t = np.clip((crotch - Q[:, 1]) / (crotch - hemy), 0, 1); hips_ = np.clip((Q[:, 1] - crotch) / .05, 0, 1); inner = np.clip(1 - np.abs(Q[:, 0]) / .03, 0, 1) * (t < .12)
        off = off0 * (1 - .5 * hips_) + barrel * np.sin(np.pi * np.clip(t * .82 + .12, 0, 1)) + hemw * np.clip((t - .72) / .28, 0, 1); fold = wr_ * (np.exp(-((t - .92) / .10) ** 2) * 1.5 + .8 * np.exp(-((t - .47) / .10) ** 2) + .7 * np.exp(-((t - .03) / .06) ** 2)) * np.sin(Q[:, 1] * 170 + 2.5 * np.sin(np.arctan2(Q[:, 2], np.abs(Q[:, 0]) - .1) * 2)) + wr_ * .6 * blur_noise(Q, 13, 21)
        Q = Q + n * ((off + fold) * (1 - .55 * inner))[:, None]; Q[:, 0] = np.where(np.abs(Q[:, 0]) < .004, Q[:, 0], np.sign(Q[:, 0]) * np.maximum(np.abs(Q[:, 0]), .004 * (t > .05))); Q = smooth(Q, A2, 2); c = np.clip(1 + (fold - A2 @ fold) * 50, .6, 1.1); return Q, G, w, np.repeat(c[:, None], 3, 1)
    ankle = R['footL'][1]; Q, G, w, c = pants(.026, .044, ankle - .045, .024, .0075); O.add('jogger', Q, G, w, uv=np.stack([Q[:, 0] * 3, Q[:, 1] * 3], 1), col=c)
    fz = lambda x, y: Q[np.argmin((Q[:, 0] - x) ** 2 + (Q[:, 1] - y) ** 2 + 9 * (normals(Q, G)[:, 2] < .2))]; kn = R['shinL']; decal((Q, G, w), 'jogger_p', fz(R['thighL'][0] + .035, crotch - .045), [.15, 0, 1], [0, 1, 0], (.080, .037)); lx = R['shinR'][0] - .045; ly = (kn[1] + ankle) / 2 - .02; decal((Q, G, w), 'jogger_script', fz(lx, ly), [-.30, 0, 1], [-1, 0, 0], (.36, .096))
    Q, G, w, c = pants(.012, .004, ankle - .03, .008, .0026); O.add('trousers', Q, G, w, uv=np.stack([Q[:, 0] * 3, Q[:, 1] * 3], 1), col=c)

    # shoes: one low sneaker / dress shoe, a loft from heel to toe
    parts, sole = [], []
    for s in 'LR':
        fo = V[body][W[body, bi['foot' + s]] > .6]; xm, z0, z1 = fo[:, 0].mean(), fo[:, 2].min() - .012, fo[:, 2].max() + .016; L = z1 - z0; a = np.linspace(0, 2 * np.pi, 16, endpoint=False)
        for lst, H, wd, lw_ in ((parts, 1, 1, .018), (sole, 0, 1.06, 0)):
            rings = []
            for t in np.linspace(0, 1, 15):
                wx = .047 * wd * (1 - .16 * np.exp(-((t - .38) / .16) ** 2)) * np.clip(np.sin(np.pi * np.clip(t * .93 + .055, 0, 1)) * 2.1, 0, 1) ** .55; h = (np.interp(t, [0, .12, .3, .5, .75, .95, 1], [.075, .095, .10, .078, .056, .042, .030]) if H else .026); y = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .75; x = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .75; rings.append(np.stack([xm + x * wx + (.006 if s == 'L' else -.006) * (t - .5), lw_ + (y * .5 + .5) * (h - lw_), np.full(16, z0 + t * L)], 1))
            p = np.concatenate(rings + [r.mean(0)[None] for r in (rings[0], rings[-1])]); n_ = 15; f = [[i * 16 + j, i * 16 + (j + 1) % 16, (i + 1) * 16 + (j + 1) % 16, (i + 1) * 16 + j] for i in range(n_ - 1) for j in range(16)] + [[n_ * 16, (j + 1) % 16, j, j] for j in range(16)] + [[n_ * 16 + 1, (n_ - 1) * 16 + j, (n_ - 1) * 16 + (j + 1) % 16, (n_ - 1) * 16 + (j + 1) % 16] for j in range(16)]; ws = np.zeros((len(p), len(BONES))); ws[:, bi['foot' + s]] = 1; lst.append((p, np.array(f), ws, np.zeros((len(p), 2))))
    O.merge('shoes', parts); O.merge('soles', sole)
    size = O.save(os.path.join(ROOT, 'engine/humans', name), {'bones': BONES, 'parent': PARENT, 'rest': {b: [round(float(x), 5) for x in R[b]] for b in BONES}, 'height': round(float(top), 3), 'eye': [round(float(x), 4) for x in eyeL], 'eyeR': round(float(eR), 4), 'neckY': round(float(neckY), 4), 'look': {k: S[k] for k in ('skin', 'hairc', 'iris', 'lid') if k in S}})
    print(name, f'{top:.2f} m, {sum(len(g["i"]) for g in O.g.values())} triangles, {size / 1e6:.1f} MB')


if __name__ == '__main__':
    os.makedirs(os.path.join(ROOT, 'engine/humans'), exist_ok=True); B = Base(sys.argv[1])
    for n in sys.argv[2:] or PEOPLE: person(B, n, PEOPLE[n])
