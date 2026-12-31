"""Self-check of the voice cutter:  python3 tools/test_sound.py"""
import numpy as np

import timeline as T

SR = T.SR; t = lambda s: np.arange(int(s * SR)) / SR; tone = lambda s, f=300: .2 * np.sin(2 * np.pi * f * t(s)); gap = lambda s: np.zeros(int(s * SR))
x = np.concatenate([gap(.1), tone(.4), gap(.3), tone(.3), tone(.3, 500), gap(.2)]).astype(np.float32)         # "Eins." pause "zwei" "drei." without a pause between them
W = T.borders(x, [('Eins.', .1, .62), ('zwei', .70, 1.05), ('drei.', 1.12, 1.5)])                            # recogniser times up to 0.12 s off, as in real takes
assert abs(W[0][2] - .5) < .02 and abs(W[1][1] - .8) < .02, W                                                # the pause is found where it is, not where the recogniser says
assert W[1][2] == W[2][1] and W[-1][2] < 1.43, W                                                             # words that run together share one point: nothing twice, nothing lost
_, _, a = T.speak(x, W[:1], 1.0, 1.0, 0.0, W[1][1]); _, _, b = T.speak(x, W[1:], 1.0, 1.0, W[0][2]); assert a[-1][1] <= b[0][0] + 1e-9, (a, b)
q = np.concatenate([tone(.5) * .1, gap(.2), tone(.5)]); assert abs(T.level(T.loud(q[:SR // 2])) - T.level(T.loud(q[-SR // 2:]))) < .1
print('sound ok')
