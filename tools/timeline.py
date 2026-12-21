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

# Tempo (owner, 2026-12-13: "way more fast paced, more camera cuts"). Air around the lines is scaled by PACE;
# every shot longer than MAXSEG is split into sub-shots that cut between angles (see cover()).
PACE = 0.6                      # lead/tail/gap multiplier (deliberate leads > 0.6 s and J-cuts stay as written)
MINSEG, MAXSEG, TARGET = 0.8, 2.1, 1.5
BEAT = 60 / 140 / 2               # 8th note of the beat in audio.py (BPM 140)
OPEN, OPEN_MAX = 6.0, 1.4      # TikTok viewers leave before second 6 (bible, 13.12.): cut even faster there
# Story mode (owner, 2026-12-18: "too much whispering, way more fast paced, bam bam bam, the storylines are confusing";
# reference: the "in this town" / huss huss huss videos). A narrator tells the episode without a pause, one cut per phrase.
RATE, RATE_MAX = 19.0, 1.4      # spoken characters per second to reach, and the most a clip is sped up for it
# Film mode (owner, 2026-12-18, after Folge 14: "too much brainrot, more gangster film, calmer, still fast cuts"): the same
# beats, but a calm voice-over keeps its own breath; only dead air goes.
FILM_RATE, FILM_RATE_MAX = 14.5, 1.12
POP = 2.8                       # seconds an outfit popup stays up (story mode: 2.0)
SPLIT = {'close', 'medium', 'two', 'wide', 'low', 'ots', 'fit'}   # establish, custom and insert play whole
LADDER = ['medium', 'tight', 'close']                            # tight = close with a 30 degree lens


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


def tighten(ep_dir, L, words, film=False):
    """Story mode: cut the air out of a voice clip and speed it up to RATE -> vo/<id>.fast.wav (the mp3 stays as it is).
    Returns the word list on the new clock."""
    sr, src = 48000, os.path.join(ep_dir, 'vo', f"{L['id']}.mp3")
    x, _ = pcm(src, sr)
    keep, a = [], max(0.0, words[0][1] - 0.03)
    for (w, _, e), (_, s2, _) in zip(words, words[1:]):
        air = (0.3 if film else 0.1) if w[-1:] in '.?!' else (0.12 if film else 0.05)   # what stays of a gap between two words
        if s2 - e > air:
            keep.append((a, e + air / 2)); a = s2 - air / 2
    keep.append((a, min(len(x) / sr, words[-1][2] + 0.08)))
    f = int(0.004 * sr); ramp = np.linspace(0, 1, f); parts = []
    for a, b in keep:
        y = x[int(a * sr):int(b * sr)].copy(); y[:f] *= ramp; y[-f:] *= ramp[::-1]; parts.append(y)
    y = np.concatenate(parts)
    rate = sum(len(w) + 1 for w, _, _ in words) / (len(y) / sr)
    k = L.get('speed') or float(np.clip((FILM_RATE if film else RATE) / rate, 1.0, FILM_RATE_MAX if film else RATE_MAX))
    dst = os.path.join(ep_dir, 'vo', f"{L['id']}.fast.wav")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af',
                    f"rubberband=tempo={k:.4f}:pitch={L.get('pitch', 1.0)}:formant=preserved", '-c:a', 'pcm_s16le', dst],
                   input=y.astype(np.float32).tobytes(), check=True)

    def clock(t):
        c = 0.0
        for a, b in keep:
            if t <= b:
                return (c + max(0.0, t - a)) / k
            c += b - a
        return c / k
    return dst, [(w, clock(s), clock(e)) for w, s, e in words]


