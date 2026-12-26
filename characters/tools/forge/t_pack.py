import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hero as H
from char import *
reset(); ch, b, sk = H.build()
for c in (False, True): t = time.time(); AT.CONCAVE = c; ch.at = AT.Atlas(ch.pieces, 2048); print(c, 'scale', ch.at.scale, 'time', time.time() - t)
im = np.zeros((2048, 2048, 3), F4); im[ch.at.iy, ch.at.ix] = np.random.RandomState(1).rand(len(ch.pieces), 3)[ch.at.part]; cv2.imwrite(WORK + 'shots/pack.png', (im[::2, ::2] * 255).astype(np.uint8))
