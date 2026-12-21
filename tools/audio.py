"""Mix an episode: set ambience, voices (with room sound), sfx and a synthesized beat that stays up front.

    python3 -I tools/audio.py episodes/001     -> episodes/001/mix.wav (48 kHz stereo, 24 bit, -14 LUFS)

Everything is synthesized (no samples, no downloads) except the ElevenLabs voice files.
Shot sfx names: siren, door, whoosh, hit, riser, click, phone, cash, trunk, knock, steps, ding.
"""
import json
import os
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000


def bp(x, lo, hi, o=4): return sosfilt(butter(o, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
def lp(x, f, o=4): return sosfilt(butter(o, f, 'lowpass', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'highpass', fs=SR, output='sos'), x)


def high_shelf(x, f0, gain_db, q=0.7):
    """RBJ biquad high shelf"""
    A = 10 ** (gain_db / 40); w = 2 * np.pi * f0 / SR; al = np.sin(w) / (2 * q); c = np.cos(w); r = 2 * np.sqrt(A) * al
    b = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)]
    a = [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]
    return sosfilt(np.array([b + a]) / a[0], x)


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def reverb(x, secs, wet, rng):
    if wet <= 0:
        return x
    n = int(SR * secs)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (SR * secs / 6))
    ir = lp(ir, 4500)
    y = fftconvolve(x, ir)[:len(x)]
    y *= (np.sqrt(np.mean(x ** 2)) + 1e-9) / (np.sqrt(np.mean(y ** 2)) + 1e-9)
    return (1 - wet) * x + wet * y


def load_voice(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.int16).astype(np.float64) / 32768
    x = high_shelf(hp(x, 85), 3500, 2.5)   # no rumble, a little presence so lines cut through on phone speakers
    rms = np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2) + 1e-9) if np.any(np.abs(x) > 0.01) else 0.1
    return x * (0.12 / rms)   # same loudness for every line


ROOM = {'kitchen': (0.45, 0.07), 'revier': (0.6, 0.08), 'spaeti': (0.5, 0.07), 'treppenhaus': (1.4, 0.18),
        'fenster': (0.3, 0.04), 'block_night': (0.9, 0.04), 'backstube': (0.7, 0.09)}   # light rooms: dry voices stay clear after platform re-encode