def story(ep_dir, ep):
    """`beats` -> shots, lines, subs. A beat is one spoken line (text with | where the picture cuts) plus one cut per part,
    or cuts with their own `dur` when nobody speaks."""
    shots, lines, subs, cur, base, film = [], [], [], 0.0, {}, ep['style'] == 'film'
    for bi, B in enumerate(ep['beats']):
        L, cuts = B.get('line'), B['cuts']
        t0 = cur
        if L:
            parts = [x.split() for x in TAG.sub(' ', L['text']).split('|')]
            if len(parts) != len(cuts):
                raise SystemExit(f"beat {bi + 1}: {len(parts)} text parts but {len(cuts)} cuts")
            vo = os.path.join(ep_dir, 'vo', f"{L['id']}.mp3")
            if not os.path.exists(vo):
                raise SystemExit(f'missing voice file {vo}')
            wj = os.path.join(ep_dir, 'vo', f"{L['id']}.json")
            raw = json.load(open(wj)).get('words') if os.path.exists(wj) else None
            src, ws = tighten(ep_dir, L, spoken_words(L['text'].replace('|', ' '), raw, probe(vo)), film)
            k = t0 + B.get('lead', 0.06 if film else 0.0)
            ws = [(w, k + a, k + b) for w, a, b in ws]
            n = [len(x) for x in parts]
            if sum(n) != len(ws):
                raise SystemExit(f"beat {bi + 1}: {sum(n)} words in the text, {len(ws)} in the voice timings")
            idx = np.cumsum(n)[:-1]
            edges = [t0] + [ws[i][1] - 0.03 for i in idx] + [k + probe(src) + B.get('tail', 0.22 if film else 0.04)]
            lines.append({'who': L['who'], 'id': L['id'], 't0': round(k, 3), 't1': round(k + probe(src), 3), 'shot': len(shots),
                          'env': envelope(src), 'text': TAG.sub('', L['text']).replace('|', '').strip(), 'fast': True,
                          **{q: L[q] for q in ('brow', 'mood', 'vo', 'tel') if q in L}})
            if film:   # short phrases that build up, like film subtitles
                subs += chunks(ws, edges[-1] - 0.3)
            for i, (w, a, _) in enumerate([] if film else ws):   # one word at a time
                subs.append({'t0': round(a, 3), 't1': round(ws[i + 1][1] if i + 1 < len(ws) else edges[-1], 3), 'w': [[w, round(a, 3)]],
                             **({'big': True} if L.get('big') else {})})
        else:
            edges = [t0]
            for c in cuts:
                edges.append(edges[-1] + c['dur'])
        for c, a, b in zip(cuts, edges, edges[1:]):
            base = {**({} if 'set' in c and c['set'] != base.get('set') else {q: base[q] for q in ('set', 'actors', 'flags') if q in base}), **c}
            cam = dict(base['cam']); on, pre = cam.get('on'), cam.get('preset')
            sh = {'t0': round(a, 3), 't1': round(b, 3), 'set': base['set'], 'cam': cam, 'actors': base.get('actors', {}), 'flags': base.get('flags', []),
                  'trans': c.get('trans'), 'sfx': c.get('sfx', [])}
            for q in ('bam', 'drop', 'count', 'goal', 'card', 'freeze'):
                if q in c:
                    sh[q] = c[q]
            if pre in LADDER and isinstance(on, str):   # if the angle hides the subject, --vis takes the next one that does not
                side = cam.get('side', 0.35)
                sh['alts'] = [cam] + [{**cam, 'side': x} for x in (-side, 0.0, 0.5, -0.5)] + [{**cam, 'preset': 'close' if pre == 'medium' else 'medium'}]
            shots.append(sh)
        cur = edges[-1]
    return shots, lines, subs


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


def cut_points(t0, t1, cands, first):
    """Cut times inside [t0, t1]: segments MINSEG..MAXSEG long, preferring pauses and line starts near TARGET."""
    pts, s = [], t0
    mx = lambda s: OPEN_MAX if s < OPEN - 0.5 else MAXSEG
    while t1 - s > mx(s):
        lo = s + (first if not pts else MINSEG)
        hi, tgt = s + mx(s), min(TARGET, mx(s) - 0.2)
        ok = [(c, w) for c, w in cands if lo <= c <= hi and t1 - c >= MINSEG]
        if ok:
            c = max(ok, key=lambda x: x[1] - 0.3 * abs(x[0] - s - tgt))[0]
        else:
            later = [c for c, _ in cands if hi < c <= hi + 0.4 and t1 - c >= MINSEG]
            if later:
                c = min(later)
            elif t1 - lo >= MINSEG:
                c = max(lo, s + min(tgt, (t1 - s) / 2))   # no pause near: cut on time, mid-phrase (the voice runs on)
            else:
                break
        g = round(c / BEAT) * BEAT   # cut on the music's 8th-note grid when it is close
        if abs(g - c) <= 0.09 and g - s >= MINSEG * 0.85 and t1 - g >= MINSEG * 0.85:
            c = g
        pts.append(round(c, 3))
        s = c
    return pts


