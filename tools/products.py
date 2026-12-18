"""Normalize the Shopify product query (see AGENTS.md) into work/products.json, newest first.

    python3 -I tools/products.py <shopify_result.json|.txt> [work/products.json]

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


if __name__ == '__main__':
    prods = normalize(load(sys.argv[1]))
    dst = sys.argv[2] if len(sys.argv) > 2 else 'work/products.json'
    import os
    os.makedirs(os.path.dirname(dst) or '.', exist_ok=True)
    json.dump(prods, open(dst, 'w'), ensure_ascii=False, indent=1)
    for p in prods:
        new = '*' if 'latest-collection' in p['collections'] else ' '
        print(f"{new} {p['created'][:10]}  {p['title']}  [{p['handle']}]  {', '.join(p['colors'])}")
    print(f'{len(prods)} active pieces -> {dst}  (* = New In)')
