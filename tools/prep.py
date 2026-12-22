"""Frames -> everything the renderer needs: a sharp 2x picture, a depth map, the faces.

    python3 tools/prep.py episodes/001          # all frames an episode uses (cached in work/prep)
    python3 tools/prep.py --split sheet.png episodes/002/frames name1 name2 ... name8

--split cuts a storyboard sheet (4 columns x 2 rows, black gutters) into its eight frames, left to right, top to bottom.
Models in assets/models: YuNet (faces), Real-ESRGAN general x4v3 (sharpness), Depth-Anything V2 small int8 (depth).
"""
import hashlib
import json
import os
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'work', 'prep')
_s = {}


def session(name):
    if name not in _s:
        import onnxruntime as ort
        p = os.path.join(ROOT, 'assets', 'models', name)
        _s[name] = ort.InferenceSession(p, providers=['CPUExecutionProvider'])
    return _s[name]


def find(name, ep_dir):
    for d in (os.path.join(ep_dir, 'frames'), os.path.join(ROOT, 'assets', 'library')):
        p = os.path.join(d, name + '.jpg')
        if os.path.exists(p):
            return p
    raise SystemExit(f'frame "{name}" is neither in {ep_dir}/frames nor in assets/library')


def upscale(im):
    """x4 network, back to x2: crisp edges without inventing a photo look. Tiled, so memory stays small."""
    s = session('realesr-general-x4v3.onnx')
    inp = s.get_inputs()[0].name
    H, W = im.shape[:2]
    out = np.zeros((H * 2, W * 2, 3), np.uint8)
    T, P = 256, 16
    for y in range(0, H, T):
        for x in range(0, W, T):
            y0, x0, y1, x1 = max(0, y - P), max(0, x - P), min(H, y + T + P), min(W, x + T + P)
            t = im[y0:y1, x0:x1, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
            r = s.run(None, {inp: t})[0][0].transpose(1, 2, 0)[..., ::-1]
            r = cv2.resize(np.clip(r * 255, 0, 255).astype(np.uint8), ((x1 - x0) * 2, (y1 - y0) * 2), interpolation=cv2.INTER_AREA)
            ye, xe = min(H, y + T), min(W, x + T)
            out[y * 2:ye * 2, x * 2:xe * 2] = r[(y - y0) * 2:(ye - y0) * 2, (x - x0) * 2:(xe - x0) * 2]
    big = cv2.resize(im, (W * 2, H * 2), interpolation=cv2.INTER_CUBIC)
    # the network drifts in colour from tile to tile: keep its detail, take every colour from the original
    f = out.astype(np.float32) - cv2.GaussianBlur(out, (0, 0), 6).astype(np.float32) + cv2.GaussianBlur(big, (0, 0), 6).astype(np.float32)
    return np.clip(0.75 * f + 0.25 * big, 0, 255).astype(np.uint8)


def depth(im):
    s = session('depth.onnx')
    H, W = im.shape[:2]
    w = 392; h = int(round(H / W * w / 14)) * 14
    t = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255
    t = ((t - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None].astype(np.float32)
    d = s.run(None, {s.get_inputs()[0].name: t})[0].squeeze()
    lo, hi = np.percentile(d, [2, 98])
    d = np.clip((d - lo) / (hi - lo + 1e-6), 0, 1).astype(np.float32)
    # near things grow a little: the stretch then happens in the background, not on a face
    d = cv2.dilate(d, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    return cv2.GaussianBlur(d, (0, 0), 3)


def faces(im):
    """[{x, y, w, h, eyes: [[x, y], [x, y]], nose, mouth: [[x, y], [x, y]]}] normalised to the frame, biggest first."""
    H, W = im.shape[:2]
    det = cv2.FaceDetectorYN.create(os.path.join(ROOT, 'assets', 'models', 'yunet.onnx'), '', (W, H), 0.6, 0.3, 50)
    _, f = det.detect(im)
    out = []
    for r in ([] if f is None else f):
        p = [[float(r[4 + 2 * i] / W), float(r[5 + 2 * i] / H)] for i in range(5)]
        out.append({'x': float(r[0] / W), 'y': float(r[1] / H), 'w': float(r[2] / W), 'h': float(r[3] / H),
                    'eyes': p[:2], 'nose': p[2], 'mouth': p[3:]})
    return sorted(out, key=lambda a: -a['w'] * a['h'])


def prep(path, wear=True):
    """picture (2x), depth, faces. `wear`: with the clothes put right, as episodes/NNN/wear.json says (tools/wear.py)."""
    raw = open(path, 'rb').read()
    key = os.path.join(CACHE, hashlib.sha1(raw + b'v5').hexdigest()[:16])
    if not os.path.exists(key + '.npz'):
        os.makedirs(CACHE, exist_ok=True)
        im = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
        np.savez(key + '.npz', im=upscale(im), d=depth(im), f=json.dumps(faces(im)))
    z = np.load(key + '.npz')
    im, name = z['im'], os.path.splitext(os.path.basename(path))[0]
    f = next((f for f in (os.path.join(os.path.dirname(path), d, 'wear.json') for d in ('..', '.')) if os.path.exists(f)), None)
    spec = json.load(open(f)).get(name) if wear and f else None
    if spec:
        import wear as W
        k2 = key + hashlib.sha1((json.dumps(spec) + open(W.__file__).read() + open(os.path.join(W.ART, 'colors.json')).read()).encode()).hexdigest()[:12] + '.png'
        if not os.path.exists(k2):
            cv2.imwrite(k2, W.dress(im, spec), [cv2.IMWRITE_PNG_COMPRESSION, 1])
        im = cv2.imread(k2)
    return im, z['d'], json.loads(str(z['f']))


def split(sheet, out, names):
    im = cv2.imread(sheet); H, W = im.shape[:2]; g = im.max(2).astype(float)

    def gutters(prof, n, L):
        res = []
        for k in range(1, n):
            c = L * k / n; a, b = int(c - 0.03 * L), int(c + 0.03 * L)
            i = np.where(prof[a:b] < 14)[0]
            res += [a + i.min(), a + i.max() + 1] if len(i) else [int(c) - 4, int(c) + 4]
        return [0, *res, L]
    X, Y = gutters(np.percentile(g, 90, axis=0), 4, W), gutters(np.percentile(g, 90, axis=1), 2, H)
    os.makedirs(out, exist_ok=True)
    for i, n in enumerate(names):
        r, c = divmod(i, 4)
        p = im[Y[2 * r] + 4:Y[2 * r + 1] - 4, X[2 * c] + 4:X[2 * c + 1] - 4]
        cv2.imwrite(os.path.join(out, n + '.jpg'), p, [cv2.IMWRITE_JPEG_QUALITY, 94]); print(n, p.shape[1], 'x', p.shape[0])


if __name__ == '__main__':
    if sys.argv[1] == '--split':
        split(sys.argv[2], sys.argv[3], sys.argv[4:])
    else:
        ep = json.load(open(os.path.join(sys.argv[1], 'episode.json')))
        for n in dict.fromkeys(c['f'] for b in ep['beats'] for c in b['cuts']):
            _, _, f = prep(find(n, sys.argv[1]))
            print(n, len(f), 'face(s)', [[round(q, 2) for q in (a['x'], a['y'], a['w'], a['h'])] for a in f[:3]])