def ambience(kind, n, rng, t):
    w = rng.standard_normal(n)
    if kind == 'rain':
        drops = np.zeros(n); i = rng.integers(0, n, max(1, n // 50)); drops[i] = rng.uniform(.2, 1, len(i))
        return bp(w, 900, 9000) * 0.06 + bp(drops, 2000, 9000) * 0.3 + lp(rng.standard_normal(n), 140) * 0.35
    if kind == 'room':
        return (np.sin(2 * np.pi * 50 * t) * .5 + np.sin(2 * np.pi * 100 * t) * .3) * 0.012 + lp(w, 300) * 0.02
    if kind == 'office':
        return (np.sin(2 * np.pi * 100 * t) * .4 + np.sin(2 * np.pi * 200 * t) * .2 + np.sin(2 * np.pi * 300 * t) * .1) * 0.012 + bp(w, 200, 1200) * 0.012
    if kind == 'shop':
        return (np.sin(2 * np.pi * 60 * t) * .5 + np.sin(2 * np.pi * 120 * t) * .25) * 0.014 + lp(w, 500) * 0.02 + bp(w, 1000, 4000) * 0.004
    if kind == 'stair':
        return lp(w, 220) * 0.03 + np.sin(2 * np.pi * 50 * t) * 0.006
    return lp(w, 200) * 0.02


def sfx(name, n, rng):
    """returns a short mono clip"""
    L = {'siren': 4.0, 'door': 0.9, 'whoosh': 0.6, 'hit': 2.2, 'riser': 1.2, 'click': 0.1, 'phone': 1.3, 'cash': 0.6, 'trunk': 1.0, 'knock': 0.9, 'steps': 2.0, 'ding': 1.6, 'bam': 0.5, 'slap': 0.3}[name]
    m = int(L * SR); tt = np.arange(m) / SR; w = rng.standard_normal(m)
    if name == 'siren':
        f = np.where((tt // 0.64) % 2 == 0, 587.0, 440.0)
        s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .5 + np.sin(2 * np.pi * np.cumsum(f) / SR) * .5
        return lp(s, 1600) * 0.06 * smooth(0, 0.6, tt) * (1 - smooth(L - 0.8, L, tt))
    if name == 'door':
        thud = np.sin(2 * np.pi * 70 * tt) * np.exp(-tt * 18) * 0.5
        creak = bp(np.sign(np.sin(2 * np.pi * (300 + 120 * np.sin(tt * 9)) * tt)) * 0.3 + w * 0.1, 400, 2500) * np.exp(-tt * 4) * 0.08
        return thud + creak
    if name == 'whoosh':
        return bp(w, 300, 3000) * smooth(0, L, tt) ** 2 * 0.25
    if name == 'hit':
        f = 85 * np.exp(-tt * 1.6) + 38
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 1.7) * 0.7 + bp(w, 60, 400) * np.exp(-tt * 9) * 0.2
    if name == 'riser':
        return bp(w, 400, 4000) * smooth(0, L, tt) ** 3 * 0.12
    if name == 'click':
        return hp(w * np.exp(-tt * 400), 1500) * 0.5
    if name == 'phone':
        env = ((tt % 0.45) < 0.3).astype(float) * (tt < 1.2)
        return bp(np.sign(np.sin(2 * np.pi * 180 * tt)), 150, 900) * env * 0.08
    if name == 'cash':
        s = np.zeros(m)
        for k in range(9):
            i = int((0.04 + k * 0.055) * SR); s[i:i + 900] += rng.standard_normal(900) * np.exp(-np.arange(900) / 180)
        return hp(s, 2500) * 0.12
    if name == 'trunk':
        return np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 10) * 0.5 + bp(w, 800, 3000) * np.exp(-tt * 20) * 0.1
    if name == 'knock':
        s = np.zeros(m)
        for k in range(3):
            i = int(k * 0.2 * SR); s[i:i + 2400] += np.sin(2 * np.pi * 120 * np.arange(2400) / SR) * np.exp(-np.arange(2400) / 300)
        return s * 0.5
    if name == 'bam':   # punch on a cut: short low thump with a clap on top
        f = 120 * np.exp(-tt * 14) + 46
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9) * 0.6 + bp(w, 900, 5000) * np.exp(-tt * 38) * 0.22
    if name == 'slap':   # dough on the bench
        return np.sin(2 * np.pi * 95 * tt) * np.exp(-tt * 26) * 0.55 + bp(w, 350, 3200) * np.exp(-tt * 45) * 0.4
    if name == 'ding':
        return (np.sin(2 * np.pi * 2093 * tt) * .6 + np.sin(2 * np.pi * 4186 * tt) * .25) * np.exp(-tt * 3.2) * 0.22
    if name == 'steps':
        s = np.zeros(m)
        for k in range(int(L / 0.5)):
            i = int(k * 0.5 * SR); s[i:i + 2000] += lp(rng.standard_normal(2000), 700) * np.exp(-np.arange(2000) / 250)
        return s * 0.3
    return np.zeros(m)


BPM = 140   # timeline.py snaps auto cuts to this grid (8th notes from t = 0)
MOTIF = [(0, 12), (3, 15), (6, 19), (10, 17)]   # "Always cooking" bell theme: (16th step, semitones over the root)


def beat(n, seed, dur, club=False):
    """dark half-time trap, ~70 bpm feel (140 bpm grid); club = the same theme with a driving full-time club kick, claps
    on 2 and 4 and open off-beat hats (story mode). Returns (low, top): kick + 808, and snare/hats/pad/bell,
    so the voices can duck the top hard and leave the low end punching."""
    rng = np.random.default_rng(seed)
    out = np.zeros(n)
    low = np.zeros(n)
    spb = 60 / BPM  # 16th = spb/4
    s16 = spb / 4
    roots = [55.0, 43.65, 49.0, 41.2]   # A1 F1 G1 E1
    rng.shuffle(roots[1:])
    bar = spb * 4
    tt = lambda m: np.arange(m) / SR

    def add(at, clip, g=1.0, to=out):
        i = int(at * SR)
        if i >= n:
            return
        j = min(n, i + len(clip)); to[i:j] += clip[:j - i] * g

    kick_pat = [0, 4, 8, 11, 14] if club else [0, 10] if seed % 2 else [0, 7, 10]
    hat_rolls = rng.integers(0, 4)
    for b in range(int(dur / bar) + 1):
        b0 = b * bar
        root = roots[b % 4]
        for s in kick_pat:
            m = int(0.5 * SR); x = tt(m); f = 110 * np.exp(-x * 30) + root
            add(b0 + s * s16, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 6), 0.55, low)
            m = int(1.1 * SR); x = tt(m)
            add(b0 + s * s16, np.tanh(2 * np.sin(2 * np.pi * root * x)) * np.exp(-x * (5 if club else 2.2)) * 0.5, 0.45, low)
        for h in (2, 6, 10, 14) if club else ():   # open hat between the beats
            m = int(0.16 * SR); x = tt(m); add(b0 + h * s16, hp(rng.standard_normal(m), 6500) * np.exp(-x * 24), 0.13)
        for c in (4, 12) if club else (8,):
            m = int(0.25 * SR); x = tt(m)
            add(b0 + c * s16, bp(rng.standard_normal(m), 900, 6000) * np.exp(-x * 22) + np.sin(2 * np.pi * 190 * x) * np.exp(-x * 30) * .4, 0.35)
        for h in range(16):
            if h % 2 == 0 or (b % 4 == hat_rolls and h > 11):
                m = int(0.05 * SR); x = tt(m)
                add(b0 + h * s16, hp(rng.standard_normal(m), 7000) * np.exp(-x * 90), 0.14 if h % 4 == 0 else 0.09)
        m = int(bar * SR); x = tt(m)   # pad: minor triad on the root, slow attack
        ch = sum(np.sin(2 * np.pi * root * 4 * r * x + k) for k, r in enumerate([1, 1.189, 1.498]))
        add(b0, lp(ch, 1200) * smooth(0, 0.6, x) * (1 - smooth(bar - 0.3, bar, x)) * 0.05)
        if b % 4 != 3:   # theme bell, rests every fourth bar
            for step, semi in MOTIF:
                f = root * 4 * 2 ** (semi / 12); m = int(0.9 * SR); x = tt(m)
                add(b0 + step * s16, np.sin(2 * np.pi * f * x + 1.3 * np.sin(2 * np.pi * f * 2.76 * x) * np.exp(-x * 9)) * np.exp(-x * 4.5), 0.075)
    return low, out