def present(A, a, b):
    """Is this actor on screen for the whole sub-shot [a, b] (seconds since the shot started)?"""
    return (A.get('enter') or 0) <= a + 0.05 and (A.get('exit') is None or A['exit'] >= b)


def cam_of(base, kind, who, side=None):
    c = {k: v for k, v in base.items() if k not in ('shake', 'move', 'fov', 'from', 'axis', 'up', 'pos', 'look')}
    c['on'] = who
    if kind == 'tight':
        c.update(preset='close', fov=30)
    else:
        c['preset'] = kind
    if side is not None:
        c['side'] = side
    return c


def cover(shots, lines, cands):
    """Split long shots into sub-shots with alternating angles: speaker, reaction, punch-in/out.
    Each sub-shot keeps the original staging (`off` = seconds into the original shot, so walks, entrances and
    the trunk keep their timing) and lists `alts`; `render.mjs --vis` keeps the first angle that passes."""
    out, remap = [], {}
    for i, s in enumerate(shots):
        remap[i] = len(out)
        c = s['cam']
        pre = c.get('preset', 'wide')
        if pre not in SPLIT or s['t1'] - s['t0'] <= (OPEN_MAX if s['t0'] < OPEN - 0.5 else MAXSEG):
            out.append(s)
            continue
        pts = cut_points(s['t0'], s['t1'], [x for x in cands if s['t0'] < x[0] < s['t1']], 1.6 if pre == 'fit' else MINSEG)
        if not pts:
            out.append(s)
            continue
        edges = [s['t0'], *pts, s['t1']]
        on = c.get('on')
        on = on if isinstance(on, list) else [on] if on else list(s['actors'])
        group = len(on) >= 2 or pre in ('two', 'wide')
        out.append({**s, 't1': edges[1]})
        for j in range(1, len(edges) - 1):
            a, b = edges[j], edges[j + 1]
            off = a - s['t0']
            avail = [x for x, A in s['actors'].items() if present(A, off, b - s['t0'])]
            L = max(lines, key=lambda L: min(b, L['t1']) - max(a, L['t0']), default=None)
            if L and min(b, L['t1']) - max(a, L['t0']) <= 0:
                L = None
            spk = L['who'] if L and L['who'] in avail else None
            starts = bool(L) and abs(L['t0'] - a) <= 0.35
            listeners = [x for x in avail if x != spk]
            subj = on[0] if on[0] in avail else (avail[0] if avail else None)
            side = c.get('side', 0.35)
            if not subj:
                out.append({**s, 't0': a, 't1': b, 'off': round(off, 3), 'trans': None, 'sfx': [], 'auto': True})
                continue
            if group:                        # speaker on a new line or every other cut, the listener's reaction in between
                if spk and (starts or j % 2):
                    who, kind = spk, 'close'
                elif listeners:
                    who, kind = listeners[j % len(listeners)], 'close'
                else:
                    who, kind = subj, 'medium'
            elif pre == 'ots':
                who, kind = (spk if spk in (on[0], c.get('from')) else on[0]), 'close'
            elif listeners and spk == subj and not starts and j % 2 == 0:
                who, kind = listeners[0], 'close'   # reaction mid-line
            else:
                who = subj
                lad = [x for x in LADDER if x != pre] if pre in LADDER else ['close', 'medium']
                kind = lad[(j - 1) % len(lad)]
            pick = cam_of(c, kind, who)
            if j % 3 == 0:
                pick['move'] = 'snap'   # lens punch-in on every third cut
            alts = [pick, cam_of(c, kind, who, -side if abs(side) > 0.05 else 0.4)]
            alts += [cam_of(c, k, who) for k in LADDER if k != kind]
            if who == subj:
                alts.append({k: v for k, v in c.items() if k != 'shake'})
            out.append({**s, 't0': a, 't1': b, 'cam': pick, 'alts': alts, 'off': round(off, 3),
                        'trans': None, 'sfx': [], 'auto': True})
    for L in lines:
        L['shot'] = remap[L['shot']]
    return out


