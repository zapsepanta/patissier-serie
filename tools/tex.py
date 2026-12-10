"""Turn Shopify flat-lay product photos (transparent PNG) into low-res PS1 textures.

    python3 -I tools/tex.py <out_dir> top <image_url_or_path> [--back]
    python3 -I tools/tex.py <out_dir> bottom <image_url_or_path> [--short]

Top   -> top_front.png 256x304, top_back.png, top_fab.png 32x32,
         sl_R_up.png / sl_R_lo.png / sl_L_up.png / sl_L_lo.png 96x160, top.json
Bottom-> bot_R_thigh.png / bot_R_shin.png / bot_L_thigh.png / bot_L_shin.png 128x224,
         bot_fab.png 32x32, bot.json

The flat lay faces the viewer, so the image's left sleeve/leg is the wearer's RIGHT.
--back : the photo shows the back of the garment (backprinted tees): the print goes on
         the back face and the front gets plain fabric.
"""
import io
import json
import os
import sys
import urllib.request

import numpy as np
from PIL import Image


def load(src):
    if src.startswith('http'):
        url = src + ('&' if '?' in src else '?') + 'width=900'
        data = urllib.request.urlopen(url, timeout=60).read()
        im = Image.open(io.BytesIO(data))
    else:
        im = Image.open(src)
    return im.convert('RGBA')


def mask_of(im):
    a = np.asarray(im)[..., 3]
    if (a < 250).mean() < 0.02:  # no transparency: treat near-background colour as empty
        rgb = np.asarray(im)[..., :3].astype(int)
        bg = np.median(np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]), axis=0)
        return np.abs(rgb - bg).sum(-1) > 40
    return a > 128


def fabric(im, m):
    rgb = np.asarray(im)[..., :3]
    return tuple(int(v) for v in np.median(rgb[m], axis=0))


def fill_bg(crop, colour):
    """Composite a crop on its fabric colour so transparent corners don't show."""
    bg = Image.new('RGBA', crop.size, colour + (255,))
    bg.alpha_composite(crop)
    return bg.convert('RGB')


def small(img, w, h):
    return img.resize((w, h), Image.LANCZOS)


def straighten(im, region, root):
    """Rotate the masked region so its long axis is vertical; return (cropped RGBA, length_px).
    The end nearest `region['root']` (shoulder/hip) ends up at the top."""
    ys, xs = np.nonzero(region)
    pts = np.stack([xs, ys], 1).astype(float)
    c = pts.mean(0)
    cov = np.cov((pts - c).T)
    w, v = np.linalg.eigh(cov)
    ax = v[:, np.argmax(w)]
    ang = np.degrees(np.arctan2(ax[0], ax[1]))  # angle from vertical
    cut = Image.fromarray(np.where(region[..., None], np.asarray(im), 0).astype(np.uint8), 'RGBA')
    rot = cut.rotate(-ang, resample=Image.BICUBIC, center=tuple(c), expand=False)
    a = np.asarray(rot)[..., 3] > 128
    ys2, xs2 = np.nonzero(a)
    box = (xs2.min(), ys2.min(), xs2.max() + 1, ys2.max() + 1)
    out = rot.crop(box)
    # keep the root (closest to garment centre) at the top
    rr = np.array(root, float) - c
    th = np.radians(ang)
    ry = rr[0] * np.sin(th) + rr[1] * np.cos(th)  # y of the root after rotation
    if ry > 0:
        out = out.rotate(180)
    return out, box[3] - box[1]


