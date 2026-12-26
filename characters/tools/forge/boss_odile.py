"""검은 백조 오딜 — 검은 깃 튀튀의 발레리나, 등의 날개, 백조 가면. 1.826m 틀로 짓고 2.3m로 키운다"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bosses import *
from char import flip_view
from wardrobe import *
import feather as FE
from rig import Rig, setw, by_length, along_chain, mixw
K = 2.3 / 1.826; U0 = 734.0; BY = 1470.0; CF, CS, CB = 455.0, 1354.0, 2265.0
FEA = dict(c='#2a2740', lo='#100e1a', hi='#5b5878', k=.22, d=(0, -1, 0), ao=.85); BOD = dict(c='#221f36', lo='#0d0b17', hi='#4b4868', k=.16, d=(0, 1, 0)); SHEER = dict(c='#6a5a57', lo='#3a2f36', hi='#97857e', k=.08, inner='#4a3d40'); TIGHT = dict(c='#3b333b', lo='#1a161f', hi='#6a5e62', k=.08); SKIN = dict(c='#d3aa95', lo='#8a5f58', hi='#f0d3c0', k=.06, ao=.5); SATIN = dict(c='#2b2843', lo='#100e1b', hi='#6a678c', k=.08, top=.2); HAIR = dict(c='#1f1c2e', lo='#0a0911', hi='#575475', k=.30, d=(0, -.35, -1.0), f=1.4); IVORY = dict(c='#d3c9b4', lo='#857c72', hi='#f7f0df', k=.06); LEAF = dict(c='#c5b48f', lo='#6a5c44', hi='#eee2c0', k=.12); GOLD = dict(c='#b8934f', lo='#5f4622', hi='#edd08a', k=.14); BLACK = dict(c='#17151f', lo='#08070c', hi='#565468', k=.06)
X = lambda m: np.abs(m.v[:, 0]); PX = lambda x, y, c=CF: ((x - c) / U0, (BY - y) / U0)
def deci_w(m, n, sk): q = deci(m, n); dress(q, sk); return edge_dist(q)
def fea_ring(ch, name, S, sk, th, y0, y1, w, off, paint, c, dens=1.0, seed=0, jit=.05, r=.3, **k):
    """몸을 두르는 깃 한 줄 (각 th, 뿌리 높이 y0, 끝 높이 y1)"""
    R_, T_ = S.around(th, y0, c, r), S.around(th, y1, c, r); D = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); q = hash01(name, seed); L = []
    for i in range(len(th)): j = q.rand(3) - .5; L.append(FE.feather(R_[i] + D[i] * (off[0] + .0015 * (i % 2)), T_[i] + D[i] * (off[1] + .002 * (i % 2)) + (T_[i] - R_[i]) * j[0] * 2 * jit, D[i], w * (1 + .2 * j[1]), seed=(name, i), **{**dict(bend=(.05, .10 * j[2]), n=7, tip=.55, sharp_=1.5, th=.003), **k}))
    return ch.add(name, stiff(join(L), sk, 12), paint, dens=dens)

def build():
    b = human('boss_odile'); sk = skin(b); P = b.P; ch = Char('boss_odile', Rig(b), tex=2048, dist=.07); add = ch.add; ch.plume = FE.plume(ch, '#2f2c46', '#0f0d19', '#6a678a', kk=K); H = sk.v[:, 1].max(); ch.log('뼈', H, {k: np.round(P[k], 3) for k in ('Head', 'neck_01', 'spine_03', 'upperarm_l', 'lowerarm_l', 'hand_l', 'pelvis', 'thigh_l', 'calf_l', 'foot_l', 'ball_l')})
    xH, xE, xS, yA = P['hand_l'][0], P['lowerarm_l'][0], P['upperarm_l'][0], P['upperarm_l'][1]
    # ── 다리: 비치는 타이츠, 토슈즈와 리본 ──
    tg = wear(sk, lambda m: np.minimum(1.09 - m.v[:, 1], m.v[:, 1] - .050), off=.0015, it=2); add('tights', deci_w(tg, 4300, sk), TIGHT, dens=.85, fix=False)
    for s, sd in ((1, '_l'), (-1, '_r')):
        bx, bz = P['ball_l'][0] * s, P['ball_l'][2]; f = shoe(sk, sd, top=.080, off=.004, tris_=900, blur=.006, extra=lambda p, k: sd_cap(p, A((bx, .026, bz - .01)), A((bx + .002 * k, .024, bz + .062)), .024, .021)); add('shoe' + sd, f, SATIN, dens=1.1); L = []; an, kn = P['foot' + sd], P['calf' + sd]; hf = lambda m: take(m, np.nonzero((m.v[m.f][:, :, 0] * s > .004).all(1))[0]); SS = Surface(join([Mesh(q.v, q.f) for q in (hf(tg), f)]))
        for y0, tl in ((.098, .030), (.112, -.034), (.140, .026), (.156, -.026), (.176, .0), (.190, .0)): a = np.linspace(0, TAU, 24, endpoint=False); c = lerp(an, kn, clamp((y0 - an[1]) / (kn[1] - an[1]))); q = SS.around(a, y0 + tl * np.sin(a) * (1 if y0 < .17 else 0) + tl * .3 * np.cos(a), (c[0], c[2] + .004), .088); D = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); L.append(strap(q + D * .0014, D, .0068, .0022, n=6, closed=True))
        add('ribbon' + sd, setw(join(L), **{'calf' + sd: .55, 'foot' + sd: .45}), dict(SATIN, c='#35324f'), dens=.9, lod=.5)
    # ── 비치는 천: 가슴 위와 등, 소매 ──
    def yoke(m): x, y = X(m), m.v[:, 1]; pt = smooth(yA - .01, yA + .015, y) * smooth(.045, .0, np.abs(m.v[:, 2] - P['hand_l'][2])); return np.minimum(np.minimum(y - 1.17, np.where(x < .11, 1.552 - y, 1.0)), xH + .004 + .050 * pt - x)
    sh = wear(sk, yoke, off=lambda m: .0022 + .0030 * smooth(xS + .05, xE, X(m)), it=2); add('sheer', deci_w(sh, 5200, sk), SHEER, dens=1.0, fix=False, views=['front', 'back'])
    hands(ch, sk, b, SKIN, n=1050, x0=-.006, dens=1.15); grips(ch, b)
    # ── 몸통: 깃 결의 코르셋 ──
    tf = lambda x: np.interp(x, [0, .02, .055, .085, .11, .135, .155, .2], [1.342, 1.357, 1.382, 1.402, 1.408, 1.385, 1.345, 1.33]); tb = lambda x: np.interp(x, [0, .05, .09, .13, .155, .2], [1.222, 1.245, 1.275, 1.31, 1.345, 1.33])
    def bod(m): x, y, z = X(m), m.v[:, 1], m.v[:, 2]; f = smooth(.0, .05, z); top = tf(x) * f + tb(x) * (1 - f); low = np.interp(x, [0, .06, .143, .2], [1.015, 1.045, 1.095, 1.10]) * f + np.interp(x, [0, .06, .143, .2], [1.040, 1.058, 1.095, 1.10]) * (1 - f); return np.minimum(np.minimum(y - low, top - y), np.where(y > 1.30, .176 - x, .5))
    bd = wear(sk, bod, off=.0055, it=14); bd = deci_w(bd, 2600, sk); bd = thicken(bd, .004, .02); add('bodice', bd, BOD, dens=1.05, fix=False); SB = Surface(bd); ST = Surface(take(sk, np.nonzero((np.abs(sk.v[sk.f][:, :, 0]) < .19).all(1) & (sk.v[sk.f][:, :, 1] > .8).all(1) & (sk.v[sk.f][:, :, 1] < 1.6).all(1))[0])); L = []; r = hash01('bust')
    for row, (n, dy, l, o) in enumerate(((9, .012, .085, .008), (8, -.022, .080, .012), (6, -.055, .075, .015))):
        for s in (1, -1):
            for i in range(n): t = (i + .5) / n; x = lerp(.010, .150 - .006 * row, t); y = tf(x) + dy + .010 * (r.rand() - .3); xr = lerp(x, .070, .42); e = ST.front(x * s, y); q = ST.front(xr * s, y - l); L.append(FE.feather(q + (0, 0, .004 + o * .4), e + (0, 0, .006 + .003 * (i % 2)) + A((s * x, 0, 0)) * .02, (s * .5 * x / .15, .1, 1), .0165, bend=(.10, 0), n=7, tip=.55, sharp_=1.4, th=.003, seed=('bust', row, s, i)))
    add('bust', stiff(join(L), sk, 12), dict(FEA, d=(0, 1, 0)), dens=1.15)
    nc = (0, P['neck_01'][2] + .016); a = np.linspace(0, TAU, 32, endpoint=False); G = np.stack([np.stack([np.sin(a) * rx, np.full(32, y) + dy * np.cos(a), nc[1] + np.cos(a) * rz], 1) for y, rx, rz, dy in ((1.500, .072, .060, -.010), (1.522, .057, .056, -.006), (1.545, .050, .054, 0), (1.560, .050, .055, .002))]); ck = orient(shell(G, .003, closed_u=True)); add('choker', stiff(ck, sk, 12), BOD, dens=.8); SN = Surface(ck, *[Mesh(sh.v, sh.f)])
    t = np.linspace(0, TAU, 22, endpoint=False); fea_ring(ch, 'chk_up', Surface(ck), sk, t, np.full(22, 1.520), 1.571 + .006 * np.cos(t * 5), .0110, (.001, .004), dict(FEA, d=(0, 1, 0)), nc, seed=1); t = t + .14; fea_ring(ch, 'chk_dn', SN, sk, t, np.full(22, 1.540), 1.497 - .030 * np.maximum(np.cos(t), 0) ** 8 - .012 * np.maximum(-np.cos(t), 0) ** 8, .0125, (.004, .004), FEA, nc, seed=2, r=.16)
    # ── 가슴의 금빛 깃 ──
    p0 = SB.front(*PX(445, 562)) + (0, 0, .012); p1 = ST.front(*PX(526, 392)) + (0, 0, .024); m = FE.feather(p0, p1, (.15, .10, 1), .0235, bend=(.135, .05), n=13, tip=.52, sharp_=1.5, root=.10, seed='brooch', notch=0, ridge=.12); add('brooch', stiff(m, sk, 16), GOLD, dens=1.6, lod=.7)
    tutu(ch, SB); wings(ch, b); head(ch, b, sk); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:18]); ch.scale(K); return ch, b, sk
TUTU = ['tutu_top', 'tutu_mid', 'tutu_low', 'tutu_pep', 'tutu_rim']
def tutu(ch, SB):
    """허리에서 넓게 퍼지는 종 모양 치마: 주름진 겉단, 속단 둘, 허리의 짧은 깃, 가장자리의 깃. 여덟 뼈가 다리에 밀려 들린다"""
    N8 = 8; bones = []; tilt = lambda r, t: -.048 * np.maximum(np.cos(t), 0) * (r / .418)
    for i in range(N8): a = i * TAU / N8; d = A((math.sin(a), 0, math.cos(a))); bones.append(ch.rig.chain('x_tutu%d' % (i + 1), 'pelvis', [d * .135 + (0, 1.075, 0), d * .41 + (0, .975, 0)], z=(0, 1, 0), stiffness=.55, damping=.35, gravity=.15, wind=.2, collide=['thigh_l', 'thigh_r'], radius=.10)[0])
    def weigh(m):
        a = np.arctan2(m.v[:, 0], m.v[:, 2]) % TAU; r = np.hypot(m.v[:, 0], m.v[:, 2]); f = a / TAU * N8; i = np.floor(f).astype(int) % N8; t = smooth(0, 1, f - np.floor(f)); k = smooth(.145, .26, r); w = {n: np.zeros(len(a)) for n in bones}; w['pelvis'] = 1 - k
        for j, n in enumerate(bones): w[n] = k * ((i == j) * (1 - t) + ((i + 1) % N8 == j) * t)
        m.w = w; return m
    nu = 100; a = np.linspace(0, TAU, nu, endpoint=False); u = np.linspace(0, 1, 7)[:, None]; r = hash01('tutu')
    for nm, rr, yy, amp, rg, col in (('tutu_top', [.128, .225, .347, .415], [1.090, 1.076, 1.030, .972], .010, .010, {}), ('tutu_mid', [.120, .22, .33, .402], [1.060, 1.042, .985, .922], .014, .018, dict(c='#1e1c2b')), ('tutu_low', [.115, .20, .31, .378], [1.035, 1.005, .940, .872], .017, .026, dict(c='#191724'))):
        q = np.interp(u, [0, .33, .72, 1], rr) + u * (rg * np.cos(a * 20 + len(nm)) * .6 + rag(a * .4, len(rg.__str__()) + len(col), rg * 1.6, .02) - rg * .8); y = np.interp(u, [0, .33, .72, 1], yy) + amp * u ** 1.2 * np.cos(a * 20 + 1.3 * np.sin(a * 3)) + .5 * amp * u * np.cos(a * 47); y = y + tilt(q, a); G = np.stack([q * np.sin(a), y, q * np.cos(a)], -1); ch.add(nm, weigh(shell_up(G, .003)), pleats(ch, nm, **col), dens=1.15 if nm == 'tutu_top' else .6, bdens=.45, cover=.45 if nm == 'tutu_top' else 0)
    prf = lambda q: np.interp(q, [.128, .225, .347, .415, .45], [1.090, 1.076, 1.030, .972, .940])
    for nm, n, r0, r1, w, lift, ph in (('tutu_pep', 30, .135, .262, .0250, .010, 0), ('tutu_rim', 40, .300, .432, .0270, -.008, .5)):
        L = []
        for i in range(n): t = TAU * (i + ph) / n; d = A((math.sin(t), 0, math.cos(t))); j = r.rand(4) - .5; e = r1 * (1 + (.16 if nm == 'tutu_pep' else .05) * j[0]); L.append(FE.feather(d * r0 + (0, prf(r0) + tilt(r0, t) + lift * .4 + .003 * (i % 2), 0), d * e + (0, prf(e) + tilt(e, t) + lift + .005 * (i % 2) + .010 * j[1], 0), d * .25 + (0, 1, 0), w * (1 + .2 * j[2]), (.07, .06 * j[3]), n=8, seed=(nm, i), tip=.60, sharp_=1.6, th=.003))
        ch.add(nm, weigh(join(L)), FE.plume(ch, '#2b2841', '#0e0c18', '#65628a', kk=K, d=(0, 0, 0)), dens=1.05, cover=.45)
def shell_up(G, th):
    """겉이 위를 보는 고리 모양 판"""
    m = shell(G, th, closed_u=True); n = m.normals(); k = m.attr['back'] < .5; return shell(G[:, ::-1], th, closed_u=True) if n[k, 1].mean() < 0 else m
def pleats(ch, nm, c='#2a2740'):
    """치마의 주름: 골은 짙고 마루는 밝으며, 붓결이 허리에서 끝단으로 흐른다"""
    def f(T):
        x, z = T.P[:, 0] / K, T.P[:, 2] / K; a, r = np.arctan2(x, z), np.hypot(x, z); w = np.cos(a * 20 + len(nm)); q = n3(np.stack([np.sin(a) * 34, np.cos(a) * 34, r * 9], 1), 1.0, 5) - .5; o = ch.plain(T, c, lo='#0d0b16', hi='#5c597c', k=.05, d=(0, 0, 0), ao=.9); u = smooth(.16, .34, r); o = mixc(o, hexc('#666389'), clamp(w * .5 + q * 1.5) * .42 * u); o = mixc(o, hexc('#0c0a14'), clamp(-w * .7 - q * 1.6) * .72 * u); return mixc(o, hexc('#07060c'), (T.bk > .5) * .45)
    return f
def staff(ch):
    """치마 끝단을 도는 금빛 오선과 음표 (그림을 옮긴 뒤에 그린다)"""
    r_ = hash01('staff'); notes = [(TAU * (i + .5 * r_.rand()) / 26, int(r_.rand() * 9)) for i in range(26)]
    for i, p in enumerate(ch.pieces):
        if p.name not in ('tutu_top', 'tutu_rim'): continue
        T = ch.texels(i); x, z = T.P[:, 0] / K, T.P[:, 2] / K; a, r = np.arctan2(x, z), np.hypot(x, z); q = r - (.342 + .0065 * np.sin(a * 10 + .8)); m = np.zeros(len(r), F4)
        for j in range(5): m = np.maximum(m, line(q - .0125 * j, .0011, .0009))
        for t, n in notes:
            d = (a - t + np.pi) % TAU - np.pi; X_ = d * r; Y_ = q - .00625 * n; m = np.maximum(m, smooth(1.15, .85, np.hypot((X_ + Y_ * .3) / .0082, Y_ / .0060))); m = np.maximum(m, line(X_ - .0068, .0010, .0008) * (Y_ < .001) * (Y_ > -.036))
        for j in range(8): d = (a - TAU * (j + .37) / 8 + np.pi) % TAU - np.pi; m = np.maximum(m, line(d * r, .0010, .0008) * (q > -.001) * (q < .051))
        c = ch.rgb[ch.at.iy[T.t], ch.at.ix[T.t]]; g = (.70 + .30 * fbm(T.P, 18, 7, 2)) * (T.bk < .5) * (T.N[:, 1] > -.2); ch.put(T, mixc(c, hexc('#c4a866') * (.75 + .35 * T.AO)[:, None], clamp(m * g * 1.05)))
def wings(ch, b):
    """어깨뼈에서 솟아 뒤로 접힌 날개. 자리는 뒷모습 그림의 화소에서 읽었다"""
    zf = lambda x, y: -.080 - 1.116 * (x - .045) + .13 * (y - 1.45)
    for sd, k in (('_l', 1), ('_r', -1)):
        m = lambda p: np.stack([A([q[0] * k for q in p]), A([q[1] for q in p]), A([zf(*q) for q in p])], 1); pt = m([(.045, 1.420), (.135, 1.535), (.228, 1.617), (.340, 1.440), (.384, 1.150)]); bn = FE.wing_bones(ch.rig, 'x_wing', sd, 'spine_03', pt, stiffness=.72, damping=.42, gravity=.25, wind=.15); nn = A((-.74 * k, .09, -.66)); N = lambda u: nn; o = dict(roll=.14 * k, n=9, th=.0035, cover=.45); pr = lambda name, *a, **q: FE.row(ch, name + sd, *a, bn, pt, 'spine_03', ch.plume, **{**o, **q})
        pr('prim', m([(.215, 1.590), (.280, 1.520), (.334, 1.395), (.362, 1.260)]), m([(.196, .985), (.232, .895), (.262, .800), (.298, .690), (.330, .790), (.364, .960)]), 9, (.040, .042, .036), N, bend=(.012, .03), um=lambda u: .52 + .42 * u)
        pr('sec', m([(.055, 1.420), (.130, 1.530), (.210, 1.600)]), m([(.052, 1.262), (.082, 1.185), (.125, 1.168), (.168, 1.120), (.200, 1.040)]), 8, (.027, .034, .038), N, bend=(.016, 0), um=lambda u: .03 + .42 * u, lift=.004)
        for f, sg in (('a', 1), ('b', -1)):      # 겉과 안 양쪽에 덮깃을 둔다
            N2 = lambda u, sg=sg: nn * sg; q = dict(roll=.14 * k * sg)
            pr('cov1' + f, m([(.050, 1.425), (.130, 1.545), (.215, 1.612), (.305, 1.530), (.360, 1.330)]), m([(.052, 1.325), (.105, 1.275), (.175, 1.240), (.250, 1.220), (.320, 1.185), (.378, 1.165)]), 11, (.026, .036, .030), N2, bend=(.05, 0), um=lambda u: .03 + .9 * u, lift=.012, **q)
            pr('cov2' + f, m([(.046, 1.425), (.130, 1.552), (.220, 1.625), (.312, 1.535), (.364, 1.380)]), m([(.052, 1.385), (.110, 1.385), (.178, 1.395), (.250, 1.380), (.322, 1.325), (.382, 1.290)]), 12, (.021, .028, .024), N2, bend=(.08, 0), um=lambda u: .03 + .9 * u, lift=.024, n=8, **q)
        q = spline(m([(.036, 1.380), (.092, 1.462), (.150, 1.552), (.196, 1.604), (.230, 1.618), (.278, 1.584), (.330, 1.476), (.360, 1.370), (.380, 1.200)]), 22); a = sweep(q, np.interp(np.linspace(0, 1, 22), [0, .3, .5, .8, 1], [.034, .032, .030, .022, .006]), np.interp(np.linspace(0, 1, 22), [0, .3, .5, .8, 1], [.030, .030, .028, .018, .005]), n=9, up=tuple(nn)); a.w = RG.along_chain(a.v, pt, bn, 'spine_03', .4); R0 = q[::2]; tp = FE.polyat(m([(.052, 1.30), (.105, 1.25), (.175, 1.20), (.255, 1.15), (.320, 1.13), (.368, 1.12)]), np.linspace(0, 1, len(R0))); wb = shell(np.stack([R0 + (tp - R0) * t for t in (0, .35, .75)]), .003); wb = orient(wb); wb.w = RG.along_chain(wb.v, pt, bn, 'spine_03', .4); ch.add('web' + sd, wb, dict(FEA, c='#1a1828', hi='#34314a'), dens=.45, lod=.8, cover=0); ch.add('arm' + sd, orient(a), FEA, dens=.95, cover=.8); L = []; r = hash01('edge', sd); C = spline(q, 60); T = norm(np.gradient(C, axis=0))
        for i in range(24):
            t = (i + .5) / 24 * .86; c, d = C[int(t * 59)], T[int(t * 59)]; out = norm(np.cross(d, nn) * k); out = out if out[1] + out[0] * k * .6 > 0 else -out; g = norm(out * .30 + nn * (.9 if i % 2 else -.9)); w = np.interp(t, [0, .5, 1], [.030, .026, .010]); L.append(FE.feather(c + g * w * .75, c + g * (w * 1.1) + d * .012 * 0 + norm(d * .5 + A((0, -.6, 0)) - out * .1) * (.052 + .016 * r.rand()), g, .0150, (.10, 0), n=6, seed=('edge', sd, i), th=.003))
        e = join(L); e.w = RG.along_chain(e.v, pt, bn, 'spine_03', .4); ch.add('edge' + sd, e, ch.plume, dens=.95, lod=.6)
def head(ch, b, sk):
    """백조 가면과 부리, 쪽 찐 머리, 일곱 잎 관"""
    add = ch.add; fc = take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > 1.50).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .115).all(1))[0]); fc = deci_w(Mesh(fc.v, fc.f), 2600, sk); S = Surface(fc); fk = clip(Mesh(fc.v, fc.f), np.maximum(np.minimum(1.742 - fc.v[:, 1], np.maximum(1.662 - fc.v[:, 1], .095 - fc.v[:, 2])), .055 - fc.v[:, 2])); dress(fk, sk); add('face', edge_dist(fk), SKIN, dens=1.3, fix=False)
    C = A((0, 1.728, .018)); HR = A((.0965, .099, .104)); hf = lambda p: smin(smin(sd_ell(p, C, HR), sd_ell(p, C + (0, -.045, -.030), (.078, .080, .075)), .03), sd_ell(p, A((0, 1.744, .046)), (.089, .081, .074)), .02) - .0016 * np.cos(np.arctan2(p[:, 0], p[:, 1] - 1.66) * 26); cap = sdf_mesh(hf, C - .16, C + .16, .0085, relax=1); line = lambda m: m.v[:, 1] - np.interp(m.v[:, 2], [-.09, -.045, -.027, -.012, .0, .03, .06, .118], [1.598, 1.598, 1.615, 1.668, 1.694, 1.702, 1.722, 1.766]); cap = clip(cap, line(cap)); cap = deci(cap, 1500); edge_dist(cap); add('hair', setw(thicken(cap, .006, .02), Head=1.0), HAIR, dens=1.1, fix=False)
    q = A((0, 1.664, -.090)); bn = sdf_mesh(lambda p: sd_ell(p, q, (.055, .055, .036)) - .0045 * np.cos(np.arctan2(p[:, 1] - q[1], p[:, 0] - q[0]) * 4 + 75 * np.hypot(p[:, 0], p[:, 1] - q[1])), q - .08, q + .08, .0075, relax=1); add('bun', setw(deci(bn, 620), Head=1.0), HAIR, dens=1.0)
    M = A((0, 1.708, .060)); MR = A((.0865, .088, .0935)); m = sdf_mesh(lambda p: smin(sd_ell(p, M, MR), sd_cap(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1), A((.012, 1.703, .147)), A((.066, 1.712, .118)), .010, .008), .02), M - .13, M + .13, .0062, relax=2); x, y, z = np.abs(m.v[:, 0]), m.v[:, 1], m.v[:, 2]; val = np.minimum((1 - np.sqrt(((z - .160) / .115) ** 2 + ((y - 1.7075) / .0765) ** 2)) * .08, .5); eye = np.hypot((x - .045) / .0230, (y - 1.687 - (x - .045) * .28 + .10 * np.maximum(x - .055, 0)) / .0098) - 1; val = np.where(z > .05, np.minimum(val, eye * .009), val); m = clip(m, val); cm = components(m); m = take(m, np.nonzero(cm[m.f[:, 0]] == np.bincount(cm).argmax())[0]); m = deci(m, 1700); edge_dist(m); add('mask', setw(thicken(m, .0035, .012), Head=1.0), IVORY, dens=1.6, fix=False)
    pl = Mesh(m.v * 0 + M + (m.v - M) * .955, m.f); g = sdf_mesh(lambda p: sd_ell(p, M, MR * .962), M - .13, M + .13, .011, relax=1); g = clip(g, np.minimum(g.v[:, 2] - .085, np.minimum(g.v[:, 1] - 1.664, 1.712 - g.v[:, 1]))); add('eyedark', setw(g, Head=1.0), dict(c='#0b0a10', lo='#050407', hi='#1b1922', k=.02), dens=.5, fix=False, cover=0)
    B = spline(A([(0, 1.682, .139), (0, 1.660, .141), (0, 1.636, .153), (0, 1.612, .178), (0, 1.591, .205)]), 12); t = np.linspace(0, 1, 12); bk = sweep(B, np.interp(t, [0, .12, .26, .45, .7, .92, 1], [.002, .022, .037, .029, .018, .0105, .002]), np.interp(t, [0, .12, .26, .45, .7, .92, 1], [.002, .012, .020, .017, .011, .006, .001]), n=14, up=(0, 0, 1)); add('beak', setw(orient(bk), Head=1.0), dict(BLACK, c='#2b2836', hi='#8d8aa0'), dens=1.8)
    # 가면 끈, 관
    a = np.radians(np.linspace(62, 180, 15)); L = []
    for s in (1, -1): q = np.stack([np.sin(a) * HR[0] * 1.012 * s, np.interp(np.degrees(a), [62, 180], [1.706, 1.712]), C[2] + np.cos(a) * HR[2] * 1.012], 1); L.append(sweep(q, .0022, n=5, up=(0, 1, 0)))
    add('strap', setw(orient(join(L)), Head=1.0), BLACK, dens=.8, lod=.3, cover=0); arc = lambda d, o=0.0: A((.099 * math.sin(d), 1.742 + .073 * math.cos(d), .006 + .096 * math.cos(d))) + norm(A((math.sin(d), .60 * math.cos(d), .60 * math.cos(d) + .01))) * o
    q = A([arc(d) for d in np.radians(np.linspace(-92, 92, 29))]); add('band', setw(orient(sweep(q, .0034, .0060, n=6, up=(0, 1, -.6))), Head=1.0), LEAF, dens=1.2, lod=.5); L, Bd = [], []
    for d, l, w, zt in ((0, .092, .0165, -.022), (24, .072, .0130, -.022), (-24, .072, .0130, -.022), (43, .060, .0115, -.020), (-43, .060, .0115, -.020), (61, .046, .0100, -.014), (-61, .046, .0100, -.014)): d_ = math.radians(d); c = arc(d_, .001); L.append(FE.feather(c, c + norm(A((.30 * math.sin(d_), 1.0, 0))) * l + A((0, 0, zt)), (.25 * math.sin(d_), .15, 1), w, (.04, 0), n=9, tip=.40, sharp_=1.25, root=.18, seed=('crown', d), ridge=.14, th=.003))
    for d in (12.5, -12.5, 35, -35, 54, -54): c = arc(math.radians(d), .005); q = lathe([(math.sin(t_) * .0085, -math.cos(t_) * .0085) for t_ in np.linspace(0.001, math.pi - .001, 7)], 9); q.v = q.v + c; Bd.append(q)
    add('crown', setw(join(L), Head=1.0), LEAF, dens=1.7); add('bead', setw(orient(join(Bd)), Head=1.0), BLACK, dens=1.0, lod=.3, cover=0)
def ban(n, c, bk):
    """짙은 조각에 묻은 바탕색을 걷어낸다"""
    if n.startswith(('mask', 'crown', 'face', 'hand', 'brooch', 'band')): return 1.0
    L = c.mean(-1); hi = .52 if n.startswith('sheer') else .24 if n.startswith(('hair', 'bun')) else .40; r = 1 - smooth(hi, hi + .08, L); return r * (1 - smooth(.015, .05, c[:, 0] - c[:, 2])) if n.startswith(('tutu', 'cov', 'prim', 'sec', 'arm', 'edge', 'hair', 'bun', 'bodice', 'bust', 'chk')) else r
POSE = RG.stand(60, clav=3, fore=-8, leg=-3.0, curl=(8, 14, 10), toe=36, thumb=8)
U = U0 / K; FIT = [dict(name=n, yaw=y, cx=x, k=k) for n, y, x, k in (('front', 0, CF, 1.0), ('left', 90, CS, .5), ('back', 180, CB, 1.0))]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['shape'])[0]; reset(); ch, b, sk = build()
    if mode == 'shape':
        for p in ch.pieces: to_obj(p.name, p.mesh, p.mat['c'] if isinstance(p.mat, dict) else '#3d3659')
        shot(WORK + 'shots/odile_s1.png', [0, 40, 90, 180, 220], at=(0, 1.22, 0), size=2.65, w=420, h=600); shot(WORK + 'shots/odile_s2.png', [0, 45, 90, 180], at=(0, 2.05, 0), size=.95, w=525, h=520)
    else:
        ch.lifted = ('prim', 'sec', 'cov', 'arm_', 'edge', 'web'); ch.cull(keep=[p.name for p in ch.pieces if p.name.startswith(ch.lifted)]); ch.atlas(ao=mode in ('paint', 'export')); ch.base()   # 날개는 펼 때 드러나므로 가려진 면도 남긴다
        if mode == 'fit': ch.place('boss_odile_turn', FIT, POSE, name='odile_fit', fixu=U)
        else:
            p, W, cx = flip_view('boss_odile_turn', 1040, 1770, 'odile_wide'); mr = lambda q: [(W - (x - 1040), y) for x, y in q]; arm = [(1340, 372), (1385, 368), (1406, 400), (1414, 600), (1402, 700), (1372, 790), (1368, 935), (1285, 925), (1284, 800), (1316, 700), (1324, 560), (1316, 440)]; TH = math.radians(20); by = 736 + math.cos(TH) * U0; tv = [dict(name=n, yaw=y, pitch=20, cx=c, by=by, u=U, k=k) for n, y, c, k in (('tf', 0, CF, 1.0), ('tl', 90, CS, .8), ('tb', 180, CB, 1.0), ('tr', -90, cx(CS), .8))]
            V = FIT + [dict(name='right', yaw=-90, cx=cx(CS), k=.5)]; AR = ('sheer', 'hand'); br = [(1220, 380), (1330, 380), (1330, 430), (1260, 560), (1220, 560)]; ch.sheet(p, V, POSE, W=W, fixu=U, name='odile', skip=TUTU, side=(.85, .55), maxd=18, still=('beak', 'mask', 'band', 'crown', 'prim', 'sec', 'cov', 'arm', 'edge'), ban=ban, own=[(arm, AR), (mr(arm), AR), (mr(br), ('sheer',))]); ch.sheet(p, tv, POSE, W=W, fit=False, pre=0, only=TUTU, name='odile_t', side=None, maxd=22, ban=ban, own=[(arm, ('-',)), (mr(arm), ('-',))]); ch.finish(tidy=staff)
            if mode == 'export': ch.export(tris=58500, lod=.25, height=2.3, note='검은 백조 오딜', quality=84)
            ch.look('odile_l1', (0, 40, 90, 180, 220), at=(0, 1.22, 0), size=2.65, pose=POSE, w=460, h=620, ss=1); ch.look('odile_l2', (0, 45, 90, 180), at=(0, 1.98, 0), size=1.05, w=575, h=600, pose=POSE, ss=1)
