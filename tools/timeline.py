"""episode.json + vo/<take>.mp3/.json -> timeline.json and vo/voice.wav

    python3 tools/timeline.py episodes/001

Every voice speaks its whole part in ONE take (a take split into tiny lines sounds glued together). `beats` walk through
the takes in order: each beat says who speaks and the exact words, with | where the picture cuts. This tool finds the words
in the take, takes the dead air out, sets the pace and derives cuts, captions, mouth movement and popups from the audio.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS, SR = 30, 48000
TAG = re.compile(r'\[[^\]]*\]')
TEMPO = 1.10                 # the narrator, a touch faster than the take
GAP_END, GAP_COMMA = 0.22, 0.08   # what stays of a pause after . ? ! and after a comma
MAXW, MAXC = 4, 24           # caption chunk: words, characters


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


def trim(x, ws):
    """The recogniser stretches the last word of a sentence into the silence: end every word where its sound ends."""
    hop = SR // 100; r = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)]); out = []
    for w, a, b in ws:
        on = np.nonzero(r[int(a * 100):int(np.ceil(b * 100))] > .012)[0]
        out.append((w, a, min(b, a + (on[-1] + 1) / 100 + .03) if len(on) else b))
    return out


def norm(w):
    return re.sub(r'[^\wäöüß]', '', w.lower())


def stretch(y, k):
    if abs(k - 1) < 0.005:
        return y
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=tempo={k:.4f}:formant=preserved',
                          '-f', 'f32le', '-'], input=y.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def speak(x, ws, tempo):
    """Cut the dead air out of one beat of a take. Returns samples and the words on the new clock."""
    # the next word may begin right away: stop at the word's own end plus a short tail, never inside the next word
    keep, a = [], max(0.0, ws[0][1] - 0.04)
    for (w, _, e), (_, s2, _) in zip(ws, ws[1:]):
        air = GAP_END if w[-1] in '.?!:' else GAP_COMMA if w[-1] in ',;' else 0.05
        if s2 - e > air:
            keep.append((a, e + air / 2)); a = s2 - air / 2
    keep.append((a, min(len(x) / SR, ws[-1][2] + 0.09)))
    f = int(0.004 * SR); r = np.linspace(0, 1, f); parts = []
    for a, b in keep:
        y = x[int(a * SR):int(b * SR)].copy(); y[:f] *= r; y[-f:] *= r[::-1]; parts.append(y)
    y = stretch(np.concatenate(parts), tempo)

    def clock(t):
        c = 0.0
        for a, b in keep:
            if t <= b:
                return (c + max(0.0, t - a)) / tempo
            c += b - a
        return c / tempo
    return y, [(w, clock(s), clock(e)) for w, s, e in ws]


def loud(y):
    v = y[np.abs(y) > 0.01]
    return y * (0.12 / (np.sqrt(np.mean(v ** 2)) + 1e-9)) if len(v) else y


def build(ep_dir):
    ep = json.load(open(os.path.join(ep_dir, 'episode.json')))
    cast = json.load(open(os.path.join(ROOT, 'cast.json')))
    takes, pos = {}, {}
    for k in ep['takes']:
        p = os.path.join(ep_dir, 'vo', k)
        x = loud(pcm(p + '.mp3')); takes[k] = (x, trim(x, words_of(p + '.json'))); pos[k] = 0
    voice, shots, lines, subs, popups = np.zeros(SR * 90, np.float32), [], [], [], []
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
            while i < len(W) and norm(W[i][0]) != norm(want[0]):   # words of the take nobody uses are skipped
                i += 1
            ws = W[i:i + len(want)]
            if [norm(w) for w, _, _ in ws] != [norm(w) for w in want]:
                raise SystemExit(f'beat {bi}: the take "{k}" does not continue with "{" ".join(want)}" (found "{" ".join(w for w, _, _ in ws)}")')
            pos[k] = i + len(want)
            y, ws = speak(x, ws, B.get('tempo', TEMPO if B['who'] == 'nino' else 1.0))
            ws = [(w, a, b) for w, (_, a, b) in zip(want, ws)]   # spelling and punctuation of the script, not of the take
            s = t0 + B.get('lead', 0.0)
            j = int(s * SR); voice[j:j + len(y)] += y * B.get('gain', 1.0)
            end = s + len(y) / SR
            ws = [(w, s + a, s + b) for w, a, b in ws]
            n = np.cumsum([len(p) for p in parts])[:-1]
            edges = [t0] + [ws[q][1] - 0.04 for q in n] + [end + B.get('tail', 0.14)]
            hop = SR // FPS
            rms = np.array([np.sqrt(np.mean(y[q * hop:(q + 1) * hop] ** 2) + 1e-12) for q in range(-(-len(y) // hop))])
            rms = np.clip(rms / (np.percentile(rms, 90) + 1e-6), 0, 1); rms[rms < 0.15] = 0
            lines.append({'who': B['who'], 't0': round(s, 3), 't1': round(end, 3), 'env': [round(float(v), 2) for v in rms],
                          'text': ' '.join(want)})
            # captions: up to four words, never across the end of a sentence
            ch = []
            for q, w in enumerate(ws):
                ch.append(w)
                nx = ws[q + 1] if q + 1 < len(ws) else None
                left = next((k for k, v in enumerate(ws[q:]) if v[0][-1] in '.?!:'), len(ws) - 1 - q)   # words until the end of the sentence
                if nx is None or w[0][-1] in '.?!:' or len(ch) >= MAXW or len(' '.join(c[0] for c in ch) + ' ' + nx[0]) > MAXC \
                        or (len(ch) > 2 and w[0][-1] == ',') or (len(ch) > 1 and left == 3 and len(ch) + left > MAXW):   # no lonely last word
                    subs.append({'who': B['who'], 't0': round(ch[0][1], 3), 't1': round(nx[1] if nx else edges[-1], 3),
                                 'w': [[c[0], round(c[1], 3)] for c in ch]})
                    ch = []
        else:
            edges = [t0]
            for c in cuts:
                edges.append(edges[-1] + c['dur'])
        for c, a, b in zip(cuts, edges, edges[1:]):
            shots.append({**c, 't0': round(a, 3), 't1': round(b, 3)})
            for who in c.get('popup', []):
                fit = ep['outfits'][who]
                popups.append({'who': who, 'name': cast[who]['name'], 't0': round(a + 0.12, 3), 'new': bool(c.get('unlock')),
                               'items': [[p['product'], p['color']] for p in fit.values()]})
        cur = edges[-1]
    for k, (_, W) in takes.items():
        if pos[k] < len(W):
            print(f'note: take "{k}" has {len(W) - pos[k]} unused words at the end')
    for p in popups:   # a popup stays while its wearer is on screen
        s = next(s for s in shots if s['t0'] <= p['t0'] < s['t1'])
        i = shots.index(s)
        while i + 1 < len(shots) and p['who'] in shots[i + 1].get('shows', []):
            i += 1
        p['t1'] = round(min(p['t0'] + 3.4, shots[i]['t1'] - (0 if i == len(shots) - 1 else 0.05)), 3)
    dur = round(cur, 3)
    from scipy.io import wavfile
    wavfile.write(os.path.join(ep_dir, 'vo', 'voice.wav'), SR, voice[:int(dur * SR)])
    tl = {'n': ep['n'], 'rule': ep['rule'], 'title': ep['title'], 'hook': ep['hook'], 'next': ep.get('next'), 'fps': FPS, 'dur': dur,
          'shots': shots, 'lines': lines, 'subs': subs, 'popups': popups}
    json.dump(tl, open(os.path.join(ep_dir, 'timeline.json'), 'w'), ensure_ascii=False, indent=0)
    spoken = sum(len(L['text'].split()) for L in lines)
    print(f'{dur:.1f}s, {len(shots)} cuts (average {dur / len(shots):.2f}s), {spoken / dur:.2f} words/s, first word at {lines[0]["t0"] + 0.04:.2f}s')
    return tl


if __name__ == '__main__':
    build(sys.argv[1])
