"""창병의 창 — 커다란 소리굽쇠. 원점은 손잡이, 갈래 끝은 +Y"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
G_ = 1.10; D = 624 / G_; CX, CY = 1640.0, 660.0     # 화소는 .7배로 줄인 도면에서 읽었다
STEEL = dict(c='#4a4964', lo='#1b1a2a', hi='#a3a2bd', k=.12, top=.1, f=.8)
Y = lambda y: (CY - y) / .7 / D; R_ = lambda r: max(r, .01) / .7 / D
def build():
    ch = Char('lancer_weapon', None, tex=512, dist=.05); add = ch.add; Q = lambda *p: [(R_(r), Y(y)) for r, y in p]
    # 두 갈래: 바깥은 곧고 안쪽은 U자, 끝은 뾰족하다. (x, y, 반너비, 두께)
    P = [(16, 54, .3, .5), (19.5, 82, 5.0, 3.6), (23.0, 106, 8.4, 4.8), (23.2, 116, 7.6, 5.2), (24.0, 170, 7.8, 5.6), (24.6, 230, 8.0, 6.0), (24.8, 268, 8.2, 6.4), (21.5, 290, 8.4, 6.8), (12.5, 305, 8.6, 7.2), (0, 311, 9.4, 7.6)]
    full = P + [(-x, y, a, b) for x, y, a, b in P[-2::-1]]; q = A(full, float); c = np.c_[q[:, 0] / .7 / D, Y(q[:, 1]), 0 * q[:, 0], q[:, 2] / .7 / D, q[:, 3] / .7 / D]; s = c; sec = A([(1, 0), (.55, .75), (0, 1), (-.55, .75), (-1, 0), (-.55, -.75), (0, -1), (.55, -.75)], float); m = sweep(s[:, :3], s[:, 3], s[:, 4], sec=sec, up=(0, 0, 1)); add('fork', orient(m), STEEL, dens=1.25)
    add('neck', orient(lathe(Q((8.5, 306), (9.5, 312), (9.0, 320), (8.8, 334), (9.6, 352), (11.2, 368), (12, 372), (14.6, 374), (14.6, 383), (12, 385), (8.8, 388)), 14)), STEEL, dens=1.1)
    ys = np.linspace(386, 984, 9); add('shaft', orient(lathe(Q(*[(8.4, y) for y in ys]), 10)), STEEL, dens=.95)
    t = np.linspace(-1.25, math.pi / 2 - .001, 8); ball = [(R_(math.cos(a) * 15.2), Y(1005.5) - math.sin(a) * 15.2 / .7 / D) for a in t]; add('ball', orient(lathe(ball, 16)), STEEL); add('ferrule', orient(lathe(Q((8.6, 978), (12.6, 981), (13.0, 986), (10.5, 991), (8.5, 994)), 14)), STEEL)
    return ch
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['look'])[0]; reset(); ch = build(); ch.log('면', ch.tri_count()); ch.cull(dist=.05); ch.atlas(ao_size=512); ch.base()
    V = [dict(name='w%d' % a, yaw=a, cx=CX / .7, by=CY / .7, u=D, k=1.0 if a % 180 == 0 else .5) for a in (0, 90, 180, 270)]; ch.sheet('lancer_turn', V, fit=False, pre=0, flow=0, name='lw', side=None, nobg=.24); ch.finish()
    ch.look('lw1', (0, 45, 90), at=(0, .24, 0), size=2.7, w=420, h=1100, ss=1); ch.look('lw2', (0, 45, 90), at=(0, 1.15, 0), size=.8, w=420, h=600, ss=1)
    if mode == 'export': ch.export(tris=1700, lod=.3, height=2.4, note='소리굽쇠 창')
