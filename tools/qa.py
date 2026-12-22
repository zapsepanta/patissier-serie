"""Quality gate for a finished episode. Exit code 1 = do not publish.

    python3 tools/qa.py episodes/001        also writes qa/sheet.jpg (one still per cut): LOOK at every one of them.
"""
import glob
import json
import os
import subprocess
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audio import loudness  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main(ep_dir):
    ep, tl = (json.load(open(os.path.join(ep_dir, f + '.json'))) for f in ('episode', 'timeline'))
    cast = json.load(open(os.path.join(ROOT, 'cast.json'))); bad, warn = [], []
    need = lambda ok, msg, to=bad: None if ok else to.append(msg)
    dur, shots, lines = tl['dur'], tl['shots'], tl['lines']
    # what the research says holds people (AGENTS.md): short, one narrator, a face and the rule in the first frame, never a still moment
    need(22 <= dur <= 38, f'length {dur:.0f}s, wanted 22-38 s')
    need(lines[0]['who'] == 'nino' and lines[0]['t0'] < .15, 'Nino has to say the rule from the very first frame')
    need(tl['hook']['head'].endswith(str(ep['rule'])) and len(tl['hook']['text']) <= 52, 'hook label: "REGEL NR. n" and the rule in at most 52 characters')
    need(dur / len(shots) <= 1.45, f'average cut {dur / len(shots):.2f}s, wanted at most 1.45 s')
    need(max(s['t1'] - s['t0'] for s in shots) <= 3.2, f'a cut is longer than 3.2 s ({max((s["t1"] - s["t0"], s["f"]) for s in shots)})')
    need(len({s['f'] for s in shots}) >= 9, 'fewer than 9 different pictures')
    talk = sum(L['t1'] - L['t0'] for L in lines if L['who'] == 'nino') / sum(L['t1'] - L['t0'] for L in lines)
    need(talk >= .7, f'narrator carries only {talk:.0%} of the speech, wanted at least 70 %')
    wps = sum(len(L['text'].split()) for L in lines) / dur; need(2.4 <= wps <= 3.9, f'{wps:.1f} words per second, wanted 2.4-3.9')
    need(any(s.get('write') for s in shots), 'nobody read anything on a cake: the Pâtissier has to write in every episode')
    # clothes: active in the shop with that colour, only on people who may wear the brand
    shop = {}
    pf = os.path.join(ROOT, 'work', 'products.json')
    if not os.path.exists(pf):
        bad.append('work/products.json is missing: run tools/products.py')
    else:
        for p in json.load(open(pf)):
            shop.setdefault(p['title'], set()).update(p['colors'])
        for who, fit in ep['outfits'].items():
            need(cast[who]['brand'], f'{who} must not wear the brand')
            for p in fit.values():
                need(p['color'] in shop.get(p['product'], ()), f'{who}: "{p["product"]}" in "{p["color"]}" is not active in the shop')
    wf = os.path.join(ep_dir, 'wear.json'); wear = json.load(open(wf)) if os.path.exists(wf) else {}
    fits = {p['color'] for fit in ep['outfits'].values() for p in fit.values()}; put = {g['color'] for s in shots for g in wear.get(s['f'], [])}
    need(fits <= put, f'clothes not put right (wear.json, tools/wear.py): {sorted(fits - put)}')
    need(len(tl['popups']) <= 1, 'more than one outfit popup: one per episode, where the clothes matter')
    mp4 = [f for f in glob.glob(os.path.join(ep_dir, '*.mp4')) if not f.endswith('picture.mp4')]
    if len(mp4) != 1:
        raise SystemExit(f'FAIL: expected one finished mp4, found {len(mp4)}')
    pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', mp4[0]], capture_output=True, check=True).stdout)
    v = next(s for s in pr['streams'] if s['codec_type'] == 'video'); a = next(s for s in pr['streams'] if s['codec_type'] == 'audio')
    need((v['width'], v['height'], v['r_frame_rate']) == (1080, 1920, '30/1'), 'not 1080x1920 at 30 fps')
    need(abs(float(v['duration']) - float(a['duration'])) < .15, 'picture and sound differ in length')
    need(int(pr['format']['size']) < 85 * 1048576, 'file over 85 MiB')
    i, tp = loudness(mp4[0]); need(-15 <= i <= -13, f'{i:.1f} LUFS, wanted -14'); need(tp <= -.8, f'true peak {tp:.1f} dBTP')
    # every cut: bright enough on a phone, and really moving
    cap = cv2.VideoCapture(mp4[0]); tiles = []
    for s in shots:
        f = []
        for k in (.35, .75):
            cap.set(cv2.CAP_PROP_POS_FRAMES, int((s['t0'] + k * (s['t1'] - s['t0'])) * 30)); f.append(cap.read()[1])
        g = [cv2.cvtColor(x, cv2.COLOR_BGR2GRAY)[:1150] for x in f]
        need(g[1].mean() >= 34, f'{s["t0"]:.1f}s {s["f"]}: too dark for a phone (mean {g[1].mean():.0f})', warn)
        need(np.abs(g[1].astype(int) - g[0]).mean() >= 1.2, f'{s["t0"]:.1f}s {s["f"]}: picture stands still')
        tiles.append(cv2.resize(f[1], (270, 480), interpolation=cv2.INTER_AREA))
    while len(tiles) % 8:
        tiles.append(np.zeros_like(tiles[0]))
    os.makedirs(os.path.join(ep_dir, 'qa'), exist_ok=True)
    cv2.imwrite(os.path.join(ep_dir, 'qa', 'sheet.jpg'), np.vstack([np.hstack(tiles[k:k + 8]) for k in range(0, len(tiles), 8)]))
    for w in warn:
        print('warn:', w)
    for b in bad:
        print('FAIL:', b)
    print(f'{"NOT READY" if bad else "OK"}: {dur:.1f}s, {len(shots)} cuts, {i:.1f} LUFS, {int(pr["format"]["size"]) / 1048576:.0f} MiB')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
