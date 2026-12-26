"""마을 남자 — 깃털 꽂은 펠트 모자, 단추 조끼, 가죽 반바지의 산골 사람. 조끼는 tint_a, 바지는 tint_b"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char as CH
from folkwear import *
CH.MASK.update(hole=2.5e5)
U, BY, CF, CS, CB = 746.0, 1459.0, 422.5, 1375, 2299; X = lambda m: np.abs(m.v[:, 0]); I = np.interp
SKIN = dict(c='#cf9672', lo='#8d5640', hi='#eebf9a', k=.04); WHITE = dict(c='#ddd3bf', lo='#968a76', hi='#f3ecdc', k=.07, inner='#a69a85'); BLUE = dict(c='#545c63', lo='#2a3037', hi='#7f8a93', k=.09, inner='#3e3a36', seam=.006); HIDE = dict(c='#74644c', lo='#392f22', hi='#a08e70', k=.10, inner='#4a3f30'); LEATHER = dict(c='#5e4836', lo='#2c1f17', hi='#93775c', k=.10); STRAP = dict(c='#775c41', lo='#3b2a1c', hi='#a88762', k=.08); KNIT = dict(c='#bdac8d', lo='#7c6c53', hi='#dccfb2', k=.06); FELT = dict(c='#403a2c', lo='#1c1914', hi='#6a6350', k=.09); CORD = dict(c='#83694a', lo='#40301f', hi='#b79a6e', k=.12)
OY, OX = [.97, 1.031, 1.151, 1.312, 1.39, 1.44, 1.50, 1.54], [.128, .104, .086, .064, .054, .050, .058, .072]   # 조끼 앞섶의 높이와 반너비
HAIR = ('#4d3826', '#251911', '#7a5c3e')

def build():
    b = human('npc_folk_b'); sk = skin(b); P = b.P; ch = Char('npc_folk_b', Rig(b), tex=1024); add = ch.add; xH, xE, xS, yA = P['hand_l'][0], P['lowerarm_l'][0], P['upperarm_l'][0], P['upperarm_l'][1]; ch.log('치수', b.marks(), {k: np.round(P[k], 3).tolist() for k in ('Head', 'neck_01', 'upperarm_l', 'lowerarm_l', 'hand_l', 'pelvis', 'thigh_l', 'calf_l')}); xL = P['calf_l'][0]
    # ── 양말과 신발 ──
    for s, sd in ((1, '_l'), (-1, '_r')):
        side = lambda m: np.where(m.v[:, 0] * s > 0, 1.0, -1.0)
        st = wear(sk, lambda m: np.minimum(side(m), np.minimum(m.v[:, 1] - .085, .47 - m.v[:, 1])), off=.005, it=8); add('stock' + sd, thin(st, 360, sk), KNIT, dens=.95, fix=False)
        an = P['foot' + sd]; bl = P['ball' + sd]; sh = shoe(sk, sd, top=.165, off=.0115, tris_=560, h=.005, blur=.008); sh = clip(sh, .114 + .044 * smooth(.004, .040, sh.v[:, 2] - an[2]) - sh.v[:, 1]); edge_dist(sh); dress(sh, sk, 6); add('shoe' + sd, sh, LEATHER, dens=1.0, fix=False); add('sole' + sd, sole(sh, sk, sd, th=.032, y0=-.001, grow=.001, n=22), dict(c='#4a3829', lo='#231913', hi='#745a42', k=.08), dens=.7)
        S = Surface(sh); o = A((lerp(an[0], bl[0], .30), .32, an[2] + .052)); c = S.cast(o, (0, -1.0, 0), .4); add('lace' + sd, bind(bow(c + (0, .003, .002), (0, .75, .66), (0, -.66, .75), r=.026, tail=.036), **{'foot' + sd: 1.0}), CORD, dens=1.0, lod=0)
    # ── 가죽 반바지: 무릎 위까지 넉넉하고, 무릎띠로 묶는다 ──
    legs = lambda m: smooth_leg(m, P)
    def br_off(m): return I(m.v[:, 1], [.45, .47, .50, .58, .70, .84, .95, 1.02, 1.05], [.010, .016, .025, .024, .024, .026, .026, .018, .012]) + I(m.v[:, 1], [.48, .56, .66, .80, .95, 1.03], [0, .026, .034, .044, .040, .012]) * smooth(-.005, -.07, m.v[:, 2]) + I(m.v[:, 1], [.46, .52, .62, .74], [0, .020, .018, .006]) * smooth(-.01, .05, m.v[:, 2]) + .016 * smooth(.12, .17, X(m)) * smooth(.46, .60, m.v[:, 1])
    br = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - .450, 1.060 - m.v[:, 1]), .30 - X(m)), off=br_off, it=26); s_ = np.sign(br.v[:, 0]); lg = br.v[:, 1] < P['thigh_l'][1] - .20; ax = X(br); y_ = br.v[:, 1]; ax = np.where(ax < .17, ax - I(y_, [.46, .52, .62, .76, .82], [0, .014, .024, .030, 0]) * (1 - ax / .17), ax); br.v[:, 1] = y_ - .050 * smooth(.06, .0, ax) * smooth(.93, .82, y_) * smooth(.60, .76, y_); br.v[:, 0] = np.where(lg, s_ * np.maximum(ax, .006), s_ * np.maximum(ax, 0)); br.n = None; br = thicken(thin(br, 1250, sk), .005, .012); add('breech', br, HIDE, dens=.95, fix=False, glb='tint_b'); SB = Surface(br)
    for s, sd in ((1, '_l'), (-1, '_r')):
        c = P['calf' + sd]; q = [(c[0], y, c[2] - .018) for y in (.472, .454, .432, .409)]; kb = tube(Surface(join([Mesh(sk.v, sk.f), Mesh(br.v, br.f)])), q, [.0045, .0055, .0175, .0145], n=16, up=(0, 0, 1), r=.125, th=.005); add('knee' + sd, dress(orient(kb), sk), HIDE, dens=1.05)
        p_ = Surface(kb).cast((c[0] + s * .125, .438, c[2] - .024), (-s, 0, 0), .125); add('tie' + sd, bind(bow(p_ + (s * .003, 0, 0), (s, .12, 0), r=.030, tail=.058, w=.0052), **{'calf' + sd: 1.0}), HIDE, dens=1.0, lod=0)
    # ── 셔츠 ──
    sh_off = lambda m: .006 + .018 * smooth(1.20, 1.07, m.v[:, 1]) * smooth(.02, .08, m.v[:, 2]) * smooth(1.030, 1.075, m.v[:, 1])
    sf = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.020, 1.500 - m.v[:, 1]), np.minimum(I(m.v[:, 1], OY, OX) + .026 - X(m), m.v[:, 2] - .0)), off=sh_off, it=20, dmin=.004); vy = lambda x: 1.430 + 1.15 * np.maximum(x - .004, 0) ** .92; sf = clip(sf, vy(X(sf)) - sf.v[:, 1]); add('shirt', thicken(thin(sf, 330, sk), .003, .010), WHITE, fix=False, dens=.95)
    x1 = xH - .030
    for s, sd in ((1, '_l'), (-1, '_r')):
        sl = wear(sk, lambda m: np.minimum(m.v[:, 0] * s - I(m.v[:, 1], [1.24, 1.30, 1.36, 1.42, 1.48], [.150, .125, .110, .110, .118]), np.minimum(x1 - m.v[:, 0] * s, m.v[:, 1] - 1.21)), off=lambda m: I(m.v[:, 0] * s, [.12, .16, .20, .26, xE - .04, xE + .03, x1 - .075, x1 - .030, x1], [.003, .004, .010, .017, .020, .028, .033, .024, .006]) , it=12); add('sleeve' + sd, thin(sl, 640, sk), WHITE, fix=False, dens=.85)
        S1 = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 0] * s > x1 - .10).all(1) & (sk.v[sk.f][:, :, 0] * s < xH + .06).all(1))[0])); add('cuff' + sd, dress(orient(tube(S1, [(s * x, yA, P['hand' + sd][2]) for x in (xH + .010, xH - .015, x1 - .006)], [.0095, .0115, .0100], n=16, r=.10, th=.003)), sk), WHITE, dens=.95)
    hands(ch, sk, b, SKIN, n=760, x0=-.004, dens=1.05)
    # ── 가슴의 가죽 띠와 바지 앞판 ──
    S0 = Surface(join([Mesh(q.v, q.f) for q in (sf, sk)])); x = np.linspace(-.082, .082, 9); y = A([1.254, 1.290, 1.324]); G = S0.front(np.broadcast_to(x, (3, 9)), y[:, None] + A([-.006, 0, .010])[:, None] * np.cos(x / .082 * 1.5)[None]); G[..., 2] = ndi.gaussian_filter(G[..., 2], (0, 1.0), mode='nearest').max(0)[None] + A([.006, .0075, .006])[:, None]; add('strap', dress(orient(shell(G, .005)), sk), STRAP, dens=1.0)
    x = np.linspace(-.090, .090, 9); y = np.linspace(.968, 1.044, 4); G = SB.front(np.broadcast_to(x, (4, 9)), np.broadcast_to(y[:, None], (4, 9))); G[..., 2] = ndi.gaussian_filter(G[..., 2], 1.0, mode='nearest') + .0065; L = [orient(shell(G, .005))]
    for s in (1, -1): u = np.linspace(0, 1, 5)[:, None]; w = A([-.022, 0, .022])[None]; yy = .975 - .150 * u - .014 * (1 - np.abs(w) / .022) * smooth(.75, 1.0, u); xx = s * (.070 + .006 * u + w * s); G = SB.front(np.broadcast_to(xx, yy.shape), yy); G[..., 2] = ndi.gaussian_filter(G[..., 2], .8, mode='nearest') + .0055; L.append(orient(shell(G[::-1], .004)))
    add('flap', dress(join(L), sk), HIDE, dens=1.0, glb='tint_b')
    # ── 조끼 ──
    def vest(m):
        x, y, z = X(m), m.v[:, 1], m.v[:, 2]; f = smooth(-.05, .03, z); hem = lerp(I(x, [0, .02, .06, .16, .21], [1.052, 1.030, 1.022, 1.006, 1.000]), I(x, [.09, .104, .139, .204], [1.055, 1.031, .972, 1.022]), f); op = np.where(z > .02, x - I(y, OY, OX), 1.0); arm = I(y, [1.24, 1.285, 1.33, 1.40, 1.46, 1.52], [.32, .208, .176, .163, .153, .150]) - x; nk = np.where(y > 1.44, np.hypot(x, (z - P['neck_01'][2] + .004) * .95) - lerp(.056, .072, smooth(-.05, .03, z)), 1.0); return np.minimum(np.minimum(y - hem, op), np.minimum(np.minimum(arm, nk), 1.545 - y))
    vs = wear(sk, vest, off=lambda m: I(m.v[:, 1], [.97, 1.05, 1.15, 1.25, 1.35, 1.45, 1.53], [.044, .040, .032, .022, .016, .011, .008]) + I(m.v[:, 1], [1.0, 1.10, 1.25, 1.38, 1.47, 1.52], [.046, .060, .060, .048, .020, 0]) * smooth(-.005, -.07, m.v[:, 2]) * (1 - .75 * smooth(.085, .150, X(m)) * smooth(1.20, 1.28, m.v[:, 1])) - .004 * smooth(.105, .145, X(m)) * smooth(1.40, 1.45, m.v[:, 1]) + .030 * smooth(1.26, 1.12, m.v[:, 1]) * smooth(.08, .15, X(m)), it=45); vs = thicken(thin(vs, 760, sk), .005, .018); add('vest', vs, BLUE, fix=False, dens=1.0, glb='tint_a'); SV = Surface(vs)
    zc = P['neck_01'][2] - .004; dn = lambda *k: (lambda q: I(q, [0, .04, .15, .5, .8, 1.0], k))
    add('collar_in', fold_collar(sk, [(dn(1.432, 1.436, 1.462, 1.505, 1.528, 1.534), .009), (dn(1.462, 1.470, 1.500, 1.548, 1.568, 1.573), .0125)], c=(0, zc), a0=9, n=22, th=.003), WHITE, dens=.95)
    add('collar', fold_collar(sk, [(dn(1.400, 1.412, 1.448, 1.496, 1.516, 1.522), .0145), (dn(1.41, 1.430, 1.482, 1.530, 1.549, 1.553), .021)], c=(0, zc), a0=25, n=20, th=.005), BLUE, dens=1.0, glb='tint_a')
    L = []
    for y in ((1459 - q) / U for q in (408, 450, 495, 541, 588, 633, 680)): xx = -(I(y, OY, OX) + .017); p_ = SV.front(xx, y); g = ball((0, 0, 0), (.0072, .0072, .0042), 6, 5); g.v = g.v + p_ + (0, 0, .001); L.append(g)
    add('button', stiff(dress(join(L), sk), sk), dict(c='#a5a29b', lo='#4c4a48', hi='#ecebe6', k=.04), dens=1.1, lod=0)
    a = np.linspace(-.105, .105, 9); G = SV.back(np.broadcast_to(a, (3, 9)), A([1.100, 1.118, 1.136])[:, None] + 0 * a[None]); G[..., 2] = ndi.gaussian_filter1d(G[..., 2], 1.2, axis=1, mode='nearest').min(0)[None] - .004; add('martin', dress(orient(shell(G[:, ::-1], .004)), sk), BLUE, dens=1.0, glb='tint_a'); add('martin_b', stiff(dress(ball(SV.back(-.002, 1.118) - (0, 0, .009), (.009, .009, .005), 7, 5), sk), sk), dict(c='#a5a29b', lo='#4c4a48', hi='#ecebe6', k=.04), dens=1.1, lod=0)
    head(ch, b, sk); grips(ch, b); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:48]); return ch, b, sk
def smooth_leg(m, P): return m

def head(ch, b, sk):
    """얼굴과 짧은 수염, 귀밑머리와 뒷머리, 펠트 모자"""
    H = dict(Head=1.0); C = A((0, 1.655, b.P['Head'][2] - .010)); LN = ([0, 46, 53, 62, 74, 84, 94, 104, 110, 118, 135, 180], [1.76, 1.75, 1.712, 1.690, 1.662, 1.668, 1.692, 1.685, 1.645, 1.606, 1.596, 1.586]); line_ = lambda m: I(face_deg(m, C), *LN); ez = eye_y(b)[1]
    def plane(v, h): return HY + (h + math.sin(math.radians(TI)) * (v[:, 2] - HZ(ez))) / math.cos(math.radians(TI))   # 챙의 면에서 h만큼 위의 높이
    def bmask(v):
        x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2] - ez; up = I(z, [-.14, -.115, -.090, -.060, -.030, .0, .02], [1.70, 1.672, 1.640, 1.618, 1.606, 1.612, 1.616]); dn = I(z, [-.14, -.10, -.06, -.02, .01], [1.60, 1.575, 1.553, 1.540, 1.530]); k = smooth(up + .004, up - .010, y) * smooth(dn - .012, dn + .004, y) * smooth(-.114, -.100, z) * (1 - smooth(.076, .080, x) * smooth(1.595, 1.605, y)); lip = np.hypot(x / .030, (y - 1.6005) / .0110); return k * smooth(.9, 1.25, lip) * smooth(.0, .006, np.hypot(x / 1.5, y - 1.620) - .006)
    def shape(m):
        q = m.normals()
        for _ in range(4): q = norm(blur_v(m, q))
        v = m.v; k = bmask(v); z = v[:, 2] - ez; th = I(v[:, 1], [1.53, 1.55, 1.575, 1.60, 1.62, 1.66], [.017, .017, .015, .011, .008, .005]); return q * (k * th)[:, None] + A((0, -.006, .002)) * (k * smooth(1.565, 1.54, v[:, 1]))[:, None]
    def fn(T, r):
        k = bmask(T.P); g = n2(T.P[:, 0] * 260, T.P[:, 1] * 60, 3); h = mixc(np.broadcast_to(hexc('#7b5b3d'), r.shape), hexc('#463222'), smooth(.55, .25, g)); return mixc(r, h, smooth(.25, .7, k))
    face(ch, b, sk, c=SKIN['c'], lo=SKIN['lo'], hi=SKIN['hi'], y0=1.418, xw=.118, eyes=('#564f3b', '#80775a', '#221d17'), dens=2.0, top=lambda m: plane(m.v, .012), shape=shape, fn=fn)
    hc = cap(sk, lambda m: np.where(plane(m.v, .040) > m.v[:, 1], line_(m), 9.0), lambda m: .006 + .008 * smooth(.0, .02, m.v[:, 1] - line_(m)), xw=.125, it=5, n=560); edge_dist(hc); ch.add('haircap', hc, comb(*HAIR, lambda P: np.concatenate([0 * P[:, :1], -1 + 0 * P[:, :1], -.25 + 0 * P[:, :1]], 1)), dens=1.1, fix=False); SH = Surface(hc); L = []
    for i, x in enumerate(np.linspace(-.052, .052, 9)): p_ = SH.back(x, 1.622) + (0, 0, .002); q = SH.back(x * 1.02, 1.600); L.append(lock([p_, q + (0, 0, -.004), q + (.004 * (-1) ** i, -.026 - .006 * (i % 3), -.001)], .0085, .0035, C, n=4, m=4, root=.9, peak=.3, cone=1.3))
    for s in (1, -1):
        for dz, y, l in ((-.066, 1.716, .026), (-.078, 1.709, .034), (-.090, 1.703, .036), (-.103, 1.700, .026)): p_ = SH.cast((s * .15, y, ez + dz), (-s, 0, 0), .15); L.append(lock([p_ + (s * .002, .014, .004), p_ + (s * .005, -l * .3, -.002), p_ + (s * .003, -l, -.012)], .0088, .0034, C, n=4, m=4, root=.9, peak=.35, cone=1.4))
    ch.add('strands', setw(join(L), **H), hair_paint(*HAIR, seed=5), dens=1.0, lod=0)
    # ── 모자 ──
    def dent(i, a):
        s, c = np.sin(a), np.cos(a)
        if i in (2, 3, 4): return .006 * s ** 2 * (1 if i < 4 else .5)
        if i in (8, 9): return -.010 * np.abs(c) ** 3 * (c > 0) + .003 * np.abs(s)
        return 0 * a
    ROWS = [(.083, .106, .026, -.004), (.120, .138, .012, -.002), (.152, .164, -.005, 0), (.153, .165, .001, 0), (.120, .138, .019, -.002), (.0895, .112, .034, -.004), (.0875, .110, .056, -.005), (.083, .103, .086, -.008), (.076, .091, .116, -.011), (.060, .070, .134, -.010), (.034, .046, .128, -.006), (.004, .006, .121, -.003)]
    ht, at0 = hat(ROWS, n=26, dent=dent, tilt=TI, c=(0, HY, HZ(ez))); ch.add('hat', setw(ht, **H), FELT, dens=1.0)
    a = np.linspace(0, TAU, 26, endpoint=False); L = [orient(sweep(at0(np.stack([(.0915 - .001 * k) * np.sin(a), .0410 + .0098 * k + 0 * a, -.004 + (.1135 - .001 * k) * np.cos(a)], 1)), .0052, .0052, n=4, closed=True)) for k in (0, 1)]; kn = at0([(.0925, .046, -.012)])[0]; L += [ball(kn, (.009, .011, .013), 6, 5), lock([kn, kn + (.012, -.010, -.010), kn + (.016, -.022, -.024)], .005, .005, C, n=4, m=4, root=.8, peak=.6)]; ch.add('cord', setw(join(L), **H), CORD, dens=1.0, lod=.3)
    d = A((.121 - .087, 1.822 - 1.735, -.128)); f0 = kn + (.002, .002, .002); ch.add('feather', setw(plume([f0, f0 + d * .5 + (.006, .012, 0), f0 + d], .017, (1, .1, .2), n=9, seed=3), **H), lambda T: mixc(mixc(np.broadcast_to(hexc('#d9cfbd'), (len(T), 3)), hexc('#5b4433'), smooth(.25, .62, T.a('hv')) * (.75 + .25 * smooth(.3, .6, n2(T.a('hu') * 3, T.a('hv') * 30, 4)))), hexc('#efe6d2'), smooth(.10, .04, np.abs(T.a('hu')))), dens=1.1)
HY, TI = 1.694, 13
def HZ(ez): return ez - .098   # 챙 가운데의 앞뒤 자리 (눈에서 뒤로)

def ban(n, c, bk):
    """조각마다 받아들일 색"""
    r, g, b = c[:, 0], c[:, 1], c[:, 2]; L = c.mean(1); q = np.maximum(r, .02); sat = (r - b) / q; gr = g / q
    if n in ('vest', 'collar', 'martin'): return np.maximum(smooth(.20, .08, sat) * smooth(.62, .54, L), .5 * smooth(.20, .12, L))
    if n in ('shirt', 'collar_in') or n.startswith(('sleeve', 'cuff')): return smooth(.30, .22, sat) * smooth(.03, .09, sat) * smooth(.40, .52, L)
    if n in ('breech', 'flap') or n.startswith('knee'): return smooth(.12, .20, sat) * smooth(.56, .48, L)
    if n == 'strap': return smooth(.24, .32, sat)
    if n.startswith('hand'): return smooth(.22, .30, sat)
    if n in ('haircap', 'strands'): return smooth(.40, .30, L) * smooth(.24, .34, sat)
    if n == 'hat': return smooth(.42, .34, L) * (1 - smooth(.40, .50, sat) * smooth(.15, .21, L))
    if n == 'cord': return smooth(.20, .28, sat) * smooth(.12, .2, L)
    if n.startswith('stock'): return smooth(.14, .20, sat) * smooth(.30, .38, L)
    return np.ones(len(c))
POSE = RG.stand(75.5, clav=5, fore=-3, leg=.6, curl=(18, 28, 20), toe=25, thumb=8)
for sd, k in (('_l', 1), ('_r', -1)): POSE['lowerarm' + sd] = rot('y', math.radians(-17 * k)) @ POSE['lowerarm' + sd]; POSE['upperarm' + sd] = rot('y', math.radians(2 * k)) @ POSE['upperarm' + sd]
FIT = [dict(name='front', yaw=0, cx=CF, by=BY), dict(name='side', yaw=90, cx=CS, by=BY, k=.5), dict(name='back', yaw=180, cx=CB, by=BY)]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['shape'])[0]; reset(); ch, b, sk = build(); at = dict(at=(0, .92, 0), size=2.02, pose=POSE, w=460, h=760, ss=1)
    ch.cull(); ch.atlas(ao_size=512 if mode in ('shape', 'fit') else 1024); ch.base()
    if mode in ('shape', 'fit'):
        if mode == 'shape': ch.look('fb_s1', (0, 40, 90, 180, 220), **at); ch.look('fb_s2', (0, 45, 90, 180), at=(0, 1.62, 0), size=.60, w=575, h=640, pose=POSE, ss=1)
        ch.place('npc_folk_b_turn', FIT, POSE, name='fb_fit', fixu=U)
    else:
        X0, X1 = 1140, 1610; p, W, cx = flip_view('npc_folk_b_turn', X0, X1, 'fb_wide'); mr = lambda q: [(W - (x - X0), y) for x, y in q]; AR = ('sleeve', 'cuff', 'hand'); V = FIT + [dict(name='right', yaw=-90, cx=cx(CS), k=.5)]
        arm = [(1354, 420), (1368, 382), (1400, 358), (1432, 368), (1466, 410), (1480, 470), (1474, 520), (1470, 560), (1462, 640), (1442, 700), (1398, 770), (1388, 845), (1370, 905), (1322, 905), (1304, 868), (1330, 780), (1342, 720), (1366, 620), (1368, 540), (1356, 480)]
        FQ = [(1250, 165), (1330, 165), (1334, 240), (1330, 292), (1250, 330)]; FE = [(1366, 196), (1370, 150), (1420, 110), (1455, 97), (1480, 100), (1472, 126), (1444, 152), (1412, 180), (1392, 196)]; ch.sides['head'] = (.62, .36)
        ch.sheet(p, V, POSE, W=W, fixu=U, name='fb', guard=('hand', 'sleeve', 'cuff', 'hat', 'feather'), side=(.80, .5), maxd=20, ban=ban, own=[(arm, AR), (mr(arm), AR), (FE, ('feather',)), (mr(FE), ('feather',))], soft=[(FQ, 5, ('head',)), (mr(FQ), 5, ('head',))], still=('hat', 'cord', 'feather', 'breech', 'flap', 'knee', 'tie', 'stock', 'shoe', 'sole', 'lace', 'vest', 'collar', 'martin', 'button', 'shirt', 'sleeve', 'cuff', 'strap', 'haircap', 'strands')); ch.finish()
        ch.look('fb_l1', (0, 40, 90, 180, 220), **at); ch.look('fb_l2', (0, 45, 90, 180), at=(0, 1.62, 0), size=.56, w=575, h=640, pose=POSE, ss=1)
        if mode == 'export': ch.nape = dict(z1=.012, top=(.004, .030)); ch.tint('tint_a', 'tint_b'); ch.look('fb_f', (0, 30, 90), at=(0, 1.62, .03), size=.30, w=760, h=760, pose=POSE, ss=1); ch.export(tris=13780, lod=.25, height=1.78, note='마을 남자. 조끼 tint_a, 바지 tint_b. 모자 끝까지 1.84', quality=88, info=dict(face=.47))
