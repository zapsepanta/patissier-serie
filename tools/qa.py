"""Quality gate for a finished episode. Exit code 1 = do not publish.

    python3 -I tools/qa.py episodes/005 work/products.json

Checks: length 45-90 s (+ end card), every popup piece is active in the shop with that colorway,
every Pâtissier wearer is allowed to wear it, outfits carry over when the episode continues the previous one,
subtitles short enough, pacing (average shot <= 2 s), story mode (Folge 14) and film mode (from 15 on): tempo, no whispering, no meme tricks, clear goal, video/audio present and matching, audio at -14 LUFS.
Writes qa/sheet.png (12 frames) - LOOK at it before publishing.
"""
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def fit_key(fit):
    return {slot: (p['product'], p['color']) for slot, p in fit.items() if isinstance(p, dict) and 'product' in p}


def continuity_errors(ep):
    """An episode that plays right after the previous one keeps every character's outfit (nobody changes mid-scene)."""
    if ep['n'] <= 1:
        return []
    if 'continues' not in ep:
        return [f'episode.json needs "continues": true (plays right after Folge {ep["n"] - 1}, same night/scene) '
                'or false (time jump, e.g. next day: new outfits allowed)']
    if not ep['continues']:
        return []
    prev_path = os.path.join(ROOT, 'episodes', f'{ep["n"] - 1:03d}', 'episode.json')
    if not os.path.exists(prev_path):
        return [f'"continues": true but {prev_path} is missing']
    prev = (json.load(open(prev_path)).get('outfits') or {})
    cur = ep.get('outfits') or {}
    shots = ep.get('shots') or [c for b in ep['beats'] for c in b['cuts']]
    on_screen = {w for s in shots for w in s.get('actors', {})}
    errors = []
    for who, fit in prev.items():
        if who not in on_screen:
            continue
        a, b = fit_key(fit), fit_key(cur.get(who, {}))
        if a != b:
            errors.append(f'continuity: {who} wore {a} in Folge {ep["n"] - 1}, here {b or "nothing"}. '
                          'Copy the outfit from the previous episode.json, or set "continues": false and make the time jump clear')
    return errors


def vis_errors(ep_dir):
    """Every shot must show its subject: not out of frame, not behind a wall, door frame or someone's arm."""
    vis_path = os.path.join(ep_dir, 'qa', 'vis.json')
    if not os.path.exists(vis_path):
        return ['qa/vis.json missing: run node tools/render.mjs <ep> --vis']
    need, errors = {'fit': 0.5, 'custom': 0.6, 'wide': 0.7, 'two': 0.7}, []
    for r in json.load(open(vis_path)):
        if r['preset'] == 'establish':
            continue
        lim = need.get(r['preset'], 0.85)
        if not any(v['vis'] >= lim for v in r['subjects']):
            errors.append(f"shot {r['shot']} at {r['t']}s ({r['preset']}) shows no subject clearly")
        for v in r['subjects']:
            if v.get('walking'):   # someone walking into the shot may start outside the frame
                continue
            if v['vis'] < lim:
                errors.append(f"shot {r['shot']} at {r['t']}s ({r['preset']}): {v['who']} only {v['vis']:.0%} visible")
    return errors


def pace_errors(tl):
    """Owner, 2026-12-13: way faster, more cuts. Average shot <= 2.0 s, no shot over 3.0 s
    (establish, custom and insert play whole). timeline.py splits long shots on its own; a failure here means a shot
    has no words or pauses to cut on: split it in episode.json or give it a different preset."""
    shots = tl['shots']
    asl = tl['end']['t0'] / max(1, len(shots))
    errors = [f'pacing: average shot {asl:.2f}s (max 2.0 s)'] if asl > 2.0 else []
    for i, s in enumerate(shots, 1):
        d = s['t1'] - s['t0']
        if d > 3.0 and s.get('cam', {}).get('preset') not in ('establish', 'custom', 'insert'):
            errors.append(f'pacing: shot {i} ({s["cam"].get("preset")}) runs {d:.1f}s (max 3.0 s)')
    return errors


