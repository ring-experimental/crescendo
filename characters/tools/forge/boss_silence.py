"""대침묵 — 얼굴 없는 거대한 그림자 지휘자. 찢어진 악보 망토. 1.94m 틀로 짓고 4.2m로 키운다"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bosses import *
from char import flip_view
from wardrobe import *
from hair import lock
from rig import Rig, setw, by_length, along_chain, mixw
K = 4.2 / 1.94; U0 = 684.0; BY = 1452.0; CB = 1698.0
INK = dict(lo='#14111f', hi='#6a6488'); COAT = dict(c='#33304a', inner='#3f2f45', k=.13, **INK); LAPEL = dict(c='#3a3650', inner='#4a3a58', k=.12, seam=.006, **INK); TROU = dict(c='#2c2a3e', inner='#1a1728', k=.14, **INK); VEST = dict(c='#4a3b5c', inner='#1a1728', k=.12, lo='#1f182b', hi='#8a769c'); HAND = dict(c='#857f86', lo='#3a3440', hi='#c7c2c4', k=.14); WHITE = dict(c='#c9c3b8', lo='#6e6872', hi='#f3efe4', k=.10); PAPER = dict(c='#a79fae', lo='#4a4460', hi='#ddd6d6', k=.10, ao=.7); GOLD = dict(c='#c8b07e', lo='#5d5038', hi='#f0e2b8', k=.12); SMOKE = dict(c='#25222c', lo='#0c0a10', hi='#5b5764', k=.22)
X = lambda m: np.abs(m.v[:, 0])
def deci_w(m, n, sk): q = deci(m, n); dress(q, sk); return edge_dist(q)

HC = A((0, 1.812, .024))
def egg(p): return smin(sd_ell(p, HC, (.0855, .127, .092)), sd_ell(p, HC + (0, .028, -.040), (.078, .092, .080)), .03)
def head(ch, P):
    """달걀 같은 흰 껍데기, 텅 빈 어둠, 빛나는 온쉼표, 뒤로 흐르는 먹물 연기"""
    vz = lambda x, y: .046 + .089 * np.sqrt(np.maximum(1 - (x / .071) ** 2 - ((y - 1.810) / .111) ** 2, 0)); f = lambda p: smax(egg(p), p[:, 2] - .046 - .045 * ((p[:, 1] - 1.81) / .115) ** 2, .010); m = sdf_mesh(f, HC - (.11, .15, .15), HC + (.11, .15, .11), .0078); m = deci(m, 1500); ch.add('shellhead', setw(m, Head=1.0), dict(c='#b9b4b4', lo='#57525e', hi='#efeae4', k=.08), dens=1.2)
    a = np.linspace(0, math.pi / 2, 9); m = lathe([(math.sin(t), math.cos(t)) for t in a], 30); m = Mesh(np.c_[m.v[:, 0] * .0715, m.v[:, 2] * -.1115, m.v[:, 1] * .089], m.f); m = m.flip() if (m.normals()[:, 2].mean() < 0) else m; m.v = m.v + (0, 1.810, .046); rm = np.nonzero(m.v[:, 2] < .0465)[0]; m.v[rm, 2] += .045 * ((m.v[rm, 1] - 1.81) / .115) ** 2 - .006; ch.add('void', setw(m, Head=1.0), dict(c='#0b0a12', lo='#020203', hi='#2a2840', k=.04, ao=.2, top=.02), dens=1.0, fix=False)
    t = np.linspace(0, TAU, 40, endpoint=False); q = np.stack([.0785 * np.sin(t), 1.8115 + .1185 * np.cos(t), .049 + .043 * np.cos(t) ** 2], 1); ch.add('rim', setw(orient(sweep(q, .0062, .0085, n=7, closed=True, up=(0, 0, 1))), Head=1.0), dict(c='#cfc8c0', lo='#7d747c', hi='#fbf6ec', k=.07, ao=.6), dens=1.0, lod=.5)
    def plate(x0, x1, y0, y1, n, off, th): x = np.linspace(x0, x1, n); G = np.stack([np.stack([x, np.full(n, y), vz(x, np.full(n, y)) + off], 1) for y in (y0, y1)]); q = orient(shell(G, th)); return Mesh(q.v, q.f)
    g = join([plate(-.043, .043, 1.8155, 1.8225, 13, .004, .004), plate(-.024, .024, 1.797, 1.8165, 7, .005, .005)]); ch.add('rest', setw(g, Head=1.0), dict(c='#fbeccb', lo='#e6cf9c', hi='#ffffff', k=.02, ao=0, top=0), dens=1.0, glb='glow_rest', cover=0)
    # 연기: 머리 위와 뒤를 덮고 왼쪽 뒤로 흐른다
    cap = sdf_mesh(lambda p: egg(p) - .0045 + .0035 * np.sin(np.arctan2(p[:, 0], p[:, 1] - 1.79) * 17 + p[:, 2] * 30), HC - (.12, .15, .16), HC + (.12, .16, .12), .0095, relax=1); v = cap.v; an = np.degrees(np.arctan2(np.abs(v[:, 0]), v[:, 1] - 1.80)); lim = np.interp(an, [0, 30, 60, 90, 120, 180], [.050, .040, .008, -.024, -.052, -.087]) + .018 * np.sin(an * .35 + np.sign(v[:, 0])) + .012 * np.sin(an * .9); cap = clip(cap, lim - v[:, 2]); ch.add('hair', setw(cap, Head=1.0), SMOKE, dens=.9)
    pts = A([(.010, 1.900, -.030), (.040, 1.935, -.110), (.085, 1.955, -.190), (.140, 1.960, -.270), (.200, 1.975, -.350)]); ns = ch.rig.chain('x_hair', 'Head', pts, z=(0, 1, 0), stiffness=.12, damping=.22, gravity=.10, wind=.8); L = []; r = hash01('smoke')
    W = [([(.00, 1.925, .055), (.015, 1.955, -.020), (.050, 1.955, -.100), (.095, 1.985, -.170), (.150, 1.965, -.230), (.205, 1.985, -.290), (.260, 2.005, -.375)], .021), ([(-.02, 1.922, .050), (.000, 1.962, -.010), (.030, 1.968, -.070), (.050, 2.005, -.085), (.075, 2.018, -.125)], .014), ([(.030, 1.918, .040), (.060, 1.930, -.060), (.100, 1.935, -.130), (.150, 1.920, -.190), (.190, 1.945, -.250), (.235, 1.950, -.310)], .020), ([(.055, 1.890, .010), (.075, 1.880, -.075), (.115, 1.862, -.120), (.150, 1.880, -.165), (.165, 1.915, -.190), (.200, 1.918, -.235)], .017),
         ([(.040, 1.905, -.030), (.055, 1.905, -.115), (.075, 1.895, -.170), (.110, 1.915, -.230)], .017), ([(-.03, 1.910, .020), (-.02, 1.925, -.080), (.010, 1.925, -.150), (.045, 1.945, -.215), (.095, 1.935, -.270)], .021), ([(-.05, 1.885, .000), (-.045, 1.890, -.090), (-.015, 1.885, -.150), (.020, 1.905, -.210)], .017), ([(-.055, 1.915, .040), (-.092, 1.900, .010), (-.098, 1.860, -.010), (-.086, 1.825, -.005), (-.092, 1.795, -.012)], .011), ([(-.035, 1.930, .055), (-.075, 1.930, .035), (-.102, 1.890, .000), (-.108, 1.850, -.030)], .010),
         ([(.050, 1.915, .040), (.090, 1.900, .000), (.098, 1.860, -.030), (.092, 1.825, -.040), (.108, 1.800, -.060)], .011), ([(.020, 1.845, -.070), (.035, 1.840, -.130), (.070, 1.850, -.175), (.100, 1.842, -.215)], .015), ([(-.02, 1.850, -.070), (-.030, 1.840, -.130), (-.005, 1.845, -.180), (.015, 1.862, -.225)], .015), ([(0, 1.795, -.050), (.012, 1.780, -.105), (.045, 1.790, -.145), (.060, 1.812, -.170)], .012), ([(-.045, 1.810, -.045), (-.055, 1.790, -.095), (-.035, 1.785, -.140), (-.020, 1.800, -.165)], .011), ([(.010, 1.930, .030), (-.020, 1.965, .010), (.005, 1.985, -.030), (.020, 1.980, -.075)], .010)]
    for i, (p, w) in enumerate(W): p = A(p, float); L.append(lock(p, w, w * .62, HC, n=int(5 + 2.1 * len(p)), m=5, root=.45, peak=.22, cone=1.05)); q = p + (r.rand(3) - .5) * .02 + A((.004, -.010, -.006)) * np.linspace(0, 1.6, len(p))[:, None]; L.append(lock(q, w * .6, w * .4, HC, n=int(4 + 1.8 * len(p)), m=4, root=.45, peak=.25, cone=1.05))
    m = join(L); k = smooth(-.055, -.13, m.v[:, 2]); w = along_chain(m.v, pts, ns, 'Head', .5); m.w = {n: x * k for n, x in w.items()}; m.w['Head'] = m.w.get('Head', 0) + (1 - k); ch.add('smoke', m, SMOKE, dens=.75, lod=.45, views=['front', 'left'])
def collar(ch, sk, P):
    """머리를 감싸는 높은 깃: 앞이 열려 뾰족하고 위로 벌어진다"""
    d = np.r_[np.linspace(68, 180, 17), np.linspace(180, 292, 17)[1:]]; a = np.radians(d); e = 180 - np.abs(d - 180); t = np.linspace(0, 1, 7)[:, None]; c = A((0, 0, -.030)); bot = np.stack([.088 * np.sin(a), np.interp(e, [68, 90, 120, 180], [1.606, 1.626, 1.636, 1.644]), np.interp(e, [68, 90, 130, 180], [.076, .020, -.045, -.072])], 1); top = np.stack([np.sign(np.sin(a)) * np.interp(e, [68, 84, 105, 130, 155, 180], [.164, .160, .150, .121, .066, 0]), np.interp(e, [68, 84, 130, 180], [1.721, 1.732, 1.762, 1.776]), np.interp(e, [68, 84, 105, 130, 155, 180], [.057, .030, -.015, -.058, -.081, -.088])], 1)
    k = t ** 1.45; G = np.stack([bot[None, :, 0] * (1 - k) + top[None, :, 0] * k, bot[None, :, 1] * (1 - t) + top[None, :, 1] * t, bot[None, :, 2] * (1 - k) + top[None, :, 2] * k], -1) + c; m = orient(shell(G, .006)); k = smooth(1.66, 1.74, m.v[:, 1]); m.w = dict(spine_03=(1 - k) * .8, neck_01=.2 + .8 * k); ch.add('collar', m, LAPEL, dens=1.0)
    es = np.concatenate([G[:, 0], G[-1, 1:-1], G[::-1, -1]]); q = resample(es, 46); m = orient(sweep(q, .0034, n=5, up=(0, .3, 1))); k = smooth(1.66, 1.74, m.v[:, 1]); m.w = dict(spine_03=(1 - k) * .8, neck_01=.2 + .8 * k); ch.add('trimc', m, GOLD, dens=1.0, lod=.4)
def cravat(ch, sk, S):
    q = A([S.front(x, y) for x, y in ((0, 1.62), (0, 1.5))]); L = []
    for i, (y, r, z) in enumerate(((1.652, .0600, .004), (1.676, .0580, .003), (1.697, .0555, .002))): t = np.linspace(0, TAU, 30, endpoint=False); L.append(sweep(np.stack([r * np.sin(t), y + .010 * np.cos(t) * (1 if i < 2 else .6) - .004 * i * np.cos(t), .006 + z + r * 1.02 * np.cos(t)], 1), .0075, .0150, n=7, closed=True, up=(0, 1, 0)))
    m = join(L); m.w = dict(neck_01=np.full(len(m.v), .75), spine_03=np.full(len(m.v), .25)); ch.add('band', orient(m), WHITE, dens=1.0)
    n, nv = 23, 13; t = np.linspace(0, 1, nv)[:, None]; u = np.linspace(-1, 1, n)[None]; hw = np.interp(t, [0, .10, .35, .62, .85, 1], [.018, .036, .068, .058, .030, .004]); x = u * hw; y = 1.628 + (1.434 - 1.628) * t + .012 * (u ** 2) * (1 - t); z = np.stack([S.front(x[i], np.minimum(y[i], 1.585))[:, 2] for i in range(nv)]); z = np.maximum(z, np.interp(y, [1.45, 1.60], [.112, .074])) + .008 + .020 * np.sin(math.pi * np.clip(t, .03, .97)) * (1 - .5 * u * u) + .0055 * np.cos(u * math.pi * 3.2) * smooth(0, .25, t) * smooth(1.02, .8, t); m = orient(shell(np.stack([x, y, z], -1), .006)); ch.add('jabot', stiff(m, sk, 16), WHITE, dens=1.1)
    m = sdf_mesh(lambda p: smin(sd_ell(p, (0, 1.634, .092), (.028, .020, .020)), sd_ell(p, (0, 1.622, .096), (.019, .017, .018)), .012), A((-.05, 1.59, .05)), A((.05, 1.67, .14)), .0075, relax=2); m = deci(m, 260); m.w = dict(neck_01=np.full(len(m.v), .4), spine_03=np.full(len(m.v), .6)); ch.add('knot', m, WHITE, dens=1.1)

BOT = ([-1, -.87, -.75, -.6, -.5, -.46, -.35, -.2, -.13, 0, .13, .25, .4, .5, .62, .72, .85, 1], [1285, 1362, 1232, 1262, 1215, 1290, 1243, 1250, 1318, 1255, 1292, 1240, 1265, 1225, 1275, 1232, 1356, 1290])
SHEETS = [[(1556, 391), (1630, 407), (1602, 507), (1526, 494)], [(1633, 418), (1695, 424), (1686, 533), (1597, 525)], [(1697, 430), (1741, 422), (1777, 532), (1689, 549)], [(1741, 408), (1816, 392), (1841, 494), (1764, 515)],
    [(1546, 484), (1628, 500), (1608, 606), (1529, 589)], [(1629, 512), (1692, 520), (1677, 652), (1587, 634)], [(1698, 535), (1779, 517), (1802, 612), (1716, 632)], [(1782, 500), (1822, 490), (1838, 588), (1800, 600)],
    [(1543, 578), (1612, 592), (1594, 702), (1513, 692)], [(1662, 590), (1733, 590), (1729, 716), (1639, 724)], [(1753, 606), (1830, 582), (1854, 693), (1782, 716)], [(1614, 640), (1648, 648), (1642, 700), (1600, 690)], [(1734, 612), (1760, 612), (1770, 696), (1733, 700)],
    [(1528, 685), (1584, 698), (1567, 778), (1506, 758)], [(1594, 682), (1670, 706), (1644, 812), (1560, 800)], [(1669, 712), (1714, 712), (1738, 843), (1646, 848)], [(1716, 706), (1794, 688), (1820, 800), (1738, 822)], [(1794, 698), (1845, 686), (1862, 750), (1812, 764)],
    [(1516, 752), (1583, 790), (1558, 888), (1483, 862)], [(1606, 796), (1691, 826), (1682, 922), (1589, 924)], [(1712, 830), (1793, 804), (1828, 935), (1741, 955)], [(1790, 790), (1855, 748), (1882, 853), (1818, 880)],
    [(1500, 852), (1578, 866), (1530, 1000), (1461, 972)], [(1582, 900), (1662, 924), (1635, 1048), (1548, 1026)], [(1674, 880), (1726, 880), (1760, 1012), (1671, 1020)], [(1810, 864), (1865, 844), (1905, 965), (1838, 993)],
    [(1484, 965), (1548, 984), (1505, 1128), (1435, 1104)], [(1616, 1020), (1705, 1012), (1686, 1152), (1594, 1135)], [(1716, 1002), (1796, 954), (1828, 1085), (1747, 1113)], [(1830, 1000), (1888, 968), (1935, 1115), (1865, 1125)], [(1547, 1012), (1588, 1028), (1577, 1092), (1535, 1080)]]
PINS = [(1571, 394, -12), (1598, 401, -10), (1657, 421, -2), (1719, 424, 8), (1773, 402, 12), (1799, 393, 14), (1628, 698, -6), (1752, 699, 10)]
def cape(ch, SB, P):
    """악보 망토: 어두운 바탕천에 낱장을 비늘처럼 꿰맸다. 낱장의 자리는 뒷모습 그림에서 읽었다"""
    yf = lambda py: (BY - py) / U0; WY, WW = [.10, .28, .507, .705, .863, 1.015, 1.11, 1.26, 1.392, 1.57], [.372, .376, .365, .325, .292, .262, .249, .230, .230, .200]; ZY, ZC = [.10, .24, .507, .72, .85, 1.11, 1.36, 1.50, 1.57], [-.400, -.375, -.308, -.265, -.244, -.214, -.190, -.166, -.154]; ZE = [-.17, -.16, -.150, -.145, -.142, -.135, -.125, -.105, -.085]; nu, nv = 55, 17; u = np.linspace(-1, 1, nu); t = np.linspace(0, 1, nv)[:, None]
    def surf(x, y): w = np.interp(y, WY, WW); q = clamp(x / w, -1.02, 1.02); k = np.abs(q) ** 2.4; z = np.interp(y, ZY, ZC) * (1 - k) + np.interp(y, ZY, ZE) * k; return z + .016 * smooth(1.45, .4, y) * np.cos(q * math.pi * 4.5) * (1 - .4 * q * q)
    top = 1.572 - .020 * np.cos(u * math.pi / 2) ** 2; yb = yf(np.interp(-u, *BOT)) + rag(u * .3, 8, .030, .014) - .012; Y = top + (yb - top) * t; X_ = u * np.interp(Y, WY, WW); G = np.stack([X_, Y, surf(X_, Y)], -1); ns = {}; yk = np.linspace(1.555, .20, 6); cols = (('_l', .74), ('_c', 0.0), ('_r', -.74))
    for sd, uu in cols: x = uu * np.interp(yk, WY, WW); ns[sd] = ch.rig.chain('x_cape', 'spine_03', np.stack([x, yk, surf(x, yk)], 1), z=(0, 0, -1), side=sd, stiffness=.10, damping=.30, gravity=1.0, wind=.6, collide=['pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r'], radius=.12)
    S = 1.555 - yk
    def weigh(m):
        uu = m.v[:, 0] / np.interp(m.v[:, 1], WY, WW); k = {'_l': smooth(.0, .74, uu), '_r': smooth(.0, .74, -uu)}; k['_c'] = 1 - k['_l'] - k['_r']; w = {}
        for sd, _ in cols:
            for b_, x in by_length(1.555 - m.v[:, 1], S, ns[sd], 'spine_03', .5).items(): w[b_] = w.get(b_, 0) + x * k[sd]
        m.w = w; return m
    base = orient(shell(G[::-1], .007)); ch.add('cape', weigh(base), dict(c='#26232f', lo='#0e0c14', hi='#4b4757', inner='#3a3348', k=.2), dens=.62, bdens=.7); L, Q = [], []; r = hash01('sheets')
    for i, q in enumerate(SHEETS):
        q = A([(-(x - CB) / U0, yf(y)) for x, y in q], float); n = 6; a, b_ = np.meshgrid(np.linspace(0, 1, 5), np.linspace(0, 1, n)); p = ((1 - a) * (1 - b_))[..., None] * q[0] + (a * (1 - b_))[..., None] * q[1] + (a * b_)[..., None] * q[2] + ((1 - a) * b_)[..., None] * q[3]; hem = r.rand(5) * .010 - .003; p[-1, :, 1] += hem; lay = .0085 + .0020 * (i % 3); lift = lay + .020 * b_ ** 1.5 + .010 * (b_ ** 2) * np.abs(2 * a - 1) ** 2 * r.rand() + .003 * np.sin(b_ * 5 + i); z = surf(p[..., 0], p[..., 1]) - lift; m = orient(shell(np.concatenate([p, z[..., None]], -1), .0022)); m = Mesh(m.v, m.f); m.attr['dk'] = np.full(len(m.v), smooth(.75, .40, float(p[..., 1].mean()))); L.append(m)
    ch.add('sheets', weigh(join(L)), lambda T: ch.plain(T, **PAPER) * (1 - .62 * T.a('dk'))[:, None], dens=1.0, lod=.55)
    for x, y, an in PINS: c = A((-(x - CB) / U0, yf(y), 0)); c[2] = surf(c[0], c[1]) - .017; b = slab(rounded([(-.005, -.014), (.005, -.014), (.0055, .014), (-.0055, .014)], .002, 2), .009, r=.0015, n=1); b.v = b.v @ rot('z', math.radians(an)).T + c; Q.append(Mesh(b.v, b.f))
    ch.add('pins', weigh(orient(join(Q))), dict(c='#94815f', lo='#40352a', hi='#cdbb92', k=.1), dens=.9, lod=.3)

def build():
    b = human('boss_silence'); sk = skin(b); P = b.P; ch = Char('boss_silence', Rig(b), tex=2048, dist=.09); add = ch.add; R = ch.rig; ch.log('뼈', {k: np.round(P[k], 3) for k in ('Head', 'neck_01', 'spine_03', 'upperarm_l', 'lowerarm_l', 'hand_l', 'pelvis', 'thigh_l', 'calf_l', 'foot_l')})
    xH, xE, xS, yA = P['hand_l'][0], P['lowerarm_l'][0], P['upperarm_l'][0], P['upperarm_l'][1]; W0 = 1.190
    # ── 바지와 구두 ──
    def leg_off(m): y = m.v[:, 1]; return .009 + .010 * smooth(1.0, .7, y) + .012 * smooth(.45, .12, y)
    fa = lambda m: np.arctan2(m.v[:, 0] - np.sign(m.v[:, 0]) * P['foot_l'][0], m.v[:, 2] + .03) * .06 + np.sign(m.v[:, 0])
    tr = wear(sk, lambda m: np.minimum(W0 + .02 - m.v[:, 1], m.v[:, 1] - .078 - rag(fa(m), 3, .040, .02) - .02 * smooth(-.02, .06, m.v[:, 2])), off=leg_off, it=50); tr = thicken(deci_w(tr, 3800, sk), .005, .05); add('trousers', tr, TROU, dens=.95, fix=False)
    for s, sd in ((1, '_l'), (-1, '_r')): f = shoe(sk, sd, top=.115, off=.006, tris_=950, extra=lambda p, k: sd_ell(p, (P['ball_l'][0] * k + .004 * k, .034, P['ball_l'][2] + .050), (.034, .024, .070))); add('shoe' + sd, f, dict(c='#1b1a22', lo='#08070c', hi='#5a5866', k=.14), dens=.9); add('sole' + sd, sole(f, sk, sd, th=.020, y0=-.001, grow=-.008), dict(c='#121117', lo='#050508', hi='#3a3846', k=.1), dens=.6)
    # ── 조끼 ──
    def vest_cut(m): x, y, z = X(m), m.v[:, 1], m.v[:, 2]; hem = y - np.interp(x, [0, .043, .14, .2], [1.160, 1.128, 1.170, 1.18]); return np.minimum(np.minimum(hem, .170 - x), np.minimum(np.where(y > 1.42, x - np.interp(y, [1.42, 1.60, 1.64], [0, .070, .078]), 1.0), np.minimum(1.632 - y, z + .01)))
    vest = wear(sk, vest_cut, off=.0105, it=18); vest = thicken(deci_w(vest, 1300, sk), .004, .02); SV = Surface(vest); add('vest', vest, dict(VEST, seam=.006), fix=False, dens=1.1); L = []
    for py in (505, 541, 578, 615, 651): q = SV.front(0.0, (BY - py) / U0); bt = orient(lathe([(0, .0058), (.0055, .0052), (.0085, .0030), (.0090, 0), (.0080, -.003), (0, -.003)], 10)); bt.v = bt.v @ rot('x', math.pi / 2).T + q + (0, 0, .002); L.append(bt)
    add('buttons', stiff(join(L), sk), GOLD, dens=1.2, lod=.3)
    sh = wear(sk, lambda m: np.minimum(np.minimum(.100 - X(m), np.where(m.v[:, 2] > .0, 1.0, -1.0)), np.minimum(m.v[:, 1] - 1.40, 1.668 - m.v[:, 1])), off=.005, it=10); sh = deci_w(sh, 420, sk); add('shirt', thicken(sh, .003, .02), WHITE, fix=False, dens=.9)
    # ── 연미복 ──
    edge = lambda y: np.interp(y, [1.14, 1.187, 1.304, 1.45, 1.611, 1.68], [.055, .051, .051, .066, .085, .085])
    def coat_cut(m): x, y, z = X(m), m.v[:, 1], m.v[:, 2]; arm = (x > .16) & (y > 1.36); hem = y - np.interp(x, [.05, .060, .13, .15, .3], [1.152, 1.146, 1.187, W0, W0]); hem = np.where(z > -.01, hem, y - W0); front = np.where(z > .0, x - edge(y), 1.0); neck = np.where(x < .13, 1.680 - y + .025 * smooth(.02, -.04, z), 1.0); return np.minimum(np.where(arm, 1.0, np.minimum(hem, front)), np.minimum(neck, xH - .030 - x))
    def coat_off(m): x, y = X(m), m.v[:, 1]; a = smooth(xS, xS + .07, x) * (y > 1.36); return .0165 - .004 * smooth(1.40, 1.25, y) * (1 - a) + a * (.003 + .006 * smooth(xE + .12, xE - .05, x) + .010 * smooth(xE, xH, x)) + .016 * smooth(.055, .11, x) * smooth(.29, .20, x) * smooth(1.55, 1.60, y)
    coat = wear(sk, coat_cut, off=coat_off, it=20); coat = deci_w(coat, 6300, sk); smooth_w(coat, 2); epaulet(coat, P, x1=xS + .040, lift=.006); coat = thicken(coat, .006, .03); SC_ = Surface(coat); full = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.10, 1.69 - m.v[:, 1]), .36 - X(m)), off=coat_off, it=20); SF_ = Surface(full); add('coat', coat, dict(COAT, seam=.008), fix=False, dens=1.1); fc = smooth_fn(lambda x, y: SF_.front(x, y), .008)
    for s in (1, -1):
        lp = [(.0505, 1.300), (.082, 1.372), (.110, 1.436), (.150, 1.512), (.188, 1.586), (.120, 1.578), (.088, 1.612), (.068, 1.480), (.056, 1.380)]; m = panel(fc, outline([(x * s, y) for x, y in lp], .020), th=.005, off=.0055, h=.03); add('lapel%+d' % s, dress(m, sk), LAPEL, dens=1.1); ln = A([(.0505, 1.300), (.082, 1.372), (.110, 1.436), (.150, 1.512), (.188, 1.586), (.120, 1.578), (.088, 1.612)]); q = resample(ln, 20); q = fc(q[:, 0] * s, q[:, 1]) + (0, 0, .0122); add('trim%+d' % s, dress(orient(sweep(q, .0034, n=5, up=(0, 0, 1))), sk), GOLD, dens=1.0, lod=.4)
    for s, sd in ((1, '_l'), (-1, '_r')):
        cf = wear(sk, lambda m: np.minimum(m.v[:, 0] * s - (xH - .050), xH + .010 - m.v[:, 0] * s), off=.0135, it=30); cf = thicken(deci_w(cf, 260, sk), .004, .02); add('cuff' + sd, cf, WHITE, fix=False, dens=.9)
        L = []
        for i in range(3): p = SC_.cast(A((s * (xH - .050 - .021 * i), yA + .15, P['hand_l'][2] - .034)), A((0, -1.0, .12))); q = orient(lathe([(0, .0046), (.0046, .0036), (.0064, 0), (0, -.003)], 8)); q.v = q.v + p; L.append(q)
        add('cbtn' + sd, stiff(join(L), sk), GOLD, dens=1.0, lod=.3)
    nk = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.58, 1.755 - m.v[:, 1]), .085 - X(m)), off=.002, it=4); add('neck', deci_w(nk, 420, sk), dict(c='#3a3640', lo='#17151c', hi='#7a7580', k=.1), dens=.7, fix=False, cover=0)
    collar(ch, sk, P); cravat(ch, sk, SF_)
    # ── 가슴에 박힌 금빛 지휘봉 조각 (그림의 화소에서) ──
    L = []
    for (x0, y0), (x1, y1), w, z1 in (((506, 409), (574, 324), 9, .050), ((500, 415), (513, 358), 6, .040), ((505, 428), (558, 399), 5.5, .030), ((506, 438), (531, 456), 6, .022), ((496, 440), (479, 467), 6.5, .020), ((492, 433), (479, 443), 4, .014), ((495, 414), (483, 403), 4, .014)):
        f = lambda x, y, z: fc(A([(x - 420) / U0]), A([(BY - y) / U0]))[0] + (0, 0, z); a, e = f(x0, y0, .013), f(x1, y1, 0); e[2] = a[2] + z1; L.append(sweep(np.stack([a, lerp(a, e, .22), lerp(a, e, .72), e]), A([w * .5, w, w * .75, .4]) / U0 * .62, n=5, up=(0, 0, 1)))
    add('brooch', stiff(orient(join(L)), sk), GOLD, dens=1.3, lod=.5)
    tails(ch, b, sk, SC_, W0); hands(ch, sk, b, HAND, n=1700, x0=-.012, dens=1.1); grips(ch, b); cape(ch, Surface(coat), P); head(ch, P); ch.mats['glow_rest'] = dict(rough=.5, emissive='#ffe3ad', etex=False); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:20]); ch.scale(K); return ch, b, sk
def tails(ch, b, sk, SC_, W0):
    """연미복 자락: 허리에서 옆으로 벌어졌다가 뒤로 길게 모인다. 안감은 자주색"""
    R = ch.rig; S = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > .30).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .30).all(1))[0])); D = np.radians; nu, nv = 21, 13; u = np.linspace(0, 1, nu); t = np.linspace(0, 1, nv); a0 = np.interp(t, [0, .3, .6, .85, 1], D([86, 92, 104, 122, 136])); th = a0[:, None] * (1 - u) + D(179.2) * u; top = np.full(nu, W0 + .030); ys = [W0 - .01, .98, .78, .56]
    for s, sd in ((1, '_l'), (-1, '_r')):
        bot = np.interp(u, [0, .10, .5, 1], [.60, .575, .53, .515]); G = drape(S, th, top, bot, nv=nv, off=.022, slope=lambda a: .06 + .13 * np.sin(a) ** 2, c=(0, -.004), fold=lambda u, t: .006 * t ** .8 * np.cos(u * TAU * 1.9 + .2) * smooth(0, .25, t)); TH = th[::-1]; q = SC_.around(TH[-1], top, (0, -.004), .5); G[-1] = q + np.stack([np.sin(TH[-1]), 0 * u, np.cos(TH[-1])], 1) * .0015
        m = orient(shell(G, .006)); mid = int(nu * .55); col = G[::-1, mid]; pts = A([[np.interp(-y, -col[:, 1], col[:, k]) if k != 1 else y for k in range(3)] for y in ys]); q = m if s > 0 else mir(setw(m, pelvis=1.0)); ns = R.chain('x_coat', 'pelvis', pts * A((s, 1, 1)), z=(0, 0, 1), side=sd, stiffness=.30, damping=.32, gravity=1.0, collide=['thigh' + sd, 'calf' + sd], radius=.085); y = q.v[:, 1]; setw(q, **by_length(ys[0] - y, [0, ys[0] - ys[1], ys[0] - ys[2], ys[0] - ys[3]], ns, root='pelvis', blend=.55)); k = smooth(W0 - .06, W0 + .01, y); mixw(q, dress(Mesh(q.v, q.f), sk).w, k); ch.add('tail' + sd, q, dict(COAT, seam=.006), bdens=.7, dens=.85)
def ban(n, c, back):
    """해진 자락에 묻은 바탕색을 걷어낸다"""
    if not n.startswith(('cape', 'tail', 'trousers', 'coat', 'shoe')): return 1.0
    return 1 - smooth(.34, .44, c.mean(-1)) * smooth(.16, .11, c.max(-1) - c.min(-1))
POSE = RG.stand(76, clav=4, fore=0, leg=2.6, curl=(12, 20, 14), toe=26); r_ = lambda a, d: rot(a, math.radians(d))
for q, k in (('_l', 1), ('_r', -1)): POSE['lowerarm' + q] = r_('y', -8 * k)
U = U0 / K
FIT = [dict(name=n, yaw=y, cx=x, k=k) for n, y, x, k in (('front', 0, 420, 1.0), ('left', 90, 1043, .45), ('back', 180, 1698, 1.0))]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['shape'])[0]; reset(); ch, b, sk = build()
    if mode == 'shape':
        for p in ch.pieces: to_obj(p.name, p.mesh, p.mat['c'] if isinstance(p.mat, dict) else '#8f889e')
        shot(WORK + 'shots/silence_s1.png', [0, 40, 90, 180, 220], at=(0, 2.17, 0), size=4.9, w=420, h=620); shot(WORK + 'shots/silence_s2.png', [0, 45, 90, 180], at=(0, 3.70, 0), size=1.75, w=525, h=520)
    else:
        ch.cull(); ch.atlas(ao=mode in ('paint', 'export')); ch.base()
        if mode == 'fit': ch.place('boss_silence_turn', FIT, POSE, name='silence_fit', fixu=U)
        else:
            p, W, cx = flip_view('boss_silence_turn', 890, 1345, 'silence_wide'); mr = lambda q: [(W - (x - 890), y) for x, y in q]; br = [(955, 335), (1050, 320), (1050, 400), (1010, 470), (950, 470)]; arm = [(1050, 370), (1085, 358), (1118, 395), (1128, 500), (1130, 640), (1112, 760), (1092, 950), (1030, 950), (1028, 800), (1040, 700), (1040, 560), (1036, 420)]; cp = [(1132, 380), (1160, 380), (1310, 1300), (1160, 1380), (1130, 1250)]
            V = FIT + [dict(name='right', yaw=-90, cx=cx(1043), k=.45)]; AR = ('coat', 'hand', 'cuff', 'cbtn'); CP = ('cape', 'sheets', 'pins'); ch.sheet(p, V, POSE, W=W, fixu=U, name='silence', guard=('hand', 'cuff'), side=(.8, .5), nobg=.16, still=('void', 'rest', 'shell', 'button', 'sheets', 'pins', 'cape'), skip=('rest', 'smoke', 'rim'), maxd=20, ban=ban, own=[([(378, 192), (458, 192), (458, 234), (378, 234)], ('-',)), ([(938, 192), (1002, 192), (1002, 236), (938, 236)], ('-',)), (mr([(938, 192), (1002, 192), (1002, 236), (938, 236)]), ('-',)), (br, ('brooch', 'coat', 'lapel', 'trim')), (mr(br), ('-',)), (arm, AR), (mr(arm), AR), (cp, CP), (mr(cp), CP)]); ch.finish()
            if mode == 'export': ch.export(tris=58500, lod=.25, height=4.2, note='대침묵. 악보 망토의 그림자 지휘자', quality=84)
            ch.look('silence_l1', (0, 40, 90, 180, 220), at=(0, 2.17, 0), size=4.9, pose=POSE, w=460, h=620, ss=1); ch.look('silence_l2', (0, 45, 90, 180), at=(0, 3.60, 0), size=1.9, w=575, h=600, pose=POSE, ss=1)
