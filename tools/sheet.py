"""Contact sheet of episodes/NNN/snaps/*.jpg:  python3 tools/sheet.py episodes/025 [columns] [first] [last]  -> snaps/sheet.jpg"""
import glob
import sys

import cv2
import numpy as np

ep, n = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 7
f = sorted(x for x in glob.glob(f'{ep}/snaps/*.jpg') if 'sheet' not in x)[int(sys.argv[3]) if len(sys.argv) > 3 else 0:int(sys.argv[4]) if len(sys.argv) > 4 else None]
t = []
for x in f:
    im = cv2.resize(cv2.imread(x), (324, 576), interpolation=cv2.INTER_AREA); cv2.putText(im, x[-9:-4], (6, 22), 0, .6, (0, 255, 255), 2); t.append(im)
while len(t) % n:
    t.append(np.zeros_like(t[0]))
cv2.imwrite(f'{ep}/snaps/sheet.jpg', np.vstack([np.hstack(t[k:k + n]) for k in range(0, len(t), n)]))
