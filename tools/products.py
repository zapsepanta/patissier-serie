"""Normalize the Shopify product query (see AGENTS.md) into work/products.json, newest first.

    python3 tools/products.py <shopify_result.json|.txt> [work/products.json]
    python3 tools/products.py pics episodes/025      # shop photos of everything worn in the episode -> work/shop/*.png
    python3 tools/products.py colors                 # fabric colour of every colourway, measured in its shop photo -> assets/art/colors.json

Accepts the raw GraphQL JSON, or a file the tool host saved ([{type, text}, ...] with the JSON inside a text item).
Prints the ranking: drop date, product, handle, colorways. Gift cards and products without images are dropped.
"""
import json
import sys


def find_products(o):
    if isinstance(o, dict):
        if 'products' in o and isinstance(o['products'], dict) and 'nodes' in o['products']:
            return o['products']['nodes']
        for v in o.values():
            r = find_products(v)
            if r is not None:
                return r
    if isinstance(o, list):
        for v in o:
            r = find_products(v)
            if r is not None:
                return r
    return None


def load(path):
    raw = open(path, encoding='utf-8').read()
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        data = None
    nodes = find_products(data) if data is not None else None
    if nodes is None and (data is None or isinstance(data, list)):   # host-saved tool result: JSON inside text items, or plain text around it
        for item in data or [{'text': raw}]:
            t = item.get('text', '') if isinstance(item, dict) else ''
            if '{' in t:
                try:
                    nodes = find_products(json.loads(t[t.find('{'):t.rfind('}') + 1]))
                except json.JSONDecodeError:
                    continue
                if nodes is not None:
                    break
    if nodes is None:
        raise SystemExit('no products found in ' + path)
    return nodes


def normalize(nodes):
    out = []
    for n in nodes:
        colors = {}
        for v in n['variants']['nodes']:
            c = [o['value'] for o in v['selectedOptions'] if o['name'].lower() in ('color', 'colour', 'farbe')]
            m = v.get('media', {}).get('nodes', [])
            if c and m and c[0] not in colors:
                colors[c[0]] = m[0]['preview']['image']['url']
        if not colors or 'gift' in n['title'].lower():
            continue
        out.append({'title': n['title'], 'handle': n['handle'], 'created': n['createdAt'],
                    'collections': [c['handle'] for c in n.get('collections', {}).get('nodes', [])], 'colors': colors})
    out.sort(key=lambda p: p['created'], reverse=True)
    return out


def photo(url, dst):
    import os
    import subprocess
    if not os.path.exists(dst):   # a cut-off download must not stay behind as a finished file
        subprocess.run(['curl', '-sS', '--fail', '--retry', '4', '--retry-all-errors', '-o', dst + '.part', url + ('&' if '?' in url else '?') + 'width=700'], check=True)
        os.replace(dst + '.part', dst)


def extra(cmd, *a):
    import os
    os.makedirs('work/shop', exist_ok=True); shop = json.load(open('work/products.json'))
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from timeline import slug
    if cmd == 'pics':
        for fits in json.load(open(os.path.join(a[0], 'episode.json')))['outfits'].values():
            for p in (x for f in fits.values() for x in f.values() if isinstance(x, list)):
                url = next((s['colors'][p[1]] for s in shop if s['title'] == p[0] and p[1] in s['colors']), None)
                if not url:
                    raise SystemExit(f'"{p[0]}" in "{p[1]}" is not active in the shop')
                photo(url, f'work/shop/{slug(*p)}.png')
        return
    import cv2
    import numpy as np
    out, dst = {}, 'assets/art/colors.json'
    for s in shop:
        for c, url in s['colors'].items():
            f = f'work/shop/{slug(s["title"], c)}.png'; photo(url, f); im = cv2.imread(f, -1)
            px = im[im[..., 3] > 250][:, :3] if im.shape[2] == 4 else im.reshape(-1, 3)
            out[f'{s["title"]}|{c}'] = '#%02x%02x%02x' % tuple(int(v) for v in np.median(px, axis=0)[::-1])
    json.dump(out, open(dst, 'w'), indent=1); print(len(out), 'colours ->', dst)


if __name__ == '__main__' and sys.argv[1] in ('pics', 'colors'):
    extra(*sys.argv[1:])
elif __name__ == '__main__':
    prods = normalize(load(sys.argv[1]))
    dst = sys.argv[2] if len(sys.argv) > 2 else 'work/products.json'
    import os
    os.makedirs(os.path.dirname(dst) or '.', exist_ok=True)
    json.dump(prods, open(dst, 'w'), ensure_ascii=False, indent=1)
    for p in prods:
        new = '*' if 'latest-collection' in p['collections'] else ' '
        print(f"{new} {p['created'][:10]}  {p['title']}  [{p['handle']}]  {', '.join(p['colors'])}")
    print(f'{len(prods)} active pieces -> {dst}  (* = New In)')