MUSIC = 0.4   # music gain (0.32 with 65 % ducking and a muffled opening until 13.12.; 0.6 on 14.12. was too loud against the voices)


def mix(ep_dir):
    tl = json.load(open(os.path.join(ep_dir, 'timeline.json')))
    dur = tl['dur']
    n = int(dur * SR) + SR // 10
    t = np.arange(n) / SR
    rng = np.random.default_rng(tl['n'] * 7919 + 13)
    amb_kind = {'kitchen': 'room', 'block_night': 'rain', 'fenster': 'rain', 'revier': 'office', 'spaeti': 'shop', 'treppenhaus': 'stair', 'backstube': 'shop'}
    bed = np.zeros(n)
    amb_cache = {}
    runs = []   # one ambience run per stretch in the same set: cuts inside a place must not pump the room tone
    for s in tl['shots']:
        k = amb_kind.get(s['set'], 'room')
        if runs and runs[-1][0] == k and abs(runs[-1][2] - s['t0']) < 1e-3:
            runs[-1][2] = s['t1']
        else:
            runs.append([k, s['t0'], s['t1']])
    for k, a, b in runs:
        if k not in amb_cache:
            amb_cache[k] = ambience(k, n, rng, t)
        g = np.clip((t - a) / 0.06 + 1, 0, 1) * np.clip((b - t) / 0.06 + 1, 0, 1) * ((t >= a - 0.06) & (t < b + 0.06))
        bed += amb_cache[k] * g
    bed *= np.clip((tl['end']['t0'] + 0.4 - t) / 0.4, 0, 1)
    # voices
    voice = np.zeros(n)
    for L in tl['lines']:
        x = load_voice(os.path.join(ep_dir, 'vo', f"{L['id']}{'.fast.wav' if L.get('fast') else '.mp3'}"))
        if L.get('tel'):   # the other end of a phone call: telephone band, same loudness
            x = bp(x, 300, 3400); x *= 0.12 / (np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2) + 1e-9) if np.any(np.abs(x) > 0.01) else 1)
        secs, wet = ROOM.get(tl['shots'][L['shot']]['set'], (0.5, 0.1))
        x = reverb(np.concatenate([x, np.zeros(int(secs * SR))]), secs, 0 if L.get('vo') or L.get('tel') else wet, rng)   # voice-over and phone: dry, right at the ear
        i = int(L['t0'] * SR); j = min(n, i + len(x)); voice[i:j] += x[:j - i]
    # sfx
    fx = np.zeros(n)
    def put(at, clip, g=1.0):
        i = max(0, int(at * SR)); j = min(n, i + len(clip))
        if j > i: fx[i:j] += clip[:j - i] * g
    for s in tl['shots']:
        for e in s.get('sfx', []):
            name, at = (e, 0.0) if isinstance(e, str) else (e['name'], e.get('at', 0.0))
            clip = sfx(name, n, rng)
            if name == 'riser':
                at = s['t1'] - s['t0'] - len(clip) / SR
            put(s['t0'] + at, clip)
        if s.get('bam'):
            put(s['t0'], sfx('bam', n, rng), 0.8)
        if s.get('freeze'):   # film mode: the picture stops on a new face
            put(s['t0'], sfx('hit', n, rng), 0.7); put(s['t0'], sfx('click', n, rng), 0.8)
        if s.get('trans') == 'flash':
            put(s['t0'] - 0.6, sfx('whoosh', n, rng)); put(s['t0'], np.sin(2 * np.pi * 70 * np.arange(SR // 3) / SR) * np.exp(-np.arange(SR // 3) / SR * 14) * 0.3)
        if s.get('off'):   # auto sub-shot: steps and siren already started with the original shot
            continue
        for A in s['actors'].values():
            if A.get('to'):
                w0, w1 = A.get('walk', [0.2, 2.0]); st = sfx('steps', n, rng)[:int((w1 - w0) * SR)]
                put(s['t0'] + w0, st)
        if 'police' in s.get('flags', []):
            put(s['t0'], sfx('siren', n, rng), 0.8)
    put(tl['end']['t0'], sfx('hit', n, rng), 0.8)
    # music up front (owner, 2026-12-14: "more emphasis on music"): full beat from the first frame, the voices duck
    # the top band (where speech lives) and barely touch kick/808; it stops dead before every flash reveal and drops back in on it
    fast = tl.get('style') == 'story'
    low, top = beat(n, tl['n'], dur, club=fast)
    venv = lp(np.abs(voice), 8)
    venv = np.clip(venv / (np.percentile(venv[venv > 1e-4], 70) + 1e-9) if np.any(venv > 1e-4) else venv, 0, 1)
    gate = np.ones(n)
    for s in tl['shots']:
        if s.get('trans') == 'flash' and s['t0'] > 0.5:
            gate *= 1 - smooth(s['t0'] - 0.34, s['t0'] - 0.3, t) * (1 - smooth(s['t0'] - 0.01, s['t0'], t))
        if s.get('drop'):   # silence for the whole cut: the moment before the twist
            gate *= 1 - smooth(s['t0'] - 0.04, s['t0'], t) * (1 - smooth(s['t1'] - 0.01, s['t1'], t))
    env = gate * np.clip((tl['end']['t1'] - t) / 0.5, 0, 1)
    low *= (1 - (0.4 if fast else 0.55) * venv) * env * MUSIC   # story mode talks without a gap: the kick has to survive under it
    top *= (1 - 0.8 * venv) * env * MUSIC
    m = hp(bed + voice + fx + low + top, 25)
    side = 0.08 * hp(bed, 2000) + 0.35 * hp(top, 3500)   # width: room tone and the hats/bell spread out, voices stay centre
    L = m + side; R = m - side
    st = np.stack([L, R], 1)
    st *= 0.5 / (np.max(np.abs(st)) + 1e-9)   # clean headroom; no saturation (the old tanh distorted every peak)
    fade = (np.clip(t / 0.05, 0, 1) * np.clip((dur - t) / 0.15, 0, 1))[:, None]
    raw = os.path.join(ep_dir, 'mix_raw.wav')
    wavfile.write(raw, SR, (st * fade).astype(np.float32))
    master(raw, os.path.join(ep_dir, 'mix.wav'))


# gentle glue, then gain to -14 LUFS (TikTok/Instagram/YouTube playback level) and a peak limiter below -1 dBTP
GLUE = 'acompressor=threshold=-20dB:ratio=2:attack=8:release=160:makeup=1'


def loudness(path, af=''):
    out = subprocess.run(['ffmpeg', '-v', 'info', '-nostats', '-i', path, '-af', (af + ',' if af else '') + 'ebur128=peak=true', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    summ = out[out.rfind('Summary:'):]
    i = float(summ.split('I:')[1].split('LUFS')[0]); tp = float(summ.split('Peak:')[1].split('dBFS')[0])
    return i, tp


def master(src, dst, target=-14.0):
    i, _ = loudness(src, GLUE)
    af = f'{GLUE},volume={target - i:.2f}dB,aresample={4 * SR},alimiter=limit=0.82:attack=4:release=80:level=disabled,aresample={SR}'   # limit at 4x: catches inter-sample (true) peaks
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', af, '-ar', str(SR), '-c:a', 'pcm_s24le', dst], check=True)
    os.remove(src)
    i2, tp2 = loudness(dst)
    print(f'master: {i2:.1f} LUFS, true peak {tp2:.1f} dBTP')


if __name__ == '__main__':
    mix(sys.argv[1])
    print('wrote mix.wav')
