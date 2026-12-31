"""Mix an episode: narrator dry and right at the ear, people with a little room, recorded effects, the theme under it.

    python3 tools/audio.py episodes/025     -> episodes/025/mix.wav (48 kHz stereo, -14 LUFS)

Effects are the file names in assets/sfx. In a cut: "sfx": ["boom", {"name": "schritte", "at": 0.4, "gain": 0.5}].
"drop": true takes the music down a little for that cut (the moment before a twist).
The theme is 140 BPM and starts on the first frame.
"""
import json
import os
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from timeline import level  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
MUSIC, FX = 0.24, 0.16
GLUE = 'acompressor=threshold=-20dB:ratio=2:attack=8:release=160:makeup=1'
flt = lambda x, f, kind, o=2: sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)


def load(path, ch=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    return x.reshape(-1, 2) if ch == 2 else x


def ramp(t, a, b):
    k = np.clip((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)


def loudness(path, af=''):
    out = subprocess.run(['ffmpeg', '-v', 'info', '-nostats', '-i', path, '-af', (af + ',' if af else '') + 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = out[out.rfind('Summary:'):]
    return float(s.split('I:')[1].split('LUFS')[0]), float(s.split('Peak:')[1].split('dBFS')[0])


def follow(x, up, down):
    """Envelope in 10 ms steps that rises in `up` seconds and falls in `down` seconds, back at full rate."""
    h = SR // 100; e = np.array([np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, len(x), h)]); o = np.zeros(len(e)); y = 0.0
    for i, q in enumerate(e):
        y += (q - y) * (1 - np.exp(-.01 / (up if q > y else down))); o[i] = y
    return np.interp(np.arange(len(x)) / h, np.arange(len(e)) + .5, o)


def even(v, span=.7):
    """Ride the fader: quiet words up, loud words down, slowly and by 6 dB at most. In pauses the fader stays where it was."""
    h = SR // 100; k = v + .58 * flt(v, 1700, 'highpass', 1); e = np.array([np.mean(k[i:i + h] ** 2) for i in range(0, len(v), h)]); on = e > 10 ** (-3.8); w = np.hanning(33)
    lv = 10 * np.log10(np.convolve(e * on, w, 'same') / (np.convolve(on, w, 'same') + 1e-9) + 1e-9); ref = np.median(lv[on]); g = np.where(on, np.clip((ref - lv) * span, -6, 6), np.nan); i = np.flatnonzero(on); g = np.interp(np.arange(len(g)), i, g[i])
    return v * 10 ** (np.interp(np.arange(len(v)) / h, np.arange(len(g)) + .5, np.convolve(np.pad(g, 6, 'edge'), np.hanning(15)[1:-1] / np.hanning(15).sum(), 'valid')) / 20)


def mix(ep_dir):
    tl = json.load(open(os.path.join(ep_dir, 'timeline.json'))); dur = tl['dur']; n = int(dur * SR); t = np.arange(n) / SR
    v = load(os.path.join(ep_dir, 'vo', 'voice.wav')); v = np.pad(v, (0, max(0, n - len(v))))[:n]
    v = flt(v, 80, 'highpass'); v = v + .45 * flt(v, 3200, 'highpass')          # presence, so it cuts through on a phone speaker
    v = even(v)
    rng = np.random.default_rng(tl['n']); ir = rng.standard_normal(int(.6 * SR)) * np.exp(-np.arange(int(.6 * SR)) / (.09 * SR)); ir = flt(ir, 3800, 'lowpass')
    said = np.zeros(n)                                                          # who speaks in the scene gets the room, the narrator does not
    for L in tl['lines']:
        if L['who'] != 'ich':
            said += ramp(t, L['t0'] - .02, L['t0']) * (1 - ramp(t, L['t1'], L['t1'] + .02))
    wet = fftconvolve(v * said, ir)[:n]; k = np.sqrt(np.sum((v * said) ** 2) / (np.sum(wet ** 2) + 1e-9)); voice = v + .22 * k * wet
    fx, cache = np.zeros(n), {}
    for s in tl['shots']:
        for e in s.get('sfx', []) + ([{'name': 'whoosh', 'at': -.06}] if s.get('trans') == 'whip' else []):
            e = {'name': e} if isinstance(e, str) else e; nm = e['name']
            if nm not in cache:
                if nm == 'whoosh':
                    m = int(.32 * SR); x = flt(rng.standard_normal(m), [350, 3800], 'bandpass') * np.sin(np.linspace(0, np.pi, m)) ** 2
                else:
                    x = load(os.path.join(ROOT, 'assets', 'sfx', nm + '.mp3'))
                cache[nm] = x / (np.abs(x).max() + 1e-9)                          # recordings come at wildly different levels
            x = cache[nm]; i = max(0, int((s['t0'] + e.get('at', 0)) * SR)); j = min(n, i + len(x))
            fx[i:j] += x[:j - i] * FX * e.get('gain', .55 if nm == 'whoosh' else 1)
    m = load(os.path.join(ROOT, 'assets', 'theme.mp3' if tl.get('format', 'stadt') == 'stadt' else 'nacht.mp3'), 2)
    m = np.vstack([m] * int(np.ceil(n / len(m))))[:n]
    env = np.ones(n)
    for s in tl['shots']:
        if s.get('drop'):
            env *= 1 - .40 * ramp(t, s['t0'] - .12, s['t0'] + .08) * (1 - ramp(t, s['t1'] - .10, s['t1'] + .15))     # quieter, never silent: a hole in the sound feels like an error
    act = follow(voice, .02, .05); act = act > .3 * np.percentile(act[act > 1e-3], 60); a = np.clip(follow(act.astype(float), .06, .45), 0, 1)   # slow release: the music does not jump up in every breath
    low = np.stack([flt(m[:, c], 180, 'lowpass') for c in (0, 1)], 1); top = m - low
    music = (low * (1 - .35 * a)[:, None] + top * (1 - .50 * a)[:, None]) * env[:, None] * MUSIC   # voice ducks the melody hard, the bass a little
    st = np.stack([voice + fx] * 2, 1) + music
    st *= (np.clip(t / .01, 0, 1) * np.clip((dur - t) / .06, 0, 1))[:, None]
    st *= .5 / np.abs(st).max()
    raw, dst = os.path.join(ep_dir, 'mix_raw.wav'), os.path.join(ep_dir, 'mix.wav')
    wavfile.write(raw, SR, st.astype(np.float32))
    i, _ = loudness(raw, GLUE)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', f'{GLUE},volume={-14 - i:.2f}dB,aresample={4 * SR},alimiter=limit=0.82:attack=4:release=80:level=disabled,aresample={SR}',
                    '-ar', str(SR), '-c:a', 'pcm_s24le', dst], check=True)
    os.remove(raw)
    r = lambda x: np.sqrt(np.mean(x ** 2) + 1e-12)
    i, tp = loudness(dst); d = 20 * np.log10(r(voice[act]) / r((music.mean(1) + fx)[act]))
    os.makedirs(os.path.join(ep_dir, 'qa'), exist_ok=True); m = load(dst); says = np.array([level(m[int(L['t0'] * SR):int(L['t1'] * SR)]) for L in tl['lines']]); low = min(level(m[i:i + SR // 5]) for i in range(0, int((dur - .25) * SR), SR // 20))
    json.dump({'voice_over_rest_db': round(float(d), 1), 'sentence_spread_db': round(float(np.ptp(says)), 1), 'deepest_hole_db': round(float(low - np.median(says)), 1)}, open(os.path.join(ep_dir, 'qa', 'mix.json'), 'w'))
    print(f'mix: {i:.1f} LUFS, true peak {tp:.1f} dBTP, voice {d:.0f} dB over music and effects')


if __name__ == '__main__':
    mix(sys.argv[1])
