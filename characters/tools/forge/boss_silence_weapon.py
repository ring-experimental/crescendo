"""대침묵의 부러진 거대한 지휘봉 — 상아빛 막대와 검은 손잡이. 원점은 손잡이, 부러진 끝은 +Y. 길이 3.6m"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
F = 2720 / 1500; U = 728 * F / 3.6; S = U / F; CX, CY = 1294.0, 738.0
IVORY = dict(c='#c9b48f', lo='#6b563f', hi='#f1e4c4', k=.14, d=(0, 1, 0), f=1.2, cvk=1.4); EBONY = dict(c='#2a2426', lo='#0c0a0c', hi='#6d6462', k=.12, d=(0, 1, 0))
Q = lambda x, y, z=0: ((x - CX) / S, (CY - y) / S, z / S); R_ = lambda *p: [(max(r, .01) / S, (CY - y) / S) for r, y in p]
def build():
    ch = Char('boss_silence_weapon', None, tex=512, dist=.06); add = ch.add
    n = 9; a = np.arange(n) / n * TAU; sec = np.stack([np.cos(a), np.sin(a)], 1) * (1 + .10 * np.cos(a * 3 + .6) + .05 * np.cos(a * 2))[:, None]
    P = spline(A([Q(1294, 618), Q(1294, 540), Q(1292, 440), Q(1292, 320), Q(1295, 240), Q(1296, 190)]), 20); m = sweep(P, A(np.interp(np.linspace(0, 1, 20), [0, .2, .5, .8, 1], [13.5, 12.5, 10.5, 9.2, 8.2])) / S, sec=sec, up=(0, 0, 1), twist=.5); add('shaft', orient(m), IVORY, dens=1.1)
    L = [([(1297, 216, 1), (1298, 165, 1), (1297, 120, 0), (1299, 75, -1)], [7.4, 6.2, 4.0, .3]), ([(1291, 232, 3), (1287, 190, 5), (1286, 145, 6)], [6.0, 4.6, .3]), ([(1299, 226, -4), (1302, 180, -6), (1303, 138, -6)], [5.6, 4.0, .3]), ([(1294, 220, -5), (1292, 175, -8), (1293, 158, -9)], [5.0, 3.2, .3])]
    add('splinter', join([orient(sweep(spline(A([Q(*q) for q in p]), 8), np.interp(np.linspace(0, 1, 8), np.linspace(0, 1, len(r)), A(r) / S), sec=sec[::1] * (1, .8), up=(0, 0, 1))) for p, r in L]), IVORY, dens=1.1, lod=.6)
    add('neck', orient(lathe(R_((12, 596), (15, 604), (17.5, 612), (17.5, 620), (15.5, 627), (15, 630)), 12)), IVORY, dens=1.1); add('collar', orient(lathe(R_((14, 626), (17, 628), (17.5, 632), (17, 636), (14, 639)), 16)), dict(c='#4b4744', lo='#171415', hi='#a29b90', k=.1), dens=1.0)
    add('grip', orient(lathe(R_((13, 634), (14, 650), (16, 680), (20.5, 710), (25.5, 738), (27, 758), (25.5, 778), (20, 793), (11, 801), (.01, 803)), 20)), EBONY, dens=1.0); return ch
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['look'])[0]; reset(); ch = build(); ch.log('면', ch.tri_count()); ch.cull(dist=.05); ch.atlas(ao_size=512); ch.base()
    V = [dict(name='w%d' % a, yaw=a, cx=CX * F, by=CY * F, u=U, k=1.0 if a % 180 == 0 else .5) for a in (0, 90, 180, 270)]; ch.sheet('boss_silence_turn', V, fit=False, pre=0, flow=.5, name='sw', side=None, nobg=.05); ch.finish()
    ch.look('sw1', (0, 45, 90, 180), at=(0, 1.42, 0), size=4.0, w=420, h=1000, ss=1)
    if mode == 'export': ch.export(tris=1900, lod=.3, height=3.6, note='부러진 지휘봉')
