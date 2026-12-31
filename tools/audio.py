"""Mix an episode: narrator dry and right at the ear, people with a little room, recorded effects, the theme under it.

    python3 tools/audio.py episodes/025     -> episodes/025/mix.wav (48 kHz stereo, -14 LUFS)

Effects are the file names in assets/sfx. In a cut: "sfx": ["boom", {"name": "schritte", "at": 0.4, "gain": 0.5}].
"drop": true takes the music away for that cut (the moment before a twist).
The theme is 140 BPM and starts on the first frame.
"""
import json
import os
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
MUSIC, FX = 0.25, 0.19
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


def mix(ep_dir):
    tl = json.load(open(os.path.join(ep_dir, 'timeline.json'))); dur = tl['dur']; n = int(dur * SR); t = np.arange(n) / SR
    v = load(os.path.join(ep_dir, 'vo', 'voice.wav')); v = np.pad(v, (0, max(0, n - len(v))))[:n]
    v = flt(v, 80, 'highpass'); v = v + .45 * flt(v, 3200, 'highpass')          # presence, so it cuts through on a phone speaker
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
            env *= 1 - ramp(t, s['t0'] - .03, s['t0'] + .02) * (1 - ramp(t, s['t1'] - .02, s['t1']))
    a = flt(np.abs(voice), 6, 'lowpass'); a = np.clip(a / (np.percentile(a[a > 1e-4], 60) + 1e-9), 0, 1)
    low = np.stack([flt(m[:, c], 180, 'lowpass') for c in (0, 1)], 1); top = m - low
    music = (low * (1 - .45 * a)[:, None] + top * (1 - .72 * a)[:, None]) * env[:, None] * MUSIC   # voice ducks the melody hard, the bass a little
    st = np.stack([voice + fx] * 2, 1) + music
    st *= (np.clip(t / .01, 0, 1) * np.clip((dur - t) / .06, 0, 1))[:, None]
    st *= .5 / np.abs(st).max()
    raw, dst = os.path.join(ep_dir, 'mix_raw.wav'), os.path.join(ep_dir, 'mix.wav')
    wavfile.write(raw, SR, st.astype(np.float32))
    i, _ = loudness(raw, GLUE)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', f'{GLUE},volume={-14 - i:.2f}dB,aresample={4 * SR},alimiter=limit=0.82:attack=4:release=80:level=disabled,aresample={SR}',
                    '-ar', str(SR), '-c:a', 'pcm_s24le', dst], check=True)
    os.remove(raw)
    act = a > .5; r = lambda x: np.sqrt(np.mean(x ** 2) + 1e-12)
    i, tp = loudness(dst); d = 20 * np.log10(r(voice[act]) / r((music.mean(1) + fx)[act]))
    os.makedirs(os.path.join(ep_dir, 'qa'), exist_ok=True); json.dump({'voice_over_rest_db': round(float(d), 1)}, open(os.path.join(ep_dir, 'qa', 'mix.json'), 'w'))
    print(f'mix: {i:.1f} LUFS, true peak {tp:.1f} dBTP, voice {d:.0f} dB over music and effects')


if __name__ == '__main__':
    mix(sys.argv[1])
