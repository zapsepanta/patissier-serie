"""episode.json + vo/<take>.mp3/.json -> timeline.json and vo/voice.wav

    python3 tools/timeline.py episodes/025

Every voice speaks its whole part in ONE take (a take split into tiny lines sounds glued together). `beats` walk through
the takes in order: each beat says who speaks and the exact words, with | where the picture cuts. This tool finds the words
in the take, takes the dead air out, sets the pace and derives cuts, word times (captions, coins, counter), mouths and popups from the audio.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS, SR = 30, 48000
TAG = re.compile(r'\[[^\]]*\]')
TEMPO = 1.12                 # the narrator, a touch faster than the take
PITCH = {'ich': 1.19}         # the pitched-up storyteller of the format: +3 semitones, formants move with it (that is the sound). Others stay natural
GAP_END, GAP_COMMA, GAP = 0.11, 0.08, 0.06   # what stays of a real silence after . ? !, after a comma, inside a sentence
QUIET = -42                  # dBFS: below this the take is silent (speech is levelled to about -18)


def pcm(path, sr=SR):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def words_of(path):
    """[(word, start, end)] of a take without the audio tags."""
    out, skip = [], False
    for w in json.load(open(path)):
        t = w['text'].strip()
        if not t:
            continue
        if t.startswith('[') or skip:
            skip = not t.endswith(']')
            continue
        out.append((t, float(w['start']), float(w['end'])))
    return out


def borders(x, ws):
    """Real start and end of every word. The recogniser is off by up to 0.2 s: cutting by its times repeats or swallows syllables,
    so cut only where the take is really silent, and where two words run together both share the quietest point between them."""
    h = SR // 200; e = np.array([20 * np.log10(np.sqrt(np.mean(x[i:i + 2 * h] ** 2)) + 1e-9) for i in range(0, len(x) - 2 * h, h)]); live = np.flatnonzero(e >= QUIET) / 200; first, last = float(live[0]), float(live[-1]) + .01
    q = np.r_[False, e < QUIET, False]; d = np.flatnonzero(q[1:] != q[:-1]); runs = [(a / 200 + .005, b / 200) for a, b in zip(d[::2], d[1::2]) if b - a >= 9]; n = len(ws) - 1; gap = [None] * n

    def pick(k, tol, lo, hi):
        g0, g1 = min(ws[k][2], ws[k + 1][1]), max(ws[k][2], ws[k + 1][1]); r = [u for u in runs if u[0] > lo + .03 and u[1] < hi - .03 and u[1] > g0 - tol and u[0] < g1 + tol]
        if r:
            return max(r, key=lambda u: u[1] - u[0] - abs(u[0] + u[1] - g0 - g1) / 2)
        a = int(min(max(lo + .03, g0 - .06), hi - .05) * 200); b = max(a + 1, int(min(hi - .03, g1 + .06) * 200)); c = (a + int(np.argmin(e[a:b]))) / 200 + .005; return c, c
    stop = [k for k in range(n) if ws[k][0][-1] in '.?!:']; lo = first
    for k in stop:                                       # the pauses between sentences first, they are easy to recognise ...
        gap[k] = pick(k, .2, lo, last); lo = gap[k][1]
    for k in range(n):                                   # ... then the words between them
        if gap[k] is None:
            gap[k] = pick(k, .05, gap[k - 1][1] if k else first, next((gap[m][0] for m in stop if m > k), last))
    return [(w, gap[k - 1][1] if k else first, gap[k][0] if k < n else last) for k, (w, _, _) in enumerate(ws)]


def extra_speech(x, ws):
    """Words that hold a real pause inside: the voice said something twice or more than the script there, and it would be heard as a double word."""
    h = SR // 200; bad = []
    for w, s, e in ws:
        q = np.array([20 * np.log10(np.sqrt(np.mean(x[i:i + h] ** 2)) + 1e-9) for i in range(int((s + .05) * SR), int((e - .05) * SR), h)]) < QUIET; n = 0
        for i, z in enumerate(q):
            n = n + 1 if z else 0
            if n == 50 and (~q[i:]).any() and (~q[:i - 48]).any():
                bad.append(f'"{w}" {s:.2f}-{e:.2f} s'); break
    return bad


def slug(product, color):
    return re.sub(r'[^a-z0-9]+', '-', f'{product} {color}'.lower()).strip('-')


def norm(w):
    return re.sub(r'[^\wäöüß]', '', w.lower())


def stretch(y, k, pitch=1.0):
    if abs(k - 1) < 0.005 and pitch == 1.0:
        return y
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=tempo={k:.4f}:pitch={pitch}:formant=' + ('preserved' if pitch == 1.0 else 'shifted'),
                          '-f', 'f32le', '-'], input=y.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def speak(x, ws, tempo, pitch=1.0, lo=0.0, hi=1e9):
    """Cut the dead air out of one beat of a take. Returns samples, the words on the new clock and the used pieces. lo, hi = end of the word before, start of the word after: never reach into them."""
    keep, a = [], max(lo, ws[0][1] - 0.04)
    for (w, _, e), (_, s2, _) in zip(ws, ws[1:]):
        air = GAP_END if w[-1] in '.?!:' else GAP_COMMA if w[-1] in ',;' else GAP
        if s2 - e > air:
            keep.append((a, e + air / 2)); a = s2 - air / 2
    keep.append((a, min(len(x) / SR, max(ws[-1][2], hi - 0.04), ws[-1][2] + 0.06)))
    f = int(0.004 * SR); r = np.linspace(0, 1, f); parts = []
    for a, b in keep:
        y = x[int(a * SR):int(b * SR)].copy(); y[:f] *= r; y[-f:] *= r[::-1]; parts.append(y)
    y = stretch(np.concatenate(parts), tempo, pitch)

    def clock(t):
        c = 0.0
        for a, b in keep:
            if t <= b:
                return (c + max(0.0, t - a)) / tempo
            c += b - a
        return c / tempo
    return y, [(w, clock(s), clock(e)) for w, s, e in ws], keep


def level(y):
    """How loud it sounds, in dB: the ear hears little bass and much 2-4 kHz, and pauses do not count."""
    v = sosfilt(butter(2, 90, 'highpass', fs=SR, output='sos'), y); v = v + .58 * sosfilt(butter(1, 1700, 'highpass', fs=SR, output='sos'), v); h = SR // 20
    b = np.array([np.mean(v[i:i + 2 * h] ** 2) for i in range(0, max(1, len(v) - 2 * h), h)]) + 1e-12; b = b[b > b.max() / 40]; return 10 * np.log10(b.mean())


def loud(y, target=-17.0):
    return y * 10 ** ((target - level(y)) / 20)


def build(ep_dir):
    ep = json.load(open(os.path.join(ep_dir, 'episode.json')))
    takes, pos, used = {}, {}, {}
    for k in ep['takes']:
        p = os.path.join(ep_dir, 'vo', k)
        x = loud(pcm(p + '.mp3')); takes[k] = (x, borders(x, words_of(p + '.json'))); pos[k] = 0; used[k] = []
        more = extra_speech(x, takes[k][1])
        if more:
            raise SystemExit(f'take "{k}" says more than the script at {", ".join(more)}: listen to the energy there, cut the surplus out of vo/{k}.mp3 and move the times in vo/{k}.json')
    voice, shots, lines, popups = np.zeros(SR * 90, np.float32), [], [], []
    cur = 0.0
    for bi, B in enumerate(ep['beats'], 1):
        t0, cuts = cur, B['cuts']
        if B.get('who'):
            x, W = takes[B.get('take', B['who'])]; k = B.get('take', B['who'])
            parts = [p.split() for p in B['text'].split('|')]
            if len(parts) != len(cuts):
                raise SystemExit(f'beat {bi}: {len(parts)} text parts but {len(cuts)} cuts')
            want = [w for p in parts for w in p]
            i = pos[k]
            goal = [norm(w) for w in want]
            while i + len(want) < len(W) and [norm(w) for w, _, _ in W[i:i + len(want)]] != goal:   # words of the take nobody uses are skipped
                i += 1
            ws = W[i:i + len(want)]
            if [norm(w) for w, _, _ in ws] != goal:
                raise SystemExit(f'beat {bi}: the take "{k}" does not continue with "{" ".join(want)}" (found "{" ".join(w for w, _, _ in W[pos[k]:pos[k] + len(want)])}")')
            pos[k] = i + len(want)
            y, ws, keep = speak(x, ws, B.get('tempo', ep.get('tempo', TEMPO) if B['who'] == 'ich' else 1.0), PITCH.get(B['who'], 1.0), W[i - 1][2] if i else 0.0, W[i + len(want)][1] if i + len(want) < len(W) else 1e9); used[k] += keep
            ws = [(w, a, b) for w, (_, a, b) in zip(want, ws)]   # spelling and punctuation of the script, not of the take
            y = loud(y)   # every sentence equally loud, also the ones the voice mumbles
            s = t0 + B.get('lead', 0.0)
            j = int(s * SR); voice[j:j + len(y)] += y * B.get('gain', 1.0)
            end = s + len(y) / SR
            ws = [(w, s + a, s + b) for w, a, b in ws]
            n = np.cumsum([len(p) for p in parts])[:-1]
            edges = [t0] + [ws[q][1] - 0.04 for q in n] + [end + B.get('tail', 0.1)]
            hop = SR // FPS
            rms = np.array([np.sqrt(np.mean(y[q * hop:(q + 1) * hop] ** 2) + 1e-12) for q in range(-(-len(y) // hop))])
            rms = np.clip(rms / (np.percentile(rms, 90) + 1e-6), 0, 1); rms[rms < 0.15] = 0
            lines.append({'who': B['who'], 't0': round(s, 3), 't1': round(end, 3), 'env': [round(float(v), 2) for v in rms],
                          'text': ' '.join(want), 'words': [[w, round(a, 3), round(b, 3)] for w, a, b in ws]})
        else:
            edges = [t0]
            for c in cuts:
                edges.append(edges[-1] + c['dur'])
        for c, a, b in zip(cuts, edges, edges[1:]):
            shots.append({**c, 't0': round(a, 3), 't1': round(b, 3)})
            if c.get('popup'):   # {"who", "fit", "pieces": ["top"]}: the shop photo of what he or she wears
                p = c['popup']; fit = ep['outfits'][p['who']][p['fit']]; ps = [fit[k] for k in p.get('pieces', ['top'])]
                popups.append({'t0': round(a + p.get('at', 0.1), 3), 'dur': p.get('dur', 2.4), 'name': ps[0][0] + ''.join(' + ' + q[0].replace('New Era v1 ', '') for q in ps[1:]), 'color': ' / '.join(dict.fromkeys(q[1] for q in ps)),
                               'pics': [f'work/shop/{slug(*q)}.png' for q in ps]})
        cur = edges[-1]
    for k, u in used.items():
        bad = [(round(b, 2), round(c, 2)) for (_, b), (c, _) in zip(u, u[1:]) if c < b - 1e-6]
        assert not bad, f'take "{k}": a piece is used twice, you would hear a double syllable at {bad}'
    for k, (_, W) in takes.items():
        if pos[k] < len(W):
            print(f'note: take "{k}" has {len(W) - pos[k]} unused words at the end')
    dur = round(cur, 3)
    for p in popups:
        p['t1'] = round(min(p['t0'] + p.pop('dur'), dur), 3)
    from scipy.io import wavfile
    wavfile.write(os.path.join(ep_dir, 'vo', 'voice.wav'), SR, voice[:int(dur * SR)])
    tl = {'n': ep['n'], 'title': ep['title'], 'format': ep.get('format', 'stadt'), 'hook': {'t1': 2.3, **ep['hook']}, 'next': {'dur': 1.9, **ep['next']}, 'meter': ep.get('meter'), 'gold': ep.get('gold', []), 'fps': FPS, 'dur': dur,
          'scenes': ep['scenes'], 'outfits': ep['outfits'], 'shots': shots, 'lines': lines, 'popups': popups}
    json.dump(tl, open(os.path.join(ep_dir, 'timeline.json'), 'w'), ensure_ascii=False, indent=0)
    spoken = sum(len(L['text'].split()) for L in lines)
    print(f'{dur:.1f}s, {len(shots)} cuts (average {dur / len(shots):.2f}s), {spoken / dur:.2f} words/s, first word at {lines[0]["t0"] + 0.04:.2f}s')
    return tl


if __name__ == '__main__':
    build(sys.argv[1])
