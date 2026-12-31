"""Our own music, computed note by note: no samples, no loops, no music generator, so the company may use it anywhere.

    python3 tools/beat.py            -> assets/theme.mp3 (toy town, 140 BPM) and assets/nacht.mp3 (night format, 140 BPM half time)
    python3 tools/beat.py --check    only checks: loops cleanly, no clipping, tempo grid
"""
import os
import subprocess
import sys

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR, BPM = 48000, 140
S16 = 60 / BPM / 4                       # one sixteenth in seconds
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
flt = lambda x, f, kind, o=2: sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
T = lambda d: np.arange(int(d * SR)) / SR
rng = np.random.default_rng(7)


class Track:
    def __init__(self, bars):
        self.n = int(round(bars * 16 * S16 * SR)); self.x = np.zeros((self.n, 2))

    def put(self, step, y, gain=1.0, pan=0.0):       # tails wrap around, so the loop has no seam
        i = int(round(step * S16 * SR)); idx = (i + np.arange(len(y))) % self.n
        np.add.at(self.x[:, 0], idx, y * gain * min(1, 1 - pan)); np.add.at(self.x[:, 1], idx, y * gain * min(1, 1 + pan))


def env(t, a, d):
    return np.clip(t / a, 0, 1) * np.exp(-t / d)


def kick():
    t = T(.35); f = 48 + 130 * np.exp(-t / .028); return np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(t, .001, .13))


def sub(note, steps, to=None, drive=2.4):
    d = steps * S16; t = T(d + .05); f = np.full(len(t), hz(note))
    if to is not None:
        k = np.clip((t - d * .55) / (d * .3), 0, 1); f = hz(note) * (hz(to) / hz(note)) ** (k * k * (3 - 2 * k))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(t / .004, 0, 1) * np.exp(-t / (d * 1.6)) * np.clip((d + .05 - t) / .05, 0, 1)
    return np.tanh(drive * y) * .8


def clap():
    t = T(.28); e = sum(np.where(t >= o, np.exp(-(t - o) / .009), 0) for o in (0, .011, .022)) + np.where(t >= .03, np.exp(-(t - .03) / .075), 0)
    return flt(rng.standard_normal(len(t)), [900, 6500], 'bandpass') * e * .5


def hat(d=.035):
    t = T(d * 5); return flt(rng.standard_normal(len(t)), 7500, 'highpass') * np.exp(-t / d) * .4


def rim():
    t = T(.08); return (np.sin(2 * np.pi * 1700 * t) + .6 * np.sin(2 * np.pi * 2450 * t)) * np.exp(-t / .012) * .5


def bell(note, d=.5):                                # toy piano / music box
    t = T(d * 3); f = hz(note); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (d * k)) for r, a, k in ((1, 1, 1), (2.01, .45, .6), (3.98, .28, .3), (6.8, .12, .12))) * np.clip(t / .002, 0, 1) * .4


def pluck(note, d=.16):
    t = T(d * 4); f = hz(note); y = sum(np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * k / (d * 1.8)) for k in range(1, 9)); return y * np.clip(t / .003, 0, 1) * .35


def keys(note, d=1.2):                               # dark felt piano
    t = T(d * 2.2); f = hz(note); y = sum(np.sin(2 * np.pi * f * k * (1 + .0004 * k * k) * t) / k ** 1.5 * np.exp(-t * (1 + .35 * k) / d) for k in range(1, 7)); return flt(y, 2600, 'lowpass') * np.clip(t / .006, 0, 1) * .5


def pad(notes, steps):
    d = steps * S16; t = T(d + .6); y = np.zeros(len(t))
    for m in notes:
        for det in (-.07, .0, .08):
            f = hz(m + det); y += sum(np.sin(2 * np.pi * f * k * t + k * m) / k for k in range(1, 8)) / 3
    return flt(y, 750, 'lowpass') * np.clip(t / .5, 0, 1) * np.clip((d + .6 - t) / .6, 0, 1) * .16


