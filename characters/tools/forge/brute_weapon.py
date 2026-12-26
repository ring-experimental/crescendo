"""거한의 무기 — 종의 추. 원점은 천을 감은 손잡이 가운데, 쇠공은 +Y"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
D = .7 * 653.6; CX, CY = 1648.5, 835.0
IRON = dict(c='#3f3d4b', lo='#121119', hi='#a09fb0', k=.16, top=.1, f=.8)
Y = lambda y: (CY - y) / D; Q = lambda *p: [(max(r, .01) / D, Y(y)) for r, y in p]
def build():
    ch = Char('brute_weapon', None, tex=512, dist=.06); add = ch.add
    t = np.linspace(-1.35, 1.44, 13); add('ball', orient(lathe([(math.cos(a) * 91 / D, Y(225) + math.sin(a) * 89.5 / D) for a in t], 26)), IRON, dens=1.0)
    t = np.linspace(-1.1, math.pi / 2, 7); add('knob', orient(lathe([(max(math.cos(a), .001) * 20 / D, Y(122) + math.sin(a) * 19.5 / D) for a in t] + [][:0], 14)), IRON, dens=1.0)
    add('neck', orient(lathe(Q((16, 306), (24, 310), (27, 315), (25, 325), (20, 331), (18, 345)), 16)), IRON); add('shaft', orient(lathe(Q((18, 330), (18, 470), (18, 610), (18, 745)), 14)), IRON, dens=.9)
    add('collar', orient(lathe(Q((18, 738), (26, 741), (28, 746), (27, 760), (21, 767)), 16)), IRON); r = hash01('g'); gy = np.linspace(762, 908, 15); add('grip', orient(lathe(Q(*[(20.5 + 1.8 * (i % 2) + r.rand(), y) for i, y in enumerate(gy)]), 14)), dict(c='#4b4238', lo='#1d181c', hi='#85786a', k=.2, d=(1, .3, 0)), dens=1.1)
    add('collar2', orient(lathe(Q((20, 903), (26, 906), (27, 912), (26, 926), (14, 932), (.01, 933)), 16)), IRON); pts = [(1648, 925), (1641, 940), (1622, 962), (1615, 988), (1630, 1010), (1657, 1014), (1678, 998), (1686, 980), (1691, 963)]; P = spline([((x - CX) / D, Y(y), 0) for x, y in pts], 18); R = np.interp(np.linspace(0, 1, 18), [0, .15, .5, .8, 1], [9, 11, 12, 9.5, 1.0]) / D; add('hook', orient(sweep(P, R, n=9, up=(0, 0, 1))), IRON)
    return ch
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['look'])[0]; reset(); ch = build(); ch.log('면', sum(ch.tri_count().values())); ch.cull(dist=.08); ch.atlas(ao_size=512); ch.base()
    V = [dict(name='w%d' % a, yaw=a, cx=CX / .7, by=CY / .7, u=653.6, k=1.0 if a % 180 == 0 else .6) for a in (0, 90, 180, 270)]; ch.sheet('brute_turn', V, fit=False, pre=0, flow=0, name='bw', side=None); ch.finish()
    ch.look('bw1', (0, 45, 90, 180), at=(0, .70, 0), size=2.2, w=420, h=900, ss=1)
    if mode == 'export': ch.export(tris=1900, lod=.3, height=2.0, note='종의 추')
