"""episode.json + vo/*.mp3 (+ vo/*.json word timings) -> timeline.json for the engine and the mixer.

    python3 -I tools/timeline.py episodes/001

Timing comes from the audio: each shot lasts as long as its lines need (plus lead/tail), never
shorter than its `min`. Subtitles, mouth movement and popups are derived here, so the episode
script only says WHAT happens, not WHEN.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30
TAG = re.compile(r'\[[^\]]*\]')


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                         capture_output=True, text=True, check=True).stdout
    return float(out.strip())


def pcm(path, sr=16000):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768, sr


def envelope(path):
    x, sr = pcm(path)
    hop = sr // FPS
    n = len(x) // hop + 1
    rms = np.array([np.sqrt(np.mean(x[i * hop:(i + 1) * hop] ** 2) + 1e-12) for i in range(n)])
    ref = np.percentile(rms, 92) + 1e-6
    e = np.clip(rms / ref, 0, 1.2)
    e = np.where(e < 0.12, 0, e)
    out, v = [], 0.0
    for a in e:   # fast attack, slower release, a little flutter so long vowels don't freeze
        v = a if a > v else v * 0.55 + a * 0.45
        out.append(v)
    out = np.clip(np.array(out), 0, 1)
    flutter = 0.82 + 0.18 * np.sin(np.arange(len(out)) * 2.3)
    return [round(float(v), 2) for v in out * flutter]


def spoken_words(text, words, dur):
    """Word list [(word, start, end)] without audio tags. Uses ElevenLabs timings when present."""
    clean = TAG.sub(' ', text).split()
    if words:
        out, skip = [], False
        for w in words:
            tx = w.get('text', '').strip()
            if not tx:
                continue
            if tx.startswith('['):
                skip = not tx.endswith(']')
                continue
            if skip:
                skip = not tx.endswith(']')
                continue
            out.append((tx, float(w['start']), float(w['end'])))
        if out:
            return out
    # fallback: spread the words over the clip, weighted by length
    if not clean:
        return []
    L = np.array([len(w) + 2 for w in clean], float)
    edges = np.concatenate([[0], np.cumsum(L)]) / L.sum() * dur * 0.92 + dur * 0.04
    return [(w, float(edges[i]), float(edges[i + 1])) for i, w in enumerate(clean)]


def chunks(words, t_line_end):
    """Subtitle chunks: <= 5 words / 30 chars, break after . ? ! and long pauses."""
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        txt = ' '.join(x[0] for x in cur)
        nxt = words[i + 1] if i + 1 < len(words) else None
        brk = (len(cur) >= 5 or len(txt) >= 26 or w[0][-1:] in '.?!' or (nxt and nxt[1] - w[2] > 0.45))
        if brk or nxt is None:
            out.append(cur)
            cur = []
    res = []
    for j, c in enumerate(out):
        t0 = c[0][1]
        t1 = out[j + 1][0][1] if j + 1 < len(out) else t_line_end + 0.3
        res.append({'t0': round(t0, 3), 't1': round(t1, 3), 'w': [[w, round(s, 3)] for w, s, _ in c]})
    return res


def textures(ep_dir, ep, cast):
    """Run tex.py for every shop piece; return engine outfits {who: {top: {...}, bottom: {...}}}."""
    out = {}
    for who, fit in (ep.get('outfits') or {}).items():
        if not cast.get(who, {}).get('patissier') and not fit.get('private'):
            raise SystemExit(f'{who} may not wear Pâtissier (cast.json patissier=false)')
        o = {}
        for part in ('top', 'bottom'):
            p = fit.get(part)
            if not p:
                continue
            d = f'tex/{who}_{part}'
            full = os.path.join(ep_dir, d)
            meta_f = os.path.join(full, 'top.json' if part == 'top' else 'bot.json')
            if not os.path.exists(meta_f):
                args = ['python3', '-I', os.path.join(ROOT, 'tools/tex.py'), full, part, p['img']]
                title = p['product'].lower()
                if part == 'top' and 'backprinted' in title:
                    args.append('--back')
                if part == 'bottom' and 'shorts' in title:
                    args.append('--short')
                subprocess.run(args, check=True, capture_output=True)
            meta = json.load(open(meta_f))
            e = {'shop': d}
            if part == 'top':
                t = p['product'].lower()
                e['sleeve'] = meta['sleeve']
                e['hood'] = ('zipper' in t or 'hoodie' in t) and 'tech' not in t
                e['type'] = 'zip'
            else:
                e['length'] = meta['length']
            o[part] = e
        out[who] = {'outfit': o}
    return out


def build(ep_dir):
    ep = json.load(open(os.path.join(ep_dir, 'episode.json')))
    cast = json.load(open(os.path.join(ROOT, 'cast.json')))
    shots, lines, subs = [], [], []
    cur = 0.0
    for si, s in enumerate(ep['shots']):
        t0 = cur
        k = t0 + s.get('lead', 0.35 if s.get('lines') else 0)
        for li, L in enumerate(s.get('lines', [])):
            vo = os.path.join(ep_dir, 'vo', f"{L['id']}.mp3")
            if not os.path.exists(vo):
                raise SystemExit(f'missing voice file {vo}')
            dur = probe(vo)
            wj = os.path.join(ep_dir, 'vo', f"{L['id']}.json")
            words = json.load(open(wj)).get('words') if os.path.exists(wj) else None
            k += L.get('pause', 0) - L.get('overlap', 0)
            ws = [(w, k + a, k + b) for w, a, b in spoken_words(L['text'], words, dur)]
            line = {'who': L['who'], 'id': L['id'], 't0': round(k, 3), 't1': round(k + dur, 3), 'shot': si,
                    'env': envelope(vo), 'text': TAG.sub('', L['text']).strip()}
            for key in ('brow', 'mood'):
                if key in L:
                    line[key] = L[key]
            lines.append(line)
            subs += chunks(ws, k + dur)
            k += dur + L.get('gap', 0.2)
        end = max(k - 0.2 + s.get('tail', 0.45) if s.get('lines') else k, t0 + s.get('min', 1.6))
        cur = end
        if s.get('lines') and lines[-1]['t1'] <= end:   # no subtitle of this shot over the next one (a negative tail = J-cut keeps it)
            subs[-1]['t1'] = min(subs[-1]['t1'], round(end, 3))
        shots.append({'t0': round(t0, 3), 't1': round(end, 3), 'set': s['set'], 'cam': s.get('cam', {'preset': 'wide'}),
                      'actors': s.get('actors', {}), 'flags': s.get('flags', []), 'trans': s.get('trans'),
                      'sfx': s.get('sfx', [])})
    # hook + title stay up until 3 s, or until the first line needs the subtitle space
    intro = min(3.0, lines[0]['t0'] - 0.1 if lines else 3.0)
    # popups: first shot about every Pâtissier wearer, once the hook text (same corner) is gone
    first = []
    outfits = ep.get('outfits') or {}
    for who, fit in outfits.items():
        for sh in shots:
            A = sh['actors'].get(who)
            on = sh['cam'].get('on')
            if not A or (on and who not in on):   # on: one id or a list of ids
                continue
            t0 = max(sh['t0'] + 0.35, sh['t0'] + (A.get('enter') or 0) + 0.3)
            if t0 < intro:
                continue
            first.append((t0, who, fit))
            break
    popups = []
    for t0, who, fit in sorted(first, key=lambda x: x[0]):   # screen order: an early wearer never waits behind a later one
        if popups and t0 < popups[-1]['t1'] + 0.15:
            t0 = popups[-1]['t1'] + 0.15
        items = [[fit[p]['product'], fit[p]['color']] for p in ('top', 'bottom') if fit.get(p)]
        popups.append({'who': who, 'name': cast[who]['name'].split()[-1].upper(), 't0': round(t0, 3), 't1': round(t0 + 2.8, 3), 'items': items})
    last = shots[-1]['t1']
    tl = {
        'n': ep['n'], 'title': ep['title'], 'hook': ep.get('hook', ''), 'next': ep.get('next', ''), 'fps': FPS,
        'cast': textures(ep_dir, ep, cast), 'shots': shots, 'lines': lines, 'subs': subs, 'popups': popups,
        'title_card': {'t0': 0.5, 't1': intro},
        'hook_t1': intro,
        'end': {'t0': round(last, 3), 't1': round(last + 2.4, 3)},
        'dur': round(last + 2.4, 3),
    }
    json.dump(tl, open(os.path.join(ep_dir, 'timeline.json'), 'w'), ensure_ascii=False)
    return tl


if __name__ == '__main__':
    tl = build(sys.argv[1])
    print(f"duration {tl['dur']:.1f}s, {len(tl['shots'])} shots, {len(tl['lines'])} lines, {len(tl['popups'])} popups")