STORY, FILM_FROM = 14, 15   # Folge 14 is the one story-mode episode, film mode from 15 on; older ones may still be rebuilt for Instagram/YouTube as they were
MEME_TAGS = ('[shouting]', '[excited]', '[screaming]', '[laughs]')   # film mode: nobody yells at the camera
SLOW_TAGS = ('[whispers]', '[whispering]', '[slowly]', '[short pause]', '[long pause]', '[quietly]', '[sighs]')


def story_errors(ep, tl):
    """Owner, 2026-12-18: no whispering, much faster, and nobody may wonder what the episode is about."""
    if ep['n'] < STORY:
        return []
    film = ep['n'] >= FILM_FROM
    if ep.get('style') != ('film' if film else 'story'):
        return [f'from Folge {FILM_FROM} on every episode is "style": "film" with beats (AGENTS.md "Film mode")']
    # (min characters/s, max average cut, max single cut, goal before second)
    cps_min, avg_max, cut_max, goal_max = (11.5, 1.6, 2.7, 10) if film else (15, 1.4, 2.6, 8)
    body, shots, errors = tl['end']['t0'], tl['shots'], []
    lines = [b['line'] for b in ep['beats'] if b.get('line')]
    for L in lines:
        errors += [f"line {L['id']}: {t} is banned (nobody whispers or drags)" for t in SLOW_TAGS if t in L['text']]
    if film:   # owner, 2026-12-18 after Folge 14: "zu Brainrot", less aimed at kids, more gangster film, calmer
        errors += [f"line {L['id']}: {t} does not fit film mode" for L in lines for t in MEME_TAGS if t in L['text']]
        errors += [f"line {L['id']}: no big chant captions in film mode" for L in lines if L.get('big')]
        errors += [f'cut {i}: no speed lines (bam) and no counter in film mode' for i, s in enumerate(shots, 1) if 'bam' in s or 'count' in s]
        if ep.get('counter') or 'POV' in ep.get('hook', ''):
            errors.append('no counter and no "POV:" hook in film mode: the hook is a line from a film poster')
        if sum('!' in L['text'] for L in lines) > 2:
            errors.append('more than two lines with an exclamation mark: film mode stays calm')
    cps = sum(len(L['text']) + 1 for L in tl['lines']) / body
    if cps < cps_min:
        errors.append(f'tempo: {cps:.1f} spoken characters/s over the whole episode (min {cps_min}): more narration or fewer silent cuts')
    if body / len(shots) > avg_max:
        errors.append(f'pacing: average shot {body / len(shots):.2f}s (max {avg_max} s)')
    errors += [f"pacing: shot {i} runs {s['t1'] - s['t0']:.1f}s (max {cut_max} s): put another | in the line" for i, s in enumerate(shots, 1) if s['t1'] - s['t0'] > cut_max]
    ends = sorted((L['t0'], L['t1']) for L in tl['lines'])
    errors += [f'silence of {b - a:.1f}s at {a:.1f}s (max 2.2 s)' for (_, a), (b, _) in zip(ends, ends[1:]) if b - a > 2.2]
    goal = next((s['t0'] for s in shots if s.get('goal')), None)
    if goal is None or goal > goal_max:
        errors.append('clarity: the cut where the narrator says what is at stake needs "goal": true and must start before second ' + str(goal_max))
    if not ep.get('premise'):
        errors.append('clarity: episode.json needs "premise": one sentence, who wants what and what stands in the way')
    return errors