def build(ep_dir):
    ep = json.load(open(os.path.join(ep_dir, 'episode.json')))
    cast = json.load(open(os.path.join(ROOT, 'cast.json')))
    shots, lines, subs, cands = [], [], [], []
    cur = 0.0
    fast, film = ep.get('style') in ('story', 'film'), ep.get('style') == 'film'   # fast: the episode is written in beats
    pop = 2.4 if film else 2.0 if fast else POP
    tight = lambda v: v * PACE if 0 < v <= 0.6 else v
    for si, s in enumerate([] if fast else ep['shots']):
        t0 = cur
        k = t0 + tight(s.get('lead', 0.35 if s.get('lines') else 0))
        for li, L in enumerate(s.get('lines', [])):
            if li:
                cands.append((k + L.get('pause', 0) - L.get('overlap', 0) - 0.05, 1.3 if L['who'] != s['lines'][li - 1]['who'] else 1.0))
            vo = os.path.join(ep_dir, 'vo', f"{L['id']}.mp3")
            if not os.path.exists(vo):
                raise SystemExit(f'missing voice file {vo}')
            dur = probe(vo)
            wj = os.path.join(ep_dir, 'vo', f"{L['id']}.json")
            words = json.load(open(wj)).get('words') if os.path.exists(wj) else None
            k += L.get('pause', 0) - L.get('overlap', 0)
            ws = [(w, k + a, k + b) for w, a, b in spoken_words(L['text'], words, dur)]
            for (w, _, e), (_, s2, _) in zip(ws, ws[1:]):   # cut on a pause, just before the next phrase
                gap = s2 - e
                cands.append((s2 - 0.05 if gap >= 0.08 else (e + s2) / 2, min(gap, 0.6) + (0.4 if w[-1:] in '.?!…,' else 0)))
            line = {'who': L['who'], 'id': L['id'], 't0': round(k, 3), 't1': round(k + dur, 3), 'shot': si,
                    'env': envelope(vo), 'text': TAG.sub('', L['text']).strip()}
            for key in ('brow', 'mood'):
                if key in L:
                    line[key] = L[key]
            lines.append(line)
            subs += chunks(ws, k + dur)
            k += dur + tight(L.get('gap', 0.2))
        tail = s.get('tail', 0.45)
        end = max(k - tight(s['lines'][-1].get('gap', 0.2)) + tight(tail) if s.get('lines') else k, t0 + s.get('min', 1.0))
        cur = end
        if s.get('lines') and lines[-1]['t1'] <= end:   # no subtitle of this shot over the next one (a negative tail = J-cut keeps it)
            subs[-1]['t1'] = min(subs[-1]['t1'], round(end, 3))
        shots.append({'t0': round(t0, 3), 't1': round(end, 3), 'set': s['set'], 'cam': s.get('cam', {'preset': 'wide'}),
                      'actors': s.get('actors', {}), 'flags': s.get('flags', []), 'trans': s.get('trans'),
                      'sfx': s.get('sfx', [])})
    shots, lines, subs = story(ep_dir, ep) if fast else (cover(shots, lines, cands), lines, subs)
    # hook + title stay up until 3 s, or until the first line needs the subtitle space
    intro = min(3.0, lines[0]['t0'] - 0.1 if lines else 3.0)
    # the POV hook sits at the top, clear of the subtitles: it stays up for the first seconds even when the first
    # line starts at once (Writers Room 13.12.: first line within 0.5 s); popups wait for it (same corner)
    hook_t1 = max(intro, 2.6)
    # popups: one per Pâtissier wearer, placed where the wearer stays on screen for most of its 2.8 s
    # (with cuts every 1-2 s a popup spans several shots; it must never sit on someone else, least of all a fake)
    def on_cam(sh, who):
        on = sh['cam'].get('on')
        on = on if isinstance(on, list) else [on] if on else list(sh['actors'])
        return who in on and who in sh['actors']

    def frac(t0, who):
        return sum(max(0, min(t0 + pop, sh['t1']) - max(t0, sh['t0'])) for sh in shots if on_cam(sh, who)) / pop

    def starts(who):
        for sh in shots:
            if on_cam(sh, who):
                e = (sh['actors'][who].get('enter') or 0) - sh.get('off', 0)
                yield sh['t0'] + (0.05 if fast else max(0.2, e + 0.3))

    def in_fit(t, who):   # the wearer's own `fit` tilt-up is the outfit reveal: the popup belongs there
        return any(sh['cam'].get('preset') == 'fit' and sh['t0'] <= t < sh['t1'] and on_cam(sh, who) for sh in shots)

    def best(who, busy):
        ok = [t for t in starts(who) if t >= busy + 0.15 and t + pop <= last_t]
        good = [t for t in ok if frac(t, who) >= (0.8 if fast else 0.6)]
        return next((t for t in good if in_fit(t, who)), next(iter(good), max(ok, key=lambda t: frac(t, who), default=None)))

    outfits = ep.get('outfits') or {}
    popups, busy, last_t, todo = [], hook_t1, shots[-1]['t1'], list(outfits)
    while todo:   # whoever has the earliest good moment goes first
        cand = [(t, w) for w in todo if (t := best(w, busy)) is not None]
        if not cand:
            break
        t0, who = min(cand)
        todo.remove(who)
        fit = outfits[who]
        items = [[fit[p]['product'], fit[p]['color']] for p in ('top', 'bottom') if fit.get(p)]
        popups.append({'who': who, 'name': cast[who]['name'].split()[-1].upper(), 't0': round(t0, 3), 't1': round(t0 + pop, 3), 'items': items})
        busy = t0 + pop
    for p in popups:   # an auto cut inside a popup goes to the wearer (a reaction) when they are in the shot
        for sh in shots:
            if sh.get('auto') and sh['t1'] > p['t0'] and sh['t0'] < p['t1'] and not on_cam(sh, p['who']) \
                    and p['who'] in sh['actors'] and present(sh['actors'][p['who']], sh['off'], sh['off'] + sh['t1'] - sh['t0']):
                w = cam_of(sh['cam'], 'close', p['who'])
                sh['alts'] = [w, cam_of(sh['cam'], 'medium', p['who'])] + sh.get('alts', [sh['cam']])
                sh['cam'] = w
    last = shots[-1]['t1']
    card = 2.0 if film else 1.6 if fast else 2.4   # end card
    tl = {
        'n': ep['n'], 'title': ep['title'], 'hook': ep.get('hook', ''), 'next': ep.get('next', ''), 'fps': FPS,
        'cast': textures(ep_dir, ep, cast), 'shots': shots, 'lines': lines, 'subs': subs, 'popups': popups,
        'title_card': {'t0': 0.5, 't1': 0.0 if fast else intro},   # story mode opens on the story, not on a title
        'hook_t1': hook_t1,
        **({'style': ep['style'], 'counter': ep.get('counter')} if fast else {}),
        'end': {'t0': round(last, 3), 't1': round(last + card, 3)},
        'dur': round(last + card, 3),
    }
    json.dump(tl, open(os.path.join(ep_dir, 'timeline.json'), 'w'), ensure_ascii=False)
    return tl


if __name__ == '__main__':
    tl = build(sys.argv[1])
    print(f"duration {tl['dur']:.1f}s, {len(tl['shots'])} shots, {sum(len(TAG.sub('', L['text'])) + 1 for L in tl['lines']) / tl['end']['t0']:.1f} characters/s, {len(tl['lines'])} lines, {len(tl['popups'])} popups")
