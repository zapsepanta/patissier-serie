"""python3 tools/sheet.py episodes/001 out.jpg   -> contact sheet of all stills in snaps/"""
import glob, sys, cv2, numpy as np
t = [cv2.resize(cv2.imread(f), (400, 711), interpolation=cv2.INTER_AREA) for f in sorted(glob.glob(sys.argv[1] + '/snaps/*.jpg'))]
while len(t) % 6: t.append(np.zeros_like(t[0]))
cv2.imwrite(sys.argv[2], np.vstack([np.hstack(t[i:i + 6]) for i in range(0, len(t), 6)]))