def main(ep_dir, products_path):
    tl = json.load(open(os.path.join(ep_dir, 'timeline.json')))
    ep = json.load(open(os.path.join(ep_dir, 'episode.json')))
    cast = json.load(open(os.path.join(ROOT, 'cast.json')))
    prods = json.load(open(products_path))
    errors, warns = [], []
    body = tl['end']['t0']
    if not 45 <= body <= 90:
        errors.append(f'length {body:.1f}s outside 45-90 s')
    active = {(p['title'], c) for p in prods for c in p['colors']}
    for p in tl['popups']:
        for prod, color in p['items']:
            if (prod, color) not in active:
                errors.append(f'popup piece not active in shop: {prod} / {color}')
    for who, fit in (ep.get('outfits') or {}).items():
        if not cast[who].get('patissier') and not fit.get('private'):
            errors.append(f'{who} must not wear Pâtissier')
    if not tl['popups'] and ep.get('outfits'):
        errors.append('outfits set but no popup shown (wearer never on screen?)')
    if not ep.get('outfits'):
        errors.append('no Pâtissier piece in this episode')
    errors += continuity_errors(ep)
    errors += vis_errors(ep_dir)
    errors += pace_errors(tl) + story_errors(ep, tl)
    if ep.get('hook') and tl.get('hook_t1', 2.95) < 1.6:   # engine shows the hook from 0.12 s
        errors.append(f'hook text only up until {tl.get("hook_t1"):.2f}s: it must be readable in the first 1.5 s')
    for s in tl['subs']:
        txt = ' '.join(w for w, _ in s['w'])
        if len(txt) > 34:
            warns.append(f'long subtitle: {txt}')
    mp4 = [f for f in os.listdir(ep_dir) if f.endswith('.mp4') and f.startswith('Patissier')]
    if not mp4:
        errors.append('no final mp4')
    else:
        f = os.path.join(ep_dir, mp4[0])
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout or 0)
        if abs(dur - tl['dur']) > 0.5:
            errors.append(f'video {dur:.1f}s != timeline {tl["dur"]:.1f}s')
        streams = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout.split()
        if 'audio' not in streams:
            errors.append('no audio stream')
        else:
            summ = subprocess.run(['ffmpeg', '-v', 'info', '-nostats', '-i', f, '-map', '0:a', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                                  capture_output=True, text=True).stderr
            summ = summ[summ.rfind('Summary:'):]
            lufs = float(summ.split('I:')[1].split('LUFS')[0]); tp = float(summ.split('Peak:')[1].split('dBFS')[0])
            print(f'audio: {lufs:.1f} LUFS, true peak {tp:.1f} dBTP')
            if not -15.5 <= lufs <= -12.5:
                errors.append(f'audio loudness {lufs:.1f} LUFS, target -14 (tools/audio.py masters it)')
            if tp > -0.5:
                errors.append(f'audio true peak {tp:.1f} dBTP: will clip after platform re-encode')
        if os.path.getsize(f) > 90 * 1048576:
            errors.append('file > 90 MiB (Publisher limit): lower the -maxrate in build.sh')
        os.makedirs(os.path.join(ep_dir, 'qa'), exist_ok=True)
        ts = [0.8 + i * (tl['dur'] - 1.6) / 11 for i in range(12)]
        for i, t in enumerate(ts):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.2f}', '-i', f, '-frames:v', '1', '-vf', 'scale=270:480', os.path.join(ep_dir, 'qa', f'q{i:02d}.png')], check=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(ep_dir, 'qa', 'q%02d.png'), '-vf', 'tile=6x2', os.path.join(ep_dir, 'qa', 'sheet.png')], check=True)
    for w in warns:
        print('WARN', w)
    for e in errors:
        print('FAIL', e)
    print('QA', 'FAILED' if errors else 'PASSED', f'({body:.1f}s + end card)')
    return 1 if errors else 0


if __name__ == '__main__':
    if '--vis-only' in sys.argv:
        tl, ep = (json.load(open(os.path.join(sys.argv[1], f))) for f in ('timeline.json', 'episode.json'))
        errs = vis_errors(sys.argv[1]) + pace_errors(tl) + story_errors(ep, tl)
        print('\n'.join('FAIL ' + e for e in errs) or 'vis ok')
        sys.exit(1 if errs else 0)
    sys.exit(main(sys.argv[1], sys.argv[2]))