def top(im, out, back=False):
    m = mask_of(im)
    H, W = m.shape
    ys, xs = np.nonzero(m)
    x0b, x1b, y0b, y1b = xs.min(), xs.max(), ys.min(), ys.max()
    cov = m.sum(0)
    cx = (x0b + x1b) // 2
    thr = 0.62 * cov[cx - 20:cx + 20].mean()
    x0 = cx
    while x0 > x0b and cov[x0] >= thr:
        x0 -= 1
    x1 = cx
    while x1 < x1b and cov[x1] >= thr:
        x1 += 1
    inset = int(0.06 * (x1 - x0))
    tops = [np.nonzero(m[:, x])[0].min() for x in (x0 + inset, x1 - inset)]
    y0 = int(np.mean(tops))
    y1 = int(np.nonzero(m[:, cx])[0].max())
    tm = np.zeros_like(m)
    tm[y0:y1, x0:x1] = m[y0:y1, x0:x1]
    fab = fabric(im, tm)
    torso = fill_bg(im.crop((x0, y0, x1, y1)), fab)
    plain = Image.new('RGB', torso.size, fab)
    if back:
        front_img, back_img = plain, torso
        # keep the collar/neck shape on the plain front: copy the top band
        front_img.paste(torso.crop((0, 0, torso.width, int(torso.height * 0.07))), (0, 0))
    else:
        front_img, back_img = torso, plain
    small(front_img, 256, 304).save(f'{out}/top_front.png')
    small(back_img, 256, 304).save(f'{out}/top_back.png')
    Image.new('RGB', (32, 32), fab).save(f'{out}/top_fab.png')
    # sleeves: whatever lies outside the torso columns
    lens = []
    for side, sl in (('R', slice(0, x0)), ('L', slice(x1, W))):
        reg = np.zeros_like(m)
        reg[:, sl] = m[:, sl]
        if reg.sum() < 200:
            lens.append(0)
            Image.new('RGB', (96, 160), fab).save(f'{out}/sl_{side}_up.png')
            Image.new('RGB', (96, 160), fab).save(f'{out}/sl_{side}_lo.png')
            continue
        root = (x0, y0) if side == 'R' else (x1, y0)
        sleeve, L = straighten(im, reg, root)
        lens.append(L)
        sl_img = fill_bg(sleeve, fab)
        long_ = L > 0.55 * (y1 - y0)
        if long_:
            hcut = int(sl_img.height * 0.5)
            small(sl_img.crop((0, 0, sl_img.width, hcut)), 96, 160).save(f'{out}/sl_{side}_up.png')
            small(sl_img.crop((0, hcut, sl_img.width, sl_img.height)), 96, 160).save(f'{out}/sl_{side}_lo.png')
        else:
            small(sl_img, 96, 160).save(f'{out}/sl_{side}_up.png')
            small(sl_img, 96, 160).save(f'{out}/sl_{side}_lo.png')
    long_sleeve = max(lens) > 0.55 * (y1 - y0)
    meta = {'sleeve': 'long' if long_sleeve else 'short', 'fabric': '#%02x%02x%02x' % fab, 'back_print': back,
            'aspect': round((x1 - x0) / (y1 - y0), 3)}
    json.dump(meta, open(f'{out}/top.json', 'w'))
    return meta


def bottom(im, out, short=None):
    m = mask_of(im)
    H, W = m.shape
    ys, xs = np.nonzero(m)
    x0b, x1b, y0b, y1b = xs.min(), xs.max(), ys.min(), ys.max()
    cx = (x0b + x1b) // 2
    fab = fabric(im, m)
    if short is None:
        short = (y1b - y0b) < 1.25 * (x1b - x0b)
    for side, sl in (('R', slice(0, cx)), ('L', slice(cx, W))):
        reg = np.zeros_like(m)
        reg[:, sl] = m[:, sl]
        leg, L = straighten(im, reg, (cx, y0b))
        img = fill_bg(leg, fab)
        if short:
            small(img, 128, 224).save(f'{out}/bot_{side}_thigh.png')
            Image.new('RGB', (128, 224), fab).save(f'{out}/bot_{side}_shin.png')
        else:
            hcut = int(img.height * 0.5)
            small(img.crop((0, 0, img.width, hcut)), 128, 224).save(f'{out}/bot_{side}_thigh.png')
            small(img.crop((0, hcut, img.width, img.height)), 128, 224).save(f'{out}/bot_{side}_shin.png')
    Image.new('RGB', (32, 32), fab).save(f'{out}/bot_fab.png')
    meta = {'length': 'short' if short else 'long', 'fabric': '#%02x%02x%02x' % fab}
    json.dump(meta, open(f'{out}/bot.json', 'w'))
    return meta


if __name__ == '__main__':
    out, kind, src = sys.argv[1:4]
    flags = sys.argv[4:]
    os.makedirs(out, exist_ok=True)
    im = load(src)
    if kind == 'top':
        print(json.dumps(top(im, out, back='--back' in flags)))
    else:
        print(json.dumps(bottom(im, out, short=True if '--short' in flags else None)))
