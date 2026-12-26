"""산왕의 곤봉 — 뿌리째 뽑은 나무가 바위를 움켜쥐었다. 원점은 손잡이, 바위는 +Y. 길이 4.3m"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from wild import *
U = 308.0; S = .8 * U; CX, CY = 160.0, 905.0                 # 도면은 .8배로 줄여 읽었다
WOOD = dict(c='#5b4c48', lo='#231d20', hi='#9a8878', k=.30, d=(0, 1, 0)); STONE = dict(c='#5d5b72', lo='#2a273a', hi='#a3a1b4', k=.18, f=.35, d=(.4, -1, 0), cvk=1.6)
Q = lambda x, y, z=0: ((x - CX) / S, (CY - y) / S, z / S)
def build():
    ch = Char('boss_troll_weapon', None, tex=512, dist=.12); add = ch.add; L = []
    m = boulder(Q(158, 192), (112 / S, 138 / S, 104 / S), None, 4, 22, 0, .10); add('rock', orient(m), STONE, dens=1.0)
    P = spline(A([Q(164, 1112), Q(160, 1080), Q(156, 990), Q(166, 850), Q(160, 690), Q(166, 520), Q(165, 420), Q(166, 345)]), 26); t = np.linspace(0, 1, 26); R = np.interp(t, [0, .04, .12, .34, .55, .57, .75, .88, 1], [30, 37, 33, 34, 36, 37, 36, 46, 58]) / S; sec = np.stack([np.cos(np.arange(16) / 16 * TAU), np.sin(np.arange(16) / 16 * TAU)], 1) * (1 + .09 * np.cos(np.arange(16) / 16 * TAU * 5) + .05 * np.cos(np.arange(16) / 16 * TAU * 3 + 1))[:, None]; tr = sweep(P, R, R * .95, sec=sec, up=(0, 0, 1), twist=2.2); add('trunk', orient(tr), WOOD, dens=1.05)
    def r(name, pts, rr, n=12, m=7): L.append(orient(root([Q(*p) for p in pts], A(rr) / S, n=n, seed=name, m=m, wob=.12, knots=.12)))
    r('a', [(140, 420, 5), (92, 338, 20), (50, 300, 18), (32, 250, 10), (44, 190, 6), (54, 132, 4)], [22, 19, 16, 14, 10, 4]); r('b', [(150, 400, 26), (122, 325, 72), (150, 270, 104), (196, 226, 104), (226, 180, 84), (234, 132, 62), (212, 98, 50)], [26, 22, 18, 15, 13, 11, 6], 16); r('b2', [(156, 262, 104), (162, 226, 112), (148, 194, 108)], [9, 7, 2], 6, 5); r('c', [(104, 330, 50), (76, 274, 62), (78, 232, 56)], [13, 9, 3], 7, 5)
    r('d', [(188, 410, 4), (230, 322, 16), (272, 285, 14), (292, 240, 6), (282, 195, 0), (280, 154, -4)], [24, 20, 16, 13, 9, 3]); r('e', [(182, 380, 40), (212, 322, 74), (204, 288, 92), (180, 262, 100)], [18, 14, 10, 3], 9, 6)
    r('f', [(172, 400, -24), (196, 320, -76), (168, 262, -104), (128, 214, -100), (104, 170, -78), (100, 128, -56)], [26, 21, 17, 14, 11, 4], 14); r('g', [(150, 390, -30), (110, 322, -72), (118, 280, -92), (140, 250, -102)], [18, 14, 10, 3], 9, 6); r('h', [(196, 350, -36), (244, 290, -56), (252, 240, -60), (244, 200, -58)], [15, 12, 9, 3], 9, 6)
    r('t1', [(128, 440, 0), (92, 396, 8), (54, 350, 2)], [11, 7, 1.5], 7, 5); r('t2', [(196, 440, 0), (238, 396, -6), (264, 362, 0), (292, 334, 4)], [12, 8, 5, 1.5], 8, 5); r('t3', [(248, 388, -4), (266, 390, 0), (288, 390, 6)], [6, 4, 1], 5, 4); add('roots', join(L), WOOD, dens=.95)
    st = sweep(A([Q(178, 540, 6), Q(200, 518, 10), Q(224, 499, 12)]), A([20, 16, 14]) / S, n=9, up=(0, 0, 1)); add('stub', orient(st), WOOD, dens=.9)
    for i, (x, y, z, a) in enumerate(((131, 676, 24, -40), (139, 488, 22, -35), (188, 842, 18, 45))): T = np.linspace(0, TAU, 14, endpoint=False); n = rot('y', math.radians(a)) @ A((0, 0, 1.)); X = rot('y', math.radians(a)) @ A((1., 0, 0)); c = A(Q(x, y, z)); add('knot%d' % i, orient(sweep(c + (np.cos(T) * 13)[:, None] * X / S + (np.sin(T) * 24)[:, None] * A((0, 1, 0)) / S, 7 / S, n=6, closed=True, up=n)), WOOD, dens=.8, lod=.3)
    return ch
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['look'])[0]; reset(); ch = build(); ch.log('면', ch.tri_count()); ch.cull(dist=.05); ch.atlas(ao_size=512); ch.base()
    V = [dict(name='w%d' % a, yaw=a, cx=2200 + CX / .8, by=60 + CY / .8, u=U, k=1.0 if a % 180 == 0 else .35) for a in (0, 90, 180, 270)]; ch.sheet('boss_troll_turn', V, fit=False, pre=0, flow=.6, name='tw', side=None, nobg=.22); ch.finish()
    ch.look('tw1', (0, 45, 90, 180), at=(0, 1.35, 0), size=4.6, w=420, h=1000, ss=1)
    if mode == 'export': ch.export(tris=4800, lod=.3, height=4.3, note='산왕의 바위 곤봉')
