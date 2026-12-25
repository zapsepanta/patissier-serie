"""Quality gate for a finished episode. Exit code 1 = do not publish.

    python3 tools/qa.py episodes/025        also writes qa/sheet.jpg (one still per cut): LOOK at every one of them.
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


def script_errors(ep, tl, cast, shop):
    """Everything that can be judged without the video. shop: {product: {colours}}"""
    bad = []; need = lambda ok, msg: None if ok else bad.append(msg)
    dur, shots, lines = tl['dur'], tl['shots'], tl['lines']
    # what the numbers say holds people (AGENTS.md "Why"): the rule at once, fast, short, one narrator, a question at the end
    need(22 <= dur <= 45, f'length {dur:.0f}s, wanted 22-45 s')
    need(lines[0]['who'] == 'ich' and lines[0]['t0'] < .15 and lines[0]['text'].startswith('In dieser Stadt'), 'the narrator has to open with "In dieser Stadt" in the very first frame')
    need(dur / len(shots) <= 1.3, f'average cut {dur / len(shots):.2f}s, wanted at most 1.3 s')
    s = max(shots, key=lambda s: s['t1'] - s['t0']); need(s['t1'] - s['t0'] <= 2.4, f'the cut at {s["t0"]:.1f}s is longer than 2.4 s')
    wps = sum(len(L['words']) for L in lines) / dur; need(3.0 <= wps <= 4.8, f'{wps:.1f} words per second, wanted 3.0-4.8')
    talk = sum(L['t1'] - L['t0'] for L in lines if L['who'] == 'ich') / sum(L['t1'] - L['t0'] for L in lines); need(talk >= .7, f'narrator carries only {talk:.0%} of the speech, wanted at least 70 %')
    need(len({s['s'] for s in shots}) >= 3, 'fewer than 3 different places')
    need(all(len(x) <= 24 for x in tl['hook']['text'].split('\n')), 'hook label: at most 24 characters per line')
    need('?' in tl['next']['text'] and all(len(x) <= 24 for x in tl['next']['text'].split('\n')), 'end label: a question, at most 24 characters per line')
    M = tl.get('meter')
    if M:
        need('\n' not in tl['hook']['text'], 'hook label: one line when there is a counter')
        n = sum(len(L['words']) for L in lines if L['who'] == 'ich')
        need(M['mode'] != 'words' or n == M.get('max', n), f'the counter ends at {n}, but the story says {M.get("max")}')
    # the clothes: real, active, and part of the story
    worn = 0
    for who, fits in ep['outfits'].items():
        for p in (x for f in fits.values() for x in f.values() if isinstance(x, list)):
            need(cast[who]['brand'], f'{who} must not wear the brand'); need(p[1] in shop.get(p[0], ()), f'{who}: "{p[0]}" in "{p[1]}" is not active in the shop')
    for s in shots:
        people = {**ep['scenes'][s['s']].get('who', {}), **{k: v and {**ep['scenes'][s['s']].get('who', {}).get(k, {}), **v} for k, v in s.get('who', {}).items()}}
        worn += any(isinstance(x, list) for k, v in people.items() if v is not None for x in ep['outfits'][v.get('as', k)][v.get('fit') or next(iter(ep['outfits'][v.get('as', k)]))].values())
    need(worn / len(shots) >= .5, f'the clothes are in only {worn / len(shots):.0%} of the cuts, wanted at least half')
    need(len(tl['popups']) == 1, f'{len(tl["popups"])} product cards, wanted exactly one, at the moment the piece decides the story')
    return bad


def main(ep_dir):
    ep, tl = (json.load(open(os.path.join(ep_dir, f + '.json'))) for f in ('episode', 'timeline')); cast = json.load(open(os.path.join(ROOT, 'cast.json'))); shop = {}
    for p in json.load(open(os.path.join(ROOT, 'work', 'products.json'))):
        shop.setdefault(p['title'], set()).update(p['colors'])
    bad = script_errors(ep, tl, cast, shop); need = lambda ok, msg: None if ok else bad.append(msg); dur, shots = tl['dur'], tl['shots']
    for b in json.load(open(os.path.join(ep_dir, 'qa', 'check.json'))):
        bad.append(f'{b["t"]:.1f}s {b["id"]}: {b["why"]}')
    d = json.load(open(os.path.join(ep_dir, 'qa', 'mix.json')))['voice_over_rest_db']; need(9 <= d <= 14, f'voice {d} dB over music and effects, wanted 9-14 (MUSIC and FX in tools/audio.py, gain of single sounds)')
    mp4 = [f for f in glob.glob(os.path.join(ep_dir, '*.mp4')) if not f.endswith('picture.mp4')]
    if len(mp4) != 1:
        raise SystemExit(f'FAIL: expected one finished mp4, found {len(mp4)}')
    pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', mp4[0]], capture_output=True, check=True).stdout)
    v = next(s for s in pr['streams'] if s['codec_type'] == 'video'); a = next(s for s in pr['streams'] if s['codec_type'] == 'audio')
    need((v['width'], v['height'], v['r_frame_rate']) == (1080, 1920, '30/1'), 'not 1080x1920 at 30 fps')
    need(abs(float(v['duration']) - float(a['duration'])) < .15, 'picture and sound differ in length')
    need(int(pr['format']['size']) < 85 * 1048576, 'file over 85 MiB (Publisher limit 90)')
    i, tp = loudness(mp4[0]); need(-15 <= i <= -13, f'{i:.1f} LUFS, wanted -14'); need(tp <= -.8, f'true peak {tp:.1f} dBTP')
    cap = cv2.VideoCapture(mp4[0]); tiles = []
    for s in shots:      # every cut: bright enough on a phone, and really moving
        f = []
        for k in (.35, .75):
            cap.set(cv2.CAP_PROP_POS_FRAMES, int((s['t0'] + k * (s['t1'] - s['t0'])) * 30)); f.append(cap.read()[1])
        g = [cv2.cvtColor(x, cv2.COLOR_BGR2GRAY)[330:1200] for x in f]
        need(g[1].mean() >= 40, f'{s["t0"]:.1f}s: too dark for a phone'); need(np.abs(g[1].astype(int) - g[0]).mean() >= .8, f'{s["t0"]:.1f}s: picture stands still')
        tiles.append(cv2.resize(f[1], (270, 480), interpolation=cv2.INTER_AREA))
    while len(tiles) % 8:
        tiles.append(np.zeros_like(tiles[0]))
    cv2.imwrite(os.path.join(ep_dir, 'qa', 'sheet.jpg'), np.vstack([np.hstack(tiles[k:k + 8]) for k in range(0, len(tiles), 8)]))
    for b in bad:
        print('FAIL:', b)
    print(f'{"NOT READY" if bad else "OK"}: {dur:.1f}s, {len(shots)} cuts, {i:.1f} LUFS, {int(pr["format"]["size"]) / 1048576:.0f} MiB')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
