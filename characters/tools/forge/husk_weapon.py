"""무음병의 무기 — 부러진 바이올린 활. 원점은 쥐는 자리, 활대는 +Y, 활털은 -X"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from hero_weapon import ball, ring

WOOD = dict(c='#4a3a4c', lo='#1d1524', hi='#8a7382', k=.22, d=(0, 1, 0), f=1.5, ao=.9)
def cam(y): return .030 * np.sin(np.clip((y + .1) / 1.0, 0, 1) * math.pi) - .006      # 활대의 휨 (+X)
def build():
    ch = Char('husk_weapon', None, tex=512, dist=.03); add = ch.add; r = hash01('bow')
    # 활대: 여덟모에서 둥글게, 끝은 비스듬히 쪼개졌다
    y = np.r_[np.linspace(-.150, .74, 12), .79, .83]; P = np.stack([cam(y), y, 0 * y], 1); R = np.interp(y, [-.15, .0, .5, .74, .83], [.0125, .0125, .0110, .0105, .0085]); add('stick', sweep(P, R, R * .92, n=8, up=(0, 0, 1), cap=(True, False)), WOOD, dens=1.0)
    L = []
    for a, l, w, dx, dz in ((0.2, .175, .0066, .012, .000), (1.9, .10, .0055, -.006, .010), (3.3, .135, .0058, -.012, -.006), (4.6, .075, .0050, .010, -.013), (5.5, .055, .0045, .018, .008)):
        b = A((cam(.80) + math.cos(a) * .0045, .785, math.sin(a) * .0045)); q = spline([b, b + (dx * .35, l * .5, dz * .35), b + (dx, l, dz)], 6); L.append(sweep(q, np.array([1.0, 1.05, .9, .62, .32, .04]) * w, np.array([1.0, 1.0, .8, .55, .28, .04]) * w * .55, n=5, up=(math.cos(a), 0, math.sin(a)), cap=(False, True)))
    add('splinter', join(L), dict(c='#8d7466', lo='#3a2a30', hi='#d9c3a0', k=.25, d=(0, 1, 0), f=2.0), dens=1.0)
    # 갈라진 틈에서 벌어진 긴 조각
    q = spline([(cam(.52) + .010, .50, .002), (cam(.60) + .016, .60, .004), (cam(.68) + .034, .69, .008)], 7); add('shard', sweep(q, [.001, .006, .0065, .006, .0045, .003, .0005], [.001, .003, .0035, .003, .0025, .0015, .0005], n=5, cap=(True, True)), dict(c='#7a6258', lo='#33252c', hi='#cdb694', k=.2, d=(0, 1, 0)), dens=.8, lod=.4)
    # 감은 가죽과 은실
    gy = np.linspace(-.085, .060, 9); add('grip', sweep(np.stack([cam(gy), gy, 0 * gy], 1), .0168 + .0012 * np.cos(np.arange(9) * math.pi), n=10, up=(0, 0, 1)), dict(c='#2a2333', lo='#0f0c14', hi='#5b5068', k=.2, d=(1, 0, 0)), dens=1.0)
    a = np.linspace(0, TAU * 5, 46); w = sweep(np.stack([np.cos(a) * .0165 + cam(.075), lerp(.064, .100, a / a[-1]), np.sin(a) * .0165], 1), .0036, n=5); add('thread', w, dict(c='#a08a5a', lo='#4b3c22', hi='#e6d6a4', k=.2), dens=.7, lod=.5)
    # 프로그(활털 고정 틀)와 조임 나사
    c = lambda y: cam(y); o = [(-.012, .112), (-.050, .118), (-.058, .134), (-.056, .176), (-.046, .190), (-.012, .196)]; f = slab(rounded(A(o), .006, .008), .022, r=.004, n=2, back=True); f.v[:, 2] -= .011; f.v[:, 0] += c(.15); add('frog', f, dict(c='#1f1a28', lo='#0a080e', hi='#5a5068', k=.12, ao=.6), dens=1.1)
    eye = []
    for s in (1, -1): e = ball((c(.15) - .035, .153, s * .0105), .0092, 10); e.v[:, 2] = s * .0112 + (e.v[:, 2] - s * .0105) * .28; eye.append(e)
    add('eye', join(eye), dict(c='#b89e64', lo='#5a4828', hi='#f0e2b4', k=.15), dens=1.0, lod=.5)
    fr = slab(rounded(A([(-.060, -.012), (-.028, -.012), (-.028, .012), (-.060, .012)]), .004, .006), .016, r=.002, n=1); v = fr.v.copy(); fr.v = np.stack([v[:, 0] + c(.19), v[:, 2] + .186, v[:, 1]], 1); add('ferrule', orient(fr), dict(c='#a08a5a', lo='#4b3c22', hi='#e6d6a4', k=.2), dens=.9)
    add('button', join([ring(-.158, .0125, .006), ring(-.172, .0105, .008), ball((0, -.182, 0), .0085, 8)]), dict(c='#a08a5a', lo='#4b3c22', hi='#e6d6a4', k=.2), dens=.9, lod=.6)
    # 활털: 아래는 아직 팽팽한 띠, 위는 풀려 흩날린다
    H = []
    for i in range(7):
        z = lerp(-.008, .008, i / 6); x0 = c(.2) - .043; e = r.rand(4); l = .28 + .42 * e[0]; q = spline([(x0, .200, z), (x0 + .004, .200 + l * .45, z * 1.1), (x0 - .010 - .05 * e[1], .200 + l * .78, z * 2 + (e[2] - .5) * .05), (x0 - .055 - .10 * e[1], .200 + l * (.86 + .12 * e[3]), z * 3 + (e[2] - .5) * .12), (x0 - .10 - .09 * e[1], .200 + l * .62, z * 3 + (e[2] - .5) * .16)], 11); H.append(sweep(q, np.linspace(.0042, .0010, 11), np.linspace(.0016, .0007, 11), n=4, cap=(False, True)))
    for i in range(3): z = (-.005, .001, .006)[i]; q = spline([(c(.2) - .043, .200, z), (c(.4) - .036, .42, z * 1.2), (c(.70) - .014, .715, z * .7)], 7); H.append(sweep(q, .0036, .0013, n=4, cap=(False, False)))
    add('hair', join(H), dict(c='#a59c8c', lo='#5a5260', hi='#e2dac6', k=.25, d=(0, 1, 0), f=2.0), dens=.7, lod=.35)
    y = .708; add('wrap', sweep(np.stack([cam(np.full(28, y)) + np.cos(np.linspace(0, TAU * 3, 28)) * .0125, np.linspace(y - .012, y + .012, 28), np.sin(np.linspace(0, TAU * 3, 28)) * .0125], 1), .0030, n=4), dict(c='#a59c8c', lo='#5a5260', hi='#e2dac6', k=.2), dens=.6, lod=.3)
    return ch
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['look'])[0]; reset(); ch = build(); ch.log('면', sum(ch.tri_count().values()), ch.tri_count()); ch.cull(dist=.05); ch.atlas(ao_size=512); ch.base()
    ch.look('hw1', (0, 90), at=(0, .38, 0), size=1.25, w=420, h=900, ss=1); ch.look('hw2', (0, 35, 180), at=(0, .06, 0), size=.46, w=560, h=900, ss=1)
    if mode == 'export': ch.export(tris=2200, lod=.3, height=1.1, note='부러진 활')
