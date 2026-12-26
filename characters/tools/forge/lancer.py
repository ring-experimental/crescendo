"""소리굽쇠 창병 — f구멍이 뚫린 얼굴 가리개와 깃펜 장식의 갑옷. 설정화의 화소 640이 1인 단위로 짓고 마지막에 2.1m로 키운다"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from char import flip_view
from garment import *
from wardrobe import *
from armor import *
from rig import Rig, setw, by_length, mixw

K = 640 / 624
STEEL = dict(c='#4a4964', lo='#1b1a2a', hi='#a3a2bd', k=.12, top=.22)
DARK = dict(c='#25232f', lo='#100f17', hi='#474456', k=.10)
LEATH = dict(c='#4a362e', lo='#1e1518', hi='#87685a', k=.14)
CLOTH = dict(c='#3f3b5c', lo='#1b1930', hi='#6f6b92', inner='#26232f', k=.14)
PLUME = dict(c='#4c4a6b', lo='#211f36', hi='#8583a6', k=.20)
X = lambda m: np.abs(m.v[:, 0])

def body():
    h = BD.Human(gender=1, age=.5, muscle=.55, weight=.32, height=.5, proportions=.9, race='caucasian', targets={'neck/neck-scale-horiz-decr': .4})
    return h.pose(height=2.005, sole=.022, scale={'Head': (.86, .84), 'neck_01': (.9, .9, .9), 'pelvis': (1.0, .96, .82), 'spine_01': (1.0, .92, .80), 'spine_02': (1.0, .90, .80), 'spine_03': (.98, .92, .84), 'clavicle': (.80, .95), 'upperarm': (.96, .82), 'lowerarm': (1.06, .82), 'hand': (.90, 1.0), 'thigh': (.965, .80), 'calf': (1.03, .76), 'foot': (1.0, 1.0)}, shift={'thigh': (.012, 0, .0), 'upperarm': (0, 0, -.045)})

POSE = RG.stand(70, clav=5, fore=4, leg=1.7, curl=(20, 30, 22), toe=26)
for q in ('_l', '_r'): POSE['upperarm' + q] = rot('x', math.radians(7)) @ POSE['upperarm' + q]; POSE['lowerarm' + q] = rot('y', math.radians(-30 if q == '_l' else 30)) @ POSE['lowerarm' + q]

def helmet(ch):
    z0 = 0.0
    # 투구 몸통
    rows = [(2.031, .006, -.010, -.022), (2.0275, .026, .016, -.046), (2.014, .049, .040, -.069), (1.992, .0665, .058, -.086), (1.962, .080, .071, -.0955), (1.930, .0865, .078, -.098), (1.900, .0875, .080, -.0965), (1.870, .0855, .080, -.092), (1.846, .083, .078, -.0885), (1.834, .0845, .077, -.092), (1.815, .096, .074, -.111)]
    L = Loft([(y, w, zf, zb, 2.1) for y, w, zf, zb in rows], zc=None); nu = 32; a = np.linspace(0, TAU, nu, endpoint=False); G = np.stack([L(a, np.full(nu, y)) for y in np.r_[2.030, 2.024, 2.010, 1.990, 1.964, 1.934, 1.902, 1.872, 1.848, 1.835, 1.8155]])
    m = grid(G, closed_u=True); m = m.flip() if ((m.v - G.mean((0, 1))) * m.normals()).sum() < 0 else m; m = weld(join([m, cap_to(G[0], (0, 2.0318, -.016), (0, 1, 0))]), 1e-6); m.uv = None; m = orient(m); inn = shell_inside(G[-3:], .006); ch.add('skull', setw(m, Head=1.0), dict(STEEL), fix=False, dens=1.15); ch.add('skullin', setw(inn, Head=1.0), dict(DARK), fix=False, dens=.4, cover=0, lod=.5)
    # 정수리의 볏과 깃 꽂이
    p = [(0, 1.992, .062), (0, 2.024, .034), (0, 2.043, .004), (0, 2.044, -.026), (0, 2.024, -.062), (0, 1.985, -.090), (0, 1.930, -.100), (0, 1.865, -.095)]; q = spline(p, 14); ch.add('comb', setw(orient(sweep(q, np.interp(np.linspace(0, 1, 14), [0, .2, .5, 1], [.004, .008, .010, .005]), np.interp(np.linspace(0, 1, 14), [0, .3, 1], [.008, .012, .007]), n=6, up=(1, 0, 0))), Head=1.0), dict(STEEL), lod=.7)
    ch.add('socket', setw(orient(sweep(A([(0, 2.030, -.018), (0, 2.052, -.022), (0, 2.074, -.028)]), [.017, .011, .013], n=8)), Head=1.0), dict(STEEL), lod=.6)
    # 얼굴 가리개
    nu, nv = 21, 13; s = np.linspace(-1, 1, nu); t = np.linspace(0, 1, nv); ab = np.abs(s); yt = np.interp(ab, [0, .30, .62, 1], [2.004, 1.985, 1.966, 1.958]); yb = np.interp(ab, [0, .25, .5, .75, 1], [1.750, 1.770, 1.792, 1.822, 1.872]); Y = yt + (yb - yt) * t[:, None]
    zf = curve1([(1.74, .104), (1.80, .1285), (1.87, .1385), (1.94, .1300), (2.006, .1027)], Y); w = curve1([(1.74, .066), (1.80, .083), (1.86, .0915), (1.93, .0950), (2.006, .087)], Y); zs = curve1([(1.74, .055), (1.80, .038), (1.86, .012), (1.93, -.012), (2.006, -.016)], Y)
    f = (np.cos(ab * math.pi / 2) * .66 + (1 - ab) * .34)[None]; G = np.stack([np.sign(s) * np.sin(ab * math.pi / 2) ** .92 * w, Y, zs + (zf - zs) * f], -1); ch.add('visor', setw(shell_out(G, .007, c=(0, 1.88, 0), lip=.03), Head=1.0), dict(STEEL), fix=False, dens=1.5)
    for k in (1, -1): ch.add('pivot%+d' % k, setw(button((k * .0925, 1.935, -.004), (k, 0, .15), r=.015, h=.014, n=10, rim=False), Head=1.0), dict(STEEL), lod=.3)

def plume(ch):
    """머리 뒤로 휘어 떨어지는 커다란 깃펜"""
    path = A([(0, 2.056, -.028), (.010, 2.096, -.058), (.034, 2.128, -.118), (.076, 2.124, -.196), (.124, 2.070, -.274), (.168, 1.984, -.322), (.206, 1.884, -.336), (.246, 1.782, -.330), (.296, 1.686, -.338), (.352, 1.606, -.372)]); n = 30; P = spline(path, n); T = norm(np.gradient(P, axis=0)); pl = norm(A((-.80, .10, -.42))); W = norm(np.cross(T, np.broadcast_to(pl, P.shape))); N = np.cross(W, T); t = np.linspace(0, 1, n); w = np.interp(t, [0, .06, .16, .32, .55, .75, .90, 1.0], [.018, .056, .086, .092, .080, .056, .026, .002])
    up = (N * pl).sum(1).mean(); N = N * (1 if up > 0 else -1); L = []
    # 깃판: 가장자리가 잔잔히 물결치는 두 자락 (안쪽·바깥쪽)
    for sd in (1, -1):
        nu = 4; r = hash01('plume', sd); ww = w * (.80 + .06 * np.sin(t * 34 + sd) + .05 * np.sin(t * 61 + 2 * sd)) * (1.0 if sd > 0 else .86); u = np.linspace(0, 1, nu); lean = .62
        G = np.stack([P[i] + W[i] * sd * (u * ww[i])[:, None] + T[i] * (u * ww[i] * lean)[:, None] + N[i] * (.012 * np.sin(u * math.pi * .5) * np.cos(t[i] * 5 + sd) - .020 * u ** 2)[:, None] for i in range(n)]); L.append(shell_out(G, .004, d=N.mean(0)))
        # 깃판 밖으로 삐치는 가는 깃가지들
        k = 3.0
        while k < n - 5:
            i = int(k); f = k - i; q0, w0, t0, n0, wd = (lerp(a[i], a[i + 1], f) for a in (P, W, T, N, ww)); ln = wd * (.34 + .42 * r.rand()) + .006; hw = .0045 + .0035 * r.rand(); e = q0 + w0 * sd * wd * .70 + t0 * wd * lean * .70 - n0 * .010; dr = norm(w0 * sd * (.55 + .25 * r.rand()) + t0 * (.9 + .5 * r.rand())); c = -n0 * (.004 + .010 * r.rand()) + A((0, -.006, 0))
            q = np.stack([e, e + dr * ln * .5 + c * .3, e + dr * ln + c]); L.append(sweep(q, [hw, hw * .9, hw * .12], [.0022, .0020, .0008], sec=ellipse(4), up=n0, cap=(False, False))); k += .75 + .9 * r.rand()
    # 밑동의 솜깃
    r = hash01('down')
    for a in np.linspace(0, TAU, 9, endpoint=False):
        d = A((math.cos(a) * .8, 1.0 + .3 * r.rand(), math.sin(a) * .8 - .3)); d = norm(d); q = P[1] + (0, -.022, .010) + d * .01; e = q + d * (.055 + .03 * r.rand()) + (0, -.012 + .02 * r.rand(), 0); L.append(sweep(spline([q, (q + e) / 2 + (0, .010, 0), e], 4), [.010, .013, .009, .001], [.003] * 4, n=5))
    m = join([Mesh(x.v, x.f) for x in L]); m.uv = None; quill = sweep(P[:-2] + N[:-2] * .004, np.interp(t[:-2], [0, .5, 1], [.0062, .0042, .0015]), n=5); m = join([m, Mesh(quill.v, quill.f)]); m.uv = None
    S = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; ks = [0, 7, 13, 19, 25, 29]; ns = ch.rig.chain('x_plume', 'Head', P[ks], z=(1, 0, 0), stiffness=.55, damping=.35, gravity=.35, wind=.8)
    d, i = cKDTree(P).query(m.v); setw(m, **by_length(S[i], S[ks], ns)); return ch.add('plume', m, dict(PLUME), dens=.95, fix=False, views=['left', 'right'])

def build():
    b = body(); sk = skin(b); P = b.P; ch = Char('lancer', Rig(b), tex=1024, dist=.05); R = ch.rig; add = ch.add; W = R.world(POSE); ch.log('치수', b.marks())
    U_, E_, H_ = P['upperarm_l'], P['lowerarm_l'], P['hand_l']; xS, xE, xH, yA = U_[0], E_[0], H_[0], U_[1]; WY = 1.292
    # ── 속옷: 목, 팔꿈치 안쪽, 가랑이 (어두운 천) ──
    un = wear(sk, lambda m: np.minimum(np.minimum(np.minimum(1.87 - m.v[:, 1], np.where(m.v[:, 1] > 1.70, .072 - np.hypot(m.v[:, 0], m.v[:, 2] + .004), 1.0)), np.maximum(np.maximum(X(m) - .150, 1.275 - m.v[:, 1]), m.v[:, 1] - 1.655)), np.minimum(xH - .02 - X(m), m.v[:, 1] - .52)), off=.004, it=10); un = deci_(un, 1150, sk); add('under', un, dict(DARK), fix=False, dens=.62, lod=.8)
    # ── 가슴받이 ──
    def cut(m):
        x, y, z = X(m), m.v[:, 1], m.v[:, 2]; hole = np.interp(y, [1.36, 1.46, 1.52, 1.58, 1.66, 1.72], [.30, .205, .172, .162, .160, .150]) - x; return np.minimum(np.minimum(y - (WY - .012 - .048 * smooth(.0, .09, z) * smooth(.11, .02, x)), 1.735 - y), hole)
    br = wear(sk, cut, off=.018, it=90); y, z, x = br.v[:, 1], br.v[:, 2], br.v[:, 0]
    zf = curve1([(1.22, .122), (1.33, .134), (1.40, .152), (1.46, .164), (1.505, .170), (1.56, .150), (1.62, .124), (1.68, .092), (1.74, .062)], y); zb = curve1([(1.27, -.108), (1.33, -.112), (1.40, -.128), (1.48, -.150), (1.56, -.168), (1.62, -.166), (1.68, -.146), (1.74, -.112)], y); w = curve1([(1.27, .149), (1.32, .147), (1.36, .150), (1.42, .165), (1.48, .182), (1.54, .194), (1.62, .198), (1.74, .198)], y)
    a = np.arctan2(x / w, (z - (zf + zb) / 2) / ((zf - zb) / 2)); ca, sa = np.cos(a), np.sin(a); e = 2 / 2.35; px = np.sign(sa) * np.abs(sa) ** e * w; pz = np.where(ca > 0, zf, -zb) * np.sign(ca) * np.abs(ca) ** e * .5 + (np.where(ca > 0, zf, zb)) * .5 * np.abs(ca) ** e; pz = np.where(ca > 0, np.abs(ca) ** e * zf, -np.abs(ca) ** e * np.abs(zb)); keel = .012 * np.exp(-np.abs(px) / .030); pz += np.sign(ca) * keel * (np.abs(ca) > .3); k = smooth(1.70, 1.60, y); br.v[:, 0] = lerp(x, px, k); br.v[:, 2] = lerp(z, pz, k)
    relax(br, 3, .4, keep_rim=True); br.n = None; br = deci_(br, 1250, sk); smooth_w(br, 6); br = thicken(br, .007, .012); SB = Surface(br); add('breast', br, dict(STEEL), fix=False, dens=1.15)
    # ── 목가리개 ──
    gor = wear(sk, lambda m: np.minimum(np.minimum(1.742 - m.v[:, 1], .150 - X(m)), m.v[:, 1] - np.where(m.v[:, 2] > -.03, np.interp(X(m), [0, .05, .10, .15], [1.618, 1.645, 1.690, 1.735]), np.interp(X(m), [0, .06, .12, .15], [1.640, 1.672, 1.705, 1.735]))), off=.026, it=40); q, N = SB.near(gor.v); h = ((gor.v - q) * N).sum(1); gor.v += N * np.maximum(.007 - h, 0)[:, None]; gor = thicken(deci_(gor, 420, sk), .006, .012); add('gorget', gor, dict(STEEL), fix=False, dens=1.05)
    a = np.linspace(0, TAU, 28, endpoint=False); ca, sa = np.cos(a), np.sin(a); G = np.stack([np.stack([sa * rx, y0 + dy * (1 - ca) / 2, z0 + ca * rz], 1) for y0, dy, rx, rz, z0 in ((1.700, .010, .104, .088, -.012), (1.722, .016, .090, .076, -.012), (1.752, .024, .0845, .072, -.010), (1.775, .030, .0885, .0775, -.009))]); add('collar', dress(shell_out(G, .006, closed_u=True, lip=.03), sk), dict(STEEL), dens=1.0)
    a = np.linspace(0, TAU, 18, endpoint=False); G = np.stack([np.stack([np.sin(a) * rx, 0 * a + y0, z0 + np.cos(a) * rz], 1) for y0, rx, rz, z0 in ((1.735, .080, .068, -.010), (1.79, .076, .064, -.008), (1.865, .078, .066, -.004))]); mail = grid(G, closed_u=True); mail = Mesh(mail.v, mail.f); mail = mail.flip() if (mail.normals() * mail.v * A((1, 0, 1))).sum() < 0 else mail; k = smooth(1.75, 1.85, mail.v[:, 1]); add('mail', setw(mail, neck_01=1 - k, Head=k), dict(DARK), dens=.5, fix=False, lod=.6)
    # ── 허리띠와 치마 판 ──
    tilt = lambda a: np.interp(np.degrees(np.abs((np.asarray(a) + math.pi) % TAU - math.pi)), [0, 18, 40, 90, 180], [-.046, -.038, -.018, .004, -.006]); full = lambda G: shell_out(G, .007, closed_u=True, lip=.03); th = np.linspace(0, TAU, 36, endpoint=False)
    def ring(y, rx, zf, zb, dy=None, e=2.2):
        c, s = np.cos(th), np.sin(th); f = 2 / e; return np.stack([np.sign(s) * np.abs(s) ** f * rx, y + (dy(np.degrees(np.abs((th + math.pi) % TAU - math.pi))) if dy else 0 * th) + tilt(th), np.sign(c) * np.abs(c) ** f * np.where(c > 0, zf, -zb)], 1)
    cusp = lambda d: np.interp(d, [0, 9, 18, 30, 60, 90, 120, 160, 180], [-.002, .008, .012, -.002, .002, .010, .004, -.012, -.024]); add('fauld', setw(full(np.stack([ring(1.300, .1475, .134, -.112), ring(1.272, .155, .142, -.120), ring(1.236, .175, .157, -.140, cusp)])), pelvis=.75, spine_01=.25), dict(STEEL), dens=1.05)
    SF_ = Surface(join([Mesh(br.v, br.f)])); aa = np.linspace(0, TAU, 40, endpoint=False); c, s = np.cos(aa), np.sin(aa); f = 2 / 2.2; q = np.stack([np.sign(s) * np.abs(s) ** f * .1535, 1.308 + tilt(aa), np.sign(c) * np.abs(c) ** f * np.where(c > 0, .1405, .1185)], 1); add('belt', setw(strap(q, np.stack([s, 0 * s, c], 1), .0155, .007, n=8, closed=True), pelvis=.5, spine_01=.5), dict(LEATH), dens=.95)
    k = q[0] + (0, 0, .006); add('buckle', setw(join([frame_loop(k + (-.006, 0, .004), A((1, 0, 0)), A((0, 1, 0)), A((0, 0, 1)), .017, .019, .0034, n=16), strap(spline([k + (.004, -.002, .001), k + (.040, -.008, -.002), k + (.074, -.004, -.013)], 6), (0, 0, 1), .0125, .006, n=8)]), pelvis=.5, spine_01=.5), dict(LEATH, c='#6a5238', hi='#c0a372'), dens=1.0, lod=.4)
    # ── 허벅지 가리개 (좌우 세 겹) ──
    hip = P['thigh_l']; L = []; A0, A1 = -4, 184
    def tas(y0, y1, r0, r1, a0, a1, tip=None, nv=3, nu=17):
        d = np.linspace(a0, a1, nu); an = np.radians(d); rows = []
        for t in np.linspace(0, 1, nv): yb = y1 + (tip(d) if tip else 0); y = y0 + (yb - y0) * t; r = lerp(A(r0), A(r1), t); rows.append(np.stack([.066 + np.sin(an) * r[0], y + 0 * an, -.004 + np.cos(an) * np.where(np.cos(an) > 0, r[1], r[2])], 1))
        return shell_out(np.stack(rows), .007, c=(.05, (y0 + y1) / 2, -.004))
    for n, m in (('a', tas(1.252, 1.180, (.112, .126, .120), (.136, .131, .130), 6, 172)), ('b', tas(1.200, 1.090, (.133, .130, .129), (.155, .134, .138), 8, 170)), ('c', tas(1.112, 1.000, (.148, .130, .134), (.170, .124, .132), 12, 166, lambda d: np.interp(d, [12, 40, 90, 140, 166], [.040, -.010, -.072, -.010, .040]), 4))):
        k = .30 + .34 * smooth(1.25, .95, m.v[:, 1]); setw(m, pelvis=1 - k, thigh_l=k); add('tasset_%s_l' % n, m, dict(STEEL), dens=.95); add('tasset_%s_r' % n, mir(m), dict(STEEL), dens=.95)
    for s, sd in ((1, '_l'), (-1, '_r')):
        for z_, n in ((1, 'f'), (-1, 'b')): c = A((s * .083, 1.222, .148 * z_ if z_ > 0 else -.135)); add('tag%s%s' % (n, sd), setw(strap(spline([c + (-.006 * s, .024, -.012 * z_), c + (0, 0, .001 * z_), c + (.010 * s, -.036, -.007 * z_)], 5), (0, 0, z_), .0115, .006, n=6), pelvis=.85, **{'thigh' + sd: .15}), dict(LEATH), dens=.8, lod=.25)
    # ── 앞뒤로 늘어진 악보 천 ──
    for nm, z_, top, zz in (('x_tabf', 1, 1.232, [.126, .136, .138, .136]), ('x_tabb', -1, 1.236, [-.114, -.134, -.152, -.186])):
        ys = A([top, .93, .63, .332]); nv, nu = 13, 9; t = np.linspace(0, 1, nv); u = np.linspace(-1, 1, nu); yy = np.interp(t, [0, 1], [top, .332]); wd = np.interp(t, [0, .25, 1], [.052, .070, .079]); z = np.interp(-yy, -ys, zz); G = np.stack([np.stack([u * wd[i], yy[i] - .010 * np.abs(u) * (i == nv - 1) + .006 * (i == nv - 1) * np.cos(u * 9), z[i] + z_ * (.006 * np.cos(u * 5.2) * (.4 + t[i]) - .010 * u ** 2 * (1 - t[i]))], 1) for i in range(nv)]); m = shell_out(G, .005, d=(0, 0, z_)); pts = np.stack([0 * ys, ys, A(zz)], 1); ns = R.chain(nm, 'pelvis', pts, z=(0, 0, z_), stiffness=.10, damping=.28, gravity=1.1, wind=.8, collide=['thigh_l', 'thigh_r', 'calf_l', 'calf_r'], radius=.085); w = by_length(top - m.v[:, 1], top - ys, ns, root='pelvis', blend=.5); add(nm[2:], setw(m, **w), dict(CLOTH), dens=1.05)
    # ── 다리 ──
    HP, KN, AN = P['thigh_l'], P['calf_l'], P['foot_l']; ch.log('다리', HP, KN, AN)
    cu = wear(sk, lambda m: np.minimum(np.minimum(1.06 - m.v[:, 1], m.v[:, 1] - (KN[1] + .015)), m.v[:, 0]), off=.013, it=30); cu = thicken(deci_(cu, 420, sk), .006, .010); add('cuisse_l', cu, dict(STEEL), fix=False, dens=.85); add('cuisse_r', mir(cu), dict(STEEL), fix=False, dens=.85)
    SL = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 0] > 0).all(1) & (sk.v[sk.f][:, :, 1] < .95).all(1))[0])); rig2 = lambda m, **w: setw(m, **w)
    ax = lambda y: lerp(HP, KN, (HP[1] - y) / (HP[1] - KN[1])) if y > KN[1] else lerp(KN, AN, (KN[1] - y) / (KN[1] - AN[1]))
    def leg_plate(ys, off, a0, a1, dy, nu=11, th_=.006, lip=.012):
        """다리 앞을 감싸는 판. ys: 줄의 높이, dy(각): 줄마다 높이를 휘는 정도"""
        an = np.radians(np.linspace(a0, a1, nu)); rows = []
        for i, (y, o) in enumerate(zip(ys, off)): c = ax(y); q = SL.around(an, y, (c[0], c[2]), .3); r = np.hypot(q[:, 0] - c[0], q[:, 2] - c[2]); r = ndi.gaussian_filter1d(r, 1.5, mode='nearest') + (o(np.degrees(an)) if callable(o) else o); rows.append(np.stack([c[0] + np.sin(an) * r, y + dy(np.degrees(an), i / (len(ys) - 1)), c[2] + np.cos(an) * r], 1))
        return shell_out(np.stack(rows), th_, c=ax(float(np.mean(ys))), lip=lip)
    ky = KN[1]; v_ = lambda k: (lambda d, t: -k * np.exp(-(d / 34) ** 2)); beak = lambda k: (lambda d: .010 + k * np.exp(-np.abs(d) / 26)); f_ = lambda *k: dict(zip(('thigh_l', 'calf_l'), k))
    for n, m, w in (('knee0', leg_plate([ky + .095, ky + .060], [.022, .026], -105, 105, lambda d, t: .028 * np.exp(-(d / 30) ** 2)), (.8, .2)), ('knee1', leg_plate([ky + .074, ky + .030, ky - .010, ky - .048], [beak(.014), beak(.034), beak(.030), beak(.010)], -108, 112, lambda d, t: lerp(.018, -.022, t) * np.exp(-(d / 30) ** 2), nu=15), (.5, .5)), ('knee2', leg_plate([ky - .036, ky - .078], [.020, .026], -100, 100, v_(.026)), (.2, .8)), ('knee3', leg_plate([ky - .066, ky - .118], [.018, .024], -96, 96, v_(.034)), (.05, .95))):
        rig2(m, **f_(*w)); add(n + '_l', m, dict(STEEL), dens=.95); add(n + '_r', mir(m), dict(STEEL), dens=.95)
    c = A((KN[0] + .060, ky - .004, KN[2] - .010)); wing = panel(lambda a_, b_: np.stack([c[0] + .012 * np.cos(b_ * 18) - .10 * a_ ** 2 * 6, c[1] + b_, c[2] - a_], -1), outline([(-.034, -.010), (-.020, .030), (.012, .062), (.046, .058), (.040, .008), (.066, -.020), (.050, -.060), (.004, -.056)], .02), th=.007, off=.0, h=.03); wing = orient(wing); wing.v += (0, 0, 0); setw(wing, **f_(.5, .5)); add('kneewing_l', wing, dict(STEEL), dens=.9, lod=.7); add('kneewing_r', mir(wing), dict(STEEL), dens=.9, lod=.7)
    # 정강이받이
    yy = [ky - .085, ky - .14, ky - .20, ky - .28, .245, .195, .165, .148]; rows = []; an = np.linspace(0, TAU, 20, endpoint=False)
    for i, y in enumerate(yy): c = ax(max(y, AN[1])); q = SL.around(an, max(y, .16), (c[0], c[2]), .3); r = np.hypot(q[:, 0] - c[0], q[:, 2] - c[2]); r = ndi.gaussian_filter1d(r, 1.2, mode='wrap') + [.012, .010, .009, .009, .010, .012, .018, .024][i]; r += .007 * np.exp(-(np.minimum(an, TAU - an) / .28)); d = -.022 * np.exp(-((an - math.pi) / .8) ** 2) * (i == len(yy) - 1) + .012 * np.exp(-(np.minimum(an, TAU - an) / .5) ** 2) * (i == len(yy) - 1); rows.append(np.stack([c[0] + np.sin(an) * r, y + d, c[2] + np.cos(an) * r], 1))
    gr = setw(shell_out(np.stack(rows), .006, closed_u=True, lip=.015), calf_l=1.0); add('greave_l', gr, dict(STEEL), dens=.95); add('greave_r', mir(gr), dict(STEEL), dens=.95)
    # 뾰족한 쇠구두
    tip = lambda p, k: np.minimum(sd_cap(p, A((P['ball_l'][0] * k + .002 * k, .041, P['ball_l'][2] - .01)), A((P['ball_l'][0] * k + .010 * k, .020, P['ball_l'][2] + .112)), .032, .006), sd_cap(p, A((AN[0] * k, .038, AN[2] - .035)), A((P['ball_l'][0] * k, .038, P['ball_l'][2])), .028, .030))
    f = shoe(sk, '_l', top=.17, off=.008, tris_=560, extra=tip); add('shoe_l', f, dict(STEEL), dens=.95); add('shoe_r', mir(f), dict(STEEL), dens=.95); so = sole(f, sk, '_l', th=.012, grow=.002, n=20); add('sole_l', so, dict(DARK), dens=.4, lod=.5); add('sole_r', mir(so), dict(DARK), dens=.4, lod=.5)
    # ── 팔 ──
    F = lambda x: A((x, *(lerp(U_[1:], E_[1:], (x - xS) / (xE - xS)) if x < xE else lerp(E_[1:], H_[1:], (x - xE) / (xH - xE))))); both = lambda n, m, p, **k: (add(n + '_l', m, p, **k), add(n + '_r', mir(m), p, **k))
    # 각 0: 위(팔을 내리면 바깥), 90: 앞, 180: 안쪽, 270: 뒤
    SA = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 0] > xS - .02).all(1) & (ws(sk, 'thumb*')[sk.f].max(1) < .3))[0]))
    up = arm_tube(F, [xS + .115, xS + .16, xE - .030], [(.050, .049), (.047, .047), (.046, .048)], 20); both('rere', setw((up), upperarm_l=1.0), dict(STEEL), dens=.85)
    for i in range(3): x0 = xS + .070 + .036 * i; m = arm_plate(F, [x0 - .012, x0 + .040], [(.058 - .003 * i, .060 - .002 * i), (.066 - .003 * i, .064 - .002 * i)], -100, 100, 11, dx=lambda d: .010 * np.cos(np.radians(d) * 2)); both('lame%d' % i, setw(orient(m), upperarm_l=1.0), dict(STEEL), dens=.95, lod=.8)
    both('armstrap', setw((arm_tube(F, [xS + .150, xS + .170], [(.052, .052), (.052, .052)], 16, th=.004)), upperarm_l=1.0), dict(LEATH), dens=.6, lod=.2)
    cop = arm_tube(F, [xE - .058, xE - .030, xE, xE + .030, xE + .052], [(.052, .054), (.060, .062), (.070, .066), (.062, .062), (.052, .055)], 20, bump=lambda d, i: .012 * np.exp(-(((d + 180) % 360 - 180 + 90) / 40) ** 2) * (1 if 0 < i < 4 else .3), dx=lambda d, i: (.016 if i == 0 else 0) * np.cos(np.radians(d + 90) * 2) * -1); both('cop', setw(orient(cop), upperarm_l=.5, lowerarm_l=.5), dict(STEEL), dens=1.0)
    fin = arm_plate(F, [xE - .064, xE - .016, xE + .034], [(.070, .064), (.064, .062), (.072, .066)], -64, 64, 9, dx=lambda d: -.022 * np.exp(-(d / 30) ** 2)); both('copfin', setw(orient(fin), upperarm_l=.5, lowerarm_l=.5), dict(STEEL), dens=.95, lod=.8)
    fa = arm_tube(F, [xE + .045, xE + .10, xE + .17, xH - .035], [(.046, .046), (.047, .046), (.041, .040), (.036, .036)], 18); both('fore', setw(orient(fa), lowerarm_l=1.0), dict(STEEL, c='#3c3b52'), dens=.8)
    vb = arm_plate(F, [xE + .038, xE + .095, xE + .16, xH - .045, xH - .006], [(.062, .056), (.054, .053), (.048, .046), (.049, .045), (.060, .054)], -96, 96, 13, dx=lambda d, i: -.026 * np.exp(-(d / 36) ** 2) * (i == 0)); both('vambrace', setw(orient(vb), lowerarm_l=1.0), dict(STEEL), dens=1.05)
    both('forestrap', setw(orient(join([arm_tube(F, [x, x + .017], [(r, r), (r, r)], 14, th=.004) for x, r in ((xE + .092, .051), (xH - .072, .044))])), lowerarm_l=1.0), dict(LEATH), dens=.6, lod=.2)
    # ── 쇠장갑 ──
    hands(ch, sk, b, dict(STEEL, c='#46455f'), n=860, x0=-.012, off=.0045, dens=1.0); grips(ch, b, palm=.034)
    gl = arm_plate(F, [xH - .020, xH + .012, xH + .050, xH + .082], [(.036, .038), (.031, .046), (.030, .050), (.026, .050)], -62, 62, 9, dx=lambda d, i: .006 * np.cos(np.radians(d) * 2)); both('backplate', dress(orient(gl), sk), dict(STEEL), dens=.95, lod=.7)
    # ── 어깨: 설정화의 자세에서 지어 기준 자세로 되돌린다 ──
    pauldron(ch, sk, W, P)
    helmet(ch); plume(ch); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:30]); ch.scale(K); return ch, b, sk

def pauldron(ch, sk, W, P):
    D, q = W['upperarm_l']; c = q + A((-.004, .000, .002)); ch.log('내린 어깨', q)
    w = dict(upperarm_l=.55, clavicle_l=.45); nu, nv = 21, 8; an = np.linspace(-118, 118, nu)
    # an: 바깥 0, 앞 90, 뒤 -90. 줄: 꼭대기(목 쪽) → 아래 끝단
    low = np.interp(np.abs(an), [0, 30, 60, 90, 118], [-.012, -.026, -.066, -.062, .010]); rad = np.interp(np.abs(an), [0, 45, 90, 118], [.092, .098, .094, .084]); G = np.zeros((nv, nu, 3))
    for j, a in enumerate(np.radians(an)):
        d = A((math.cos(a), 0, math.sin(a) * (1.0 if a > 0 else 1.06))); top = c + (-.050, .092, 0) + A((.03, 0, .05)) * d; e = c + d * (rad[j] + .012, 1, rad[j] + .004) + (0, low[j], 0)
        mid1 = c + d * (rad[j] * .72, 1, rad[j] * .76) + (-.012, .080, 0); mid2 = c + d * (rad[j] * .97, 1, rad[j] * .96) + (0, .036, 0); G[:, j] = spline(np.stack([top, mid1, mid2, e + d * .004]), nv)
    m = shell_out(G, .007, c=c - (.02, .06, 0), lip=.035); m.uv = None; sp = unpose(setw(m, **w), W, ch.rig); ch.add('pauldron_l', sp, dict(STEEL), dens=1.1, fix=False); ch.add('pauldron_r', mir(sp), dict(STEEL), dens=1.1, fix=False)
    # 목 쪽 가장자리를 따라 솟은 깃 (바깥으로 기운다)
    n = 11; s = np.linspace(0, 1, n); base = spline([c + (-.088, .018, .086), c + (-.074, .056, .070), c + (-.052, .088, .022), c + (-.052, .088, -.030), c + (-.074, .056, -.078), c + (-.088, .018, -.094)], n); hgt = np.interp(s, [0, .22, .45, .55, .78, 1], [.006, .030, .054, .054, .030, .006]); out = norm(A((.42, .92, 0))); G = np.stack([base - A((.002, .034, 0)), base + out * hgt[:, None] * .5, base + out * hgt[:, None]]); f = shell_out(G, .007, d=(-1, .4, 0)); f = unpose(setw(f, **w), W, ch.rig); ch.add('haute_l', f, dict(STEEL), dens=1.0); ch.add('haute_r', mir(f), dict(STEEL), dens=1.0)

def deci_(m, n, sk): q = deci(m, n); dress(q, sk); return edge_dist(q)
def ban(n, c, bk):
    L = lum(c); g = smooth(.03, .08, c[:, 0] - c[:, 2])
    bright = smooth(.46, .58, L) * smooth(.035, -.01, c[:, 2] - c[:, 0])          # 밝고 푸르지 않은 색은 종이색이다
    if n.startswith('tab'): return 1 - smooth(.72, .80, L)
    if n.startswith(('belt', 'buckle', 'tag', 'armstrap', 'forestrap')): return np.ones(len(c))
    return (1 - .9 * g) * (1 - bright)
U = 624.0
FIT = [dict(name=n, yaw=y, cx=x, k=k, hide=h) for n, y, x, k, h in (('front', 0, 418, 1.0, ['plume']), ('left', 90, 1040, .45, []), ('back', 180, 1685, 1.0, ['plume']))]
ERASE = [[(1640, 30), (1990, 30), (1990, 400), (1850, 400), (1752, 215), (1752, 157), (1640, 150)], [(372, 30), (720, 30), (720, 370), (600, 370), (484, 215), (484, 160), (372, 155)]]   # 앞뒤 그림의 깃털은 자리가 서로 달라 옆모습만 쓴다
FH = [(958, 222), (1006, 222), (1006, 324), (958, 324)]
ARM = [(1005, 380), (1150, 380), (1165, 640), (1120, 800), (1070, 910), (975, 910), (975, 790), (1010, 660), (1040, 560)]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['fit'])[0]; reset()
    if mode == 'body':
        b = body(); print(b.marks()); to_obj('b', skin(b)); shot(WORK + 'shots/lancer_b.png', [0, 90, 180], at=(0, 1.0, 0), size=2.2, w=760, h=860); sys.exit()
    ch, b, sk = build()
    if mode == 'shape':
        for p in ch.pieces: to_obj(p.name, p.mesh, p.mat['c'] if isinstance(p.mat, dict) else '#a3a2a6')
        shot(WORK + 'shots/lancer_s1.png', [0, 40, 90, 180, 220], at=(0, 1.12, 0), size=2.5, w=560, h=860)
    else:
        ch.cull(); ch.atlas(ao=mode in ('paint', 'export')); ch.base()
        if mode == 'fit': ch.place('lancer_turn', FIT, POSE, name='lancer_fit', fixu=U); ch.look('lancer_f', (0, 40, 90, 180, 220), at=(0, 1.12, 0), size=2.5, pose=POSE, w=560, h=860, ss=1)
        else:
            p, W, cx = flip_view('lancer_turn', 880, 1330, 'lancer_wide'); V = FIT + [dict(name='right', yaw=-90, cx=cx(1040), k=.45)]; mr = lambda q: [(W - (x - 880), y) for x, y in q]; arms = ('hand', 'vambrace', 'fore', 'cop', 'rere', 'lame', 'armstrap', 'backplate', 'pauldron', 'haute', 'under')
            ch.sheet(p, V, POSE, W=W, fixu=U, name='lancer', guard=('hand', 'vambrace', 'cop', 'fore', 'backplate'), ban=ban, erase=ERASE, own=[(ARM, arms), (mr(ARM), arms), (FH, ('-',)), (mr(FH), ('-',))], side=(.80, .5), nobg=.26, maxd=16, still=('tab', 'belt', 'skull', 'comb')); ch.finish()
            if mode == 'export': ch.export(tris=14700, lod=.25, height=2.1, note='소리굽쇠 창병')
            ch.look('lancer_l1', (0, 40, 90, 180, 220), at=(0, 1.12, 0), size=2.5, pose=POSE, w=560, h=860, ss=1); ch.look('lancer_l2', (0, 45, 90, 180), at=(0, 1.72, 0), size=1.1, w=640, h=700, pose=POSE, ss=1)
