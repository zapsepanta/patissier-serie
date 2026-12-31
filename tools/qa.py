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
from wardrobe import REST, new_in, worn  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def script_errors(ep, tl):
    """Everything that can be judged without the video."""
    bad = []; need = lambda ok, msg: None if ok else bad.append(msg)
    dur, shots, lines = tl['dur'], tl['shots'], tl['lines']
    if tl.get('format') == 'nacht':
        return night_errors(ep, tl)
    if tl.get('format') == 'solo':
        return solo_errors(ep, tl)
    # what the numbers say holds people (AGENTS.md "Why"): the rule at once, fast, short, one narrator, a question at the end
    need(22 <= dur <= 45, f'length {dur:.0f}s, wanted 22-45 s')
    need(lines[0]['who'] == 'ich' and lines[0]['t0'] < .15 and lines[0]['text'].startswith('In dieser Stadt'), 'the narrator has to open with "In dieser Stadt" in the very first frame')
    need(.85 <= dur / len(shots) <= 1.6, f'average cut {dur / len(shots):.2f}s, wanted 0.85-1.6 s (faster than that nobody can read the picture: 0.61-0.75 s was one reason for the weak episodes 25 and 26)')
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
    need(len(tl['popups']) == 1, f'{len(tl["popups"])} product cards, wanted exactly one, at the moment the piece decides the story')
    return bad


def clothes_errors(ep, tl, shop):
    """Owner, 2026-12-31: the characters always wear our clothes, the pieces rotate, "New In" first. shop = the list in work/products.json"""
    bad = []; need = lambda ok, msg: None if ok else bad.append(msg); active, last, new = {(p['title'], c) for p in shop for c in p['colors']}, worn(ep['n']), new_in(shop); seen = [0, 0]
    ours = lambda f: [tuple(x) for x in f.values() if isinstance(x, list)]
    for who, fits in ep['outfits'].items():
        for p in (x for f in fits.values() for x in ours(f)):
            need(p in active, f'{who}: "{p[0]}" in "{p[1]}" is not active in the shop'); need(ep['n'] - last.get(p, -9) > REST, f'{who}: "{p[0]}" in "{p[1]}" was worn in episode {last.get(p)}, take another colour or piece (python3 tools/wardrobe.py {ep["n"]})')
    for s in tl['shots']:
        base = ep['scenes'][s['s']].get('who', {}); mine = s.get('who', {})
        for k in {*base, *mine}:
            if k in mine and mine[k] is None:
                continue
            v = {**base.get(k, {}), **(mine.get(k) or {})}; f = ep['outfits'][v.get('as', k)]; seen[0] += bool(ours(f[v.get('fit') or next(iter(f))])); seen[1] += 1
    least = .7 if ep.get('costumes') else .75   # "costumes": why the costumes are the joke of this episode
    need(seen[0] / max(1, seen[1]) >= least, f'only {seen[0] / max(1, seen[1]):.0%} of the people in the pictures wear Pâtissier, wanted at least {least:.0%}')
    for c in (c for c in tl['shots'] if c.get('popup')):
        q = c['popup']; t = ep['outfits'][q['who']][q['fit']][q.get('pieces', ['top'])[0]][0]; need(t in new or ep.get('not_new_in'), f'the product card shows "{t}", which is not in "New In" (a good reason goes into "not_new_in" in episode.json)')
    return bad


