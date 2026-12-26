"""빙하 발키리의 얼음 창 — 나뭇잎 꼴의 얼음 날, 작은 날개 한 쌍, 가죽을 감은 목, 짙은 자루. 원점은 손아귀, 날은 +Y. 길이 2.84m"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
import feather as FE
U = 1390 / 2.84; CX, CY = 2368.0, 1000.0
Q = lambda x, y, z=0.0: ((x - CX) / U, (CY - y) / U, z / U); R_ = lambda *p: [(max(r, .01) / U, (CY - y) / U) for r, y in p]
STEEL = dict(c='#77778f', lo='#2a2743', hi='#c2c2d6', k=.12, d=(0, 1, 0)); SHAFT = dict(c='#37344e', lo='#15121f', hi='#6e6a8c', k=.10, d=(0, 1, 0)); ICE = dict(c='#c6d2e6', lo='#8794b8', hi='#fbfdff', k=.08, d=(0, 1, 0), cvk=1.5)
def blade():
    """마름모 단면의 긴 날 (그림의 윤곽을 화소로 읽었다)"""
    ys = [72, 90, 120, 160, 210, 260, 310, 350, 392, 397]; w = [.4, 6, 12.5, 19, 23.5, 25, 27, 31, 35.5, 33]; t = [.3, 2.2, 4.2, 6.0, 7.4, 8.4, 9.4, 10.4, 11.0, 10.0]; rows = []
    for y, a, b in zip(ys, w, t): rows.append([Q(CX + x * a, y, z * b) for x, z in ((1, 0), (.42, .62), (0, 1), (-.42, .62), (-1, 0), (-.42, -.62), (0, -1), (.42, -.62))])
    G = A(rows); m = grid(G, closed_u=True); m = join([m, fan(G[-1], A(Q(CX, 402)))]); return orient(weld(Mesh(m.v, m.f), 1e-7))
def build():
    ch = Char('boss_valkyrie_weapon', None, tex=512, dist=.06); add = ch.add; add('blade', blade(), ICE, dens=1.5, lod=1.0, glb='glow_ice')
    add('neck', orient(sweep(A([Q(CX, y) for y in (330, 372, 400, 430, 470, 505)]), A([1.5, 6.5, 11.0, 10.5, 12.0, 13.5]) / U, n=8)), STEEL, dens=1.1); L = []
    for s in (1, -1):
        for row, (cnt, ln, lf) in enumerate(((5, 1.0, 0), (4, .62, 3.2))):
            for i in range(cnt):
                u = i / (cnt - 1); r0 = A(Q(CX + s * lerp(10, 12, u), lerp(436, 470, u))); e = A(Q(CX + s * lerp(97, 46, u ** .8), lerp(397, 474, u))); e = r0 + (e - r0) * ln
                for z in (1, -1): L.append(FE.feather(r0 + (0, 0, z * (2.0 + lf) / U), e + (0, 0, z * (1.0 + lf) / U), (0, 0, z), 9.5 / U, (.06, -.10 * s * z), n=6, seed=('sw', s, row, i), tip=.62, sharp_=1.5, root=.6, th=.004))
    add('wings', orient(join(L)), STEEL, dens=1.25, lod=.6); cy = lambda *p: orient(lathe(R_(*p), 14))
    add('ringa', cy((13, 497), (17.5, 500), (19, 505), (17.5, 511), (13, 514)), STEEL, dens=1.1); add('wrap', cy((13.5, 511), (14.5, 540), (15, 565), (14.5, 590), (13.5, 616)), wrap, dens=1.2); add('ringb', cy((13, 611), (17.5, 615), (18.5, 621), (17.5, 627), (12.5, 630)), STEEL, dens=1.1); add('shaft', orient(sweep(A([Q(CX, y) for y in (626, 800, 1000, 1200, 1388)]), A([13, 13, 13, 12.6, 12.6]) / U, n=10)), SHAFT, dens=.8)
    add('butt', cy((12, 1380), (17, 1384), (18, 1389), (14, 1396), (15.5, 1405), (19, 1420), (14, 1436), (6, 1452), (.01, 1462)), STEEL, dens=1.1); ch.mats['glow_ice'] = dict(rough=.25, emissive='#5f7fb8', etex=False); return ch
def wrap(T):
    c = T.ch.plain(T, '#3b3650', lo='#171422', hi='#77718f', k=.10); a = np.arctan2(T.P[:, 0], T.P[:, 2]) / TAU; y = T.P[:, 1] * 22; q = np.minimum(np.abs((y + a * 2) % 1 - .5), np.abs((y - a * 2) % 1 - .5)); return mixc(c, hexc('#14111d'), smooth(.12, .03, q) * .8)
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['look'])[0]; reset(); ch = build(); ch.log('면', ch.tri_count()); ch.cull(dist=.05); ch.atlas(ao_size=512); ch.base()
    V = [dict(name='w%d' % a, yaw=a, cx=CX, by=CY, u=U, k=1.0 if a % 180 == 0 else .4) for a in (0, 90, 180, 270)]; ch.sheet('boss_valkyrie_turn', V, fit=False, pre=0, flow=.5, name='vw', side=None, nobg=.05, skip=('wrap',)); ch.finish()
    ch.look('vw1', (0, 45, 90, 180), at=(0, .48, 0), size=3.1, w=420, h=1000, ss=1)
    if mode == 'export': ch.export(tris=2400, lod=.3, height=2.84, note='얼음 창')
