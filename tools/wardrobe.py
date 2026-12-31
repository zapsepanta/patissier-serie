"""What to wear next: every active shop piece, "New In" first, the longest unworn on top.

    python3 tools/wardrobe.py [N]      N = the episode you are writing (default: the next one). Needs work/products.json (tools/products.py)

The owner (2026-12-31): the pieces rotate all the time, preferably from the shop collection "New In" (handle latest-collection).
That collection changes about every two and a half months: a new piece shows up here as "NOT BUILT" until it has a 3D version.
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REST = 2          # a piece in one colour stays in the wardrobe for this many episodes


def worn(before):
    """{(product, colour): last episode number below `before` in which somebody wears it}"""
    out = {}
    for p in sorted(glob.glob(os.path.join(ROOT, 'episodes', '[0-9]*', 'episode.json'))):
        ep = json.load(open(p))
        if ep['n'] < before and not ep.get('rejected'):
            out.update({tuple(x): ep['n'] for fits in ep['outfits'].values() for f in fits.values() for x in f.values() if isinstance(x, list)})
    return out


def new_in(shop):
    return {p['title'] for p in shop if 'latest-collection' in p['collections']}


def built():
    """Which products the two engines can dress somebody in: [(regex, not regex), kind] from piece() in people.js, kinds of human.js"""
    js = open(os.path.join(ROOT, 'engine/js/people.js')).read(); night = set(re.findall(r"p\.kind === '(\w+)'", open(os.path.join(ROOT, 'engine/js/human.js')).read())) | {'jogger'}
    return [(re.compile(a), re.compile(b) if b else None, k, k in night and "'script'" not in r) for a, b, k, r in re.findall(r"if \(/(.+?)/\.test\(name\)(?: && !/(.+?)/\.test\(color\))?\) return \{ \.\.\.base, kind: '(\w+)'(.*)", js)]


if __name__ == '__main__':
    shop = json.load(open(os.path.join(ROOT, 'work/products.json'))); have = [int(os.path.basename(d)) for d in glob.glob(os.path.join(ROOT, 'episodes', '[0-9]*'))]
    n = int(sys.argv[1]) if len(sys.argv) > 1 else max(have) + 1; last, new, kinds = worn(n), new_in(shop), built(); rows = []
    for t, c in {(p['title'], c) for p in shop for c in p['colors']}:
        k = next((x for x in kinds if x[0].search(t) and not (x[1] and x[1].search(c))), None)
        rows.append((t not in new, last.get((t, c), 0), t, c, 'NOT BUILT' if not k else 'stadt + nacht' if k[3] else 'only stadt'))
    for old, l, t, c, b in sorted(rows):
        print(f"{'       ' if old else 'NEW IN '} {'never worn' if not l else f'last in {l}'.ljust(10)} {'RESTS ' if l and n - l <= REST else '      '} {b:14} {t} · {c}")