def solo_errors(ep, tl):
    """Solo format: one person, a dry monologue about something that went wrong, the same last sentence every time."""
    bad = []; need = lambda ok, msg: None if ok else bad.append(msg); dur, shots, lines = tl['dur'], tl['shots'], tl['lines']
    need(12 <= dur <= 30, f'length {dur:.0f}s, wanted 12-30 s'); need(lines[0]['t0'] < .15, 'he has to talk in the very first frame'); need(len({L['who'] for L in lines}) == 1, 'only one person talks')
    need(1.0 <= dur / len(shots) <= 3.0, f'average cut {dur / len(shots):.2f}s, wanted 1-3 s'); s = max(shots, key=lambda s: s['t1'] - s['t0']); need(s['t1'] - s['t0'] <= 4.5, f'the cut at {s["t0"]:.1f}s is longer than 4.5 s')
    end = ' '.join(L['text'] for L in lines)[-60:]; need('Egal.' in end and end.rstrip('. ').endswith(('sitzt', 'sitzen')), f'the last words are always "Egal. Der Zipper sitzt." (with the piece he wears), found "…{end}"')
    need(all(len(x) <= 24 for x in tl['hook']['text'].split('\n')), 'line on top: at most 24 characters per row'); need('?' in tl['next']['text'] and all(len(x) <= 30 for x in tl['next']['text'].split('\n')), 'end label: a question, at most 30 characters per row'); need(len(tl['popups']) == 1, f'{len(tl["popups"])} product cards, wanted exactly one'); return bad


def night_errors(ep, tl):
    """Night format: a loud one against a calm one, one still picture per line, the clothes are why somebody is mistaken."""
    bad = []; need = lambda ok, msg: None if ok else bad.append(msg); dur, shots, lines = tl['dur'], tl['shots'], tl['lines']
    need(18 <= dur <= 48, f'length {dur:.0f}s, wanted 18-48 s'); need(lines[0]['t0'] < .15, 'somebody has to shout in the very first frame')
    need(.95 <= dur / len(shots) <= 2.4, f'average cut {dur / len(shots):.2f}s, wanted 0.95-2.4 s'); s = max(shots, key=lambda s: s['t1'] - s['t0']); need(s['t1'] - s['t0'] <= 3.6, f'the cut at {s["t0"]:.1f}s is longer than 3.6 s')
    need(max(len(L['words']) for L in lines) <= 11, 'a line has more than 11 words'); need(len({L['who'] for L in lines}) >= 2, 'two people have to talk'); need(len({s['s'] for s in shots}) >= 2, 'fewer than 2 places')
    need(all(len(x) <= 24 for x in tl['hook']['text'].split('\n')), 'line on top: at most 24 characters per row'); need('?' in tl['next']['text'] and all(len(x) <= 30 for x in tl['next']['text'].split('\n')), 'end label: a question, at most 30 characters per row')
    need(len(tl['popups']) == 1, f'{len(tl["popups"])} product cards, wanted exactly one'); return bad


def main(ep_dir):
    ep, tl = (json.load(open(os.path.join(ep_dir, f + '.json'))) for f in ('episode', 'timeline')); shop = json.load(open(os.path.join(ROOT, 'work', 'products.json')))
    bad = script_errors(ep, tl) + clothes_errors(ep, tl, shop); need = lambda ok, msg: None if ok else bad.append(msg); dur, shots = tl['dur'], tl['shots']
    for b in json.load(open(os.path.join(ep_dir, 'qa', 'check.json'))):
        bad.append(f'{b["t"]:.1f}s {b["id"]}: {b["why"]}')
    M = json.load(open(os.path.join(ep_dir, 'qa', 'mix.json'))); need(M['sentence_spread_db'] <= 2.5, f'the sentences differ by {M["sentence_spread_db"]} dB in loudness, wanted at most 2.5'); need(M['deepest_hole_db'] >= -26, f'a hole in the sound: 0.2 s at {M["deepest_hole_db"]} dB under the voice, wanted at least -26')
    d = M['voice_over_rest_db']; need(9 <= d <= 14, f'voice {d} dB over music and effects, wanted 9-14 (MUSIC and FX in tools/audio.py, gain of single sounds)')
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
        night = tl.get('format', 'stadt') != 'stadt'; g = [cv2.cvtColor(x, cv2.COLOR_BGR2GRAY)[slice(290, 1280) if night else slice(330, 1200)] for x in f]
        need(g[1].mean() >= (26 if night else 40), f'{s["t0"]:.1f}s: too dark for a phone'); need(np.abs(g[1].astype(int) - g[0]).mean() >= (.45 if night else .8), f'{s["t0"]:.1f}s: picture stands still')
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