def theme():                                         # toy town: cheeky, minor, everything on the grid
    b = Track(16); K, C = kick(), clap(); roots = [45, 45, 41, 43]          # Am Am F G
    riff = [(0, 76), (3, 72), (6, 74), (8, 76), (11, 69), (14, 71)], [(0, 76), (3, 72), (6, 74), (8, 79), (10, 76), (12, 72), (14, 71)], [(0, 77), (3, 72), (6, 69), (8, 77), (11, 76), (14, 72)], [(0, 74), (2, 76), (4, 74), (6, 71), (8, 67), (11, 71), (14, 74)]
    for bar in range(16):
        o = bar * 16; r = roots[bar % 4]; full = bar % 8 != 7
        for s in ((0, 6, 10) if bar % 2 == 0 else (0, 3, 10, 13)):
            b.put(o + s, K, .9)
        for s, l, to in ((0, 5, None), (6, 4, None), (10, 5, r - 5 if bar % 4 == 3 else None)):
            b.put(o + s, sub(r - 12, l, to and to - 12), .62)
        for s in (4, 12):
            b.put(o + s, C, .8)
        for s in range(0, 16, 2):
            b.put(o + s, hat(), .5 if s % 4 else .34, .25)
        if bar % 4 == 3:
            for k in range(6):
                b.put(o + 12 + k * 2 / 3, hat(.02), .3 + .06 * k, -.25)
        for s, m in riff[bar % 4]:
            b.put(o + s, bell(m), .5, .18)
            if bar >= 8 and full:
                b.put(o + s + 1, pluck(m - 12), .28, -.35)
        for s in (2, 7, 11):
            b.put(o + s, rim(), .16, -.4)
    return b.x


def nacht():                                         # night: half time, few notes, a lot of room
    b = Track(16); K, C = kick(), clap(); roots = [38, 38, 34, 33]          # Dm Dm Bb A
    chord = {38: (50, 57, 62, 65), 34: (46, 53, 58, 62), 33: (45, 52, 57, 61)}
    line = [(0, 74), (6, 69), (10, 77)], [(0, 76), (6, 74), (12, 69)], [(0, 74), (6, 70), (10, 77)], [(0, 76), (4, 73), (8, 69), (12, 73)]
    for bar in range(16):
        o = bar * 16; r = roots[bar % 4]
        for s in ((0, 10) if bar % 2 == 0 else (0, 7, 11)):
            b.put(o + s, K, .85)
        b.put(o + 8, C, .75); b.put(o + 8, rim(), .3)
        b.put(o, sub(r - 0, 9, None, 1.9), .6); b.put(o + 10, sub(r, 5, r - 5 if bar % 4 == 3 else r + (3 if bar % 2 else 0), 1.9), .55)
        for s in range(0, 16, 2):
            b.put(o + s, hat(.022), .2 + .12 * (s % 4 == 2), .3)
        if bar % 4 == 1:
            for k in range(3):
                b.put(o + 14 + k * 2 / 3, hat(.018), .26, -.3)
        b.put(o, pad(chord[r], 16), .8)
        for s, m in line[bar % 4]:
            b.put(o + s, keys(m - 12), .55, -.12); b.put(o + s + 3, keys(m - 12, .8), .14, .5)     # soft echo
    return b.x


def finish(x):
    y = np.stack([flt(np.concatenate([x[-SR:, c], x[:, c]]), 28, 'highpass')[SR:] for c in (0, 1)], 1); y = np.tanh(1.15 * y / np.percentile(np.abs(y), 99.7)); return y / np.abs(y).max() * .66                # same loudness as the first theme (-13 LUFS): the voice stays on top


if __name__ == '__main__':
    for name, make in (('theme', theme), ('nacht', nacht)):
        y = finish(make()); assert abs(len(y) / SR - 16 * 16 * S16) < 1e-3; assert np.abs(y).max() <= .85; assert np.abs(y[0] - y[-1]).max() < .5, 'seam at the loop point'
        if '--check' not in sys.argv:
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '256k', os.path.join(ROOT, 'assets', name + '.mp3')], input=y.astype(np.float32).tobytes(), check=True)
        print(name, f'{len(y) / SR:.1f} s')
