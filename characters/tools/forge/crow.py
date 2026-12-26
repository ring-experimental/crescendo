"""음표 까마귀 — 몸은 음표의 머리, 등에서 솟은 꼬리깃은 기둥, 그 끝에 깃발. 날개는 마른 붓자국 몇 획. 전용 뼈대와 동작. 원점은 몸 가운데.
  bash tools/bl.sh tools/forge/crow.py [shape|fit|draft|paint|export]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
import ownrig as OW
import feather as FE
from char import flip_view, load_art, fig_mask, deci
from ownrig import E, rad
INK = dict(c='#332d49', lo='#14111f', hi='#6a6290', k=.22, d=(0, 0, -1), f=1.2, top=.14); FEA = dict(c='#332d48', lo='#15121f', hi='#6f678f', k=.24, d=(0, 0, -1), f=1.2, top=.10, ao=.5); BEAK = dict(c='#4a4858', lo='#1a1822', hi='#9b99a8', k=.12, d=(0, 0, 1)); LEG = dict(c='#5b5258', lo='#231f27', hi='#948a8c', k=.12)
# ── 설정화에서 잰 치수 (m). 원점은 몸 가운데 ──
S = dict(stem=[(0, .004, -.182), (0, .190, -.292), (0, .372, -.398)], flag=[(.003, .350, -.386), (.034, .290, -.390), (.072, .226, -.408), (.085, .176, -.405), (.079, .136, -.383)], flag_w=(.026, .038, .024, .012, .001), eye=(.079, .232, .0112),
         wing=[(.080, .052, .100), (.235, .066, .106), (.420, .062, .112), (.760, .046, -.020)], leg=[(.035, -.078, -.052), (.036, -.106, -.026), (.036, -.135, -.014)],
         tips=[(.715, .047), (.798, -.036), (.775, -.096), (.700, -.123), (.607, -.123), (.531, -.126), (.463, -.126), (.392, -.128), (.348, -.131), (.311, -.142), (.270, -.146), (.231, -.144), (.194, -.142), (.158, -.135), (.130, -.123), (.106, -.104)])
def ball(c, r, k=(1, 1, 1), n=14): m = lathe([(max(math.cos(t), .001) * r, math.sin(t) * r) for t in np.linspace(-math.pi / 2, math.pi / 2, max(n // 2, 5))], n); m.v = m.v * A(k, float) + A(c, float); return orient(m)
def body_sdf(p):
    """몸, 목, 머리, 꼬리 밑동"""
    R = rot('x', rad(-7)); d = sd_ell(p, (0, .003, .002), (.096, .092, .142), R); d = smin(d, sd_cap(p, A((0, -.004, -.09)), A((0, .002, -.188)), .060, .015), .05); d = smin(d, sd_cap(p, A((0, .030, .100)), A((0, .062, .180)), .079, .052), .04); d = smin(d, sd_ell(p, (0, .076, .194), (.061, .047, .062)), .025); return smin(d, sd_ell(p, (0, -.004, .145), (.058, .046, .048)), .05)
def build():
    s = S; rig = RG.Rig(); rig.add('root', None, (0, 0, 0)); rig.add('body', 'root', (0, 0, 0)); rig.add('head', 'body', (0, .060, .165)); b0, b1 = A((0, .070, .258)), A((0, .043, .351)); rig.aim('jaw', 'head', b0 + A((0, -.012, -.015)), b1 - b0, (0, 1, 0))
    st = A(s['stem'], float); rig.aim('stem_01', 'body', st[0], st[1] - st[0], (0, 0, 1)); rig.aim('stem_02', 'stem_01', st[1], st[2] - st[1], (0, 0, 1)); fl = A(s['flag'], float); fc = [fl[0], fl[2], fl[4]]; rig.aim('flag_01', 'stem_02', fc[0], fc[1] - fc[0], (1, 0, 0)); rig.aim('flag_02', 'flag_01', fc[1], fc[2] - fc[1], (1, 0, 0)); Wg = {}
    for sd, k in (('_l', 1), ('_r', -1)):
        P = A(s['wing'], float) * (k, 1, 1); ns = []
        for i in range(3): ns.append(rig.aim('wing%s_%02d' % (sd, i + 1), 'body' if i == 0 else ns[-1], P[i], P[i + 1] - P[i], (0, 1, 0)))
        Wg[sd] = (P, ns); G = A(s['leg'], float) * (k, 1, 1); rig.aim('leg' + sd, 'body', G[0], G[1] - G[0], (0, 0, 1)); rig.aim('foot' + sd, 'leg' + sd, G[1], G[2] - G[1], (0, 1, 0))
    ch = Char('crow', rig, tex=1024, dist=.06); ch.group = 'crow_mesh'; ch.mats['glow_eye'] = dict(rough=.4, emissive='#d8bb74', etex=False); f = body_sdf
    m = sdf_mesh(f, (-.14, -.14, -.22), (.14, .16, .30), .0125); m = deci(m, 1900); h = smooth(.135, .195, m.v[:, 2] + .4 * (m.v[:, 1] - .05)); m.w = dict(body=1 - h, head=h); ch.add('body', m, INK, dens=1.25)
    # 부리: 위아래 두 쪽
    bw, bh = .029, .0285; q = np.linspace(0, 1, 10); up = b0 + (b1 - b0) * q[:, None] + A((0, 1, 0)) * (np.sin(q * math.pi * .6) * .011 - .009 * q ** 3)[:, None]; sec = A([(math.cos(a), math.sin(a) if math.sin(a) > 0 else math.sin(a) * .22) for a in np.linspace(0, TAU, 13)[:-1]]); T = norm(b1 - b0)
    m = sweep(up - T * .034 * (1 - q[:, None]), np.r_[bw * (1 - q[:-1] ** 1.4) ** .8, .001], np.r_[bh * (1 - q[:-1] ** 1.5) ** .8, .001], sec=sec, up=(0, 1, 0), cap=(True, False)); ch.add('beak', RG.setw(orient(m), head=1), BEAK, dens=1.5)
    lo = b0 + (b1 - b0) * (q[:, None] * .86) - A((0, 1, 0)) * .004; m = sweep(lo - T * .032 * (1 - q[:, None]), np.r_[bw * .86 * (1 - q[:-1] ** 1.4) ** .8, .001], np.r_[bh * .60 * (1 - q[:-1] ** 1.3), .001], sec=sec * (1, -1), up=(0, 1, 0), cap=(True, False)); ch.add('beak_lo', RG.setw(orient(m), jaw=1), BEAK, dens=1.2)
    ey, ez, er = s['eye']; ex = 0
    for k, n in ((1, 'l'), (-1, 'r')):
        p = A((k * .001, ey, ez)); d = A((k, 0, .0)); lo_, hi_ = 0, .2
        for _ in range(30): mid = (lo_ + hi_) / 2; lo_, hi_ = (mid, hi_) if f((p + d * mid)[None])[0] < 0 else (lo_, mid)
        e = p + d * (lo_ - er * .35); ch.add('eye_' + n, RG.setw(ball(e, er, (.62, 1, 1), 12), head=1), dict(c='#d9c48c', lo='#9c8450', hi='#fff0c0', k=.03, ao=.1), dens=2.0, glb='glow_eye'); ch.add('pupil_' + n, RG.setw(ball(e + d * er * .36, er * .46, (.62, 1, 1), 8), head=1), dict(c='#15111a', lo='#0a080d', hi='#2a2430', k=0), dens=1.0)
    # ── 기둥과 깃발 ──
    P = spline(st, 14); t = np.linspace(0, 1, 14); m = orient(sweep(P, np.interp(t, [0, .1, .93, 1], [.013, .0100, .0092, .0070]), n=8, up=(0, 0, 1))); m.w = RG.along_chain(m.v, st, ['stem_01', 'stem_02'], 'body', .3); ch.add('stem', m, dict(FEA, d=(0, -1, .6)), dens=1.3)
    C = spline(fl, 20); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; T_ = norm(np.gradient(C, axis=0)); pn = norm(A((.70, .10, .70))); X = norm(np.cross(pn, T_)); fw = np.interp(L / L[-1], np.linspace(0, 1, 5), s['flag_w']); rows = np.stack([C + X * (fw * u)[:, None] + pn * (.008 * (1 - u * u)) for u in np.linspace(-1, 1, 7)], 1); m = shell(rows, .007); m.w = RG.along_chain(m.v, fc, ['flag_01', 'flag_02'], 'stem_02', .4); ch.add('flag', orient(m), dict(FEA, d=(0, -1, -.2)), dens=1.3)
    # ── 날개: 날개깃 열여섯 장, 덮깃 한 줄, 팔 ──
    wp = A(s['wing'], float); wy = lambda x: np.interp(x, wp[:, 0], wp[:, 1]); S_ = np.r_[0, np.cumsum(np.diff(wp[:, 0]))]; tp = A(s['tips'], float); under = lambda T: ch.plain(T, **FEA) * (1 - .34 * smooth(.4, .7, T.bk))[:, None]
    for sd, k in (('_l', 1), ('_r', -1)):
        P_, ns = Wg[sd]; up = (0, 1., 0); w3 = lambda x: RG.by_length(A([max(x - wp[0, 0], 0)]), S_, ns, 'body', .45); fly, cov = [], []
        def put(L, b_, e, w, y0, y1, rl, **q): m = FE.feather((b_[0] * k, wy(b_[0]) + y0, b_[1]), (e[0] * k, wy(e[0]) + y1, e[1]), up, w, roll=rl * k, **q); g = w3(b_[0] * .6 + e[0] * .4); m.w = {n: np.full(len(m.v), float(x[0])) for n, x in g.items()}; L.append(m)
        for i, e in enumerate(tp):
            b_ = lerp(A((.470, .108)), A((.335, .055)), i / 6) if i < 7 else lerp(A((.325, .055)), A((.112, .055)), (i - 7) / 8); long = i < 6; put(fly, b_, e, .0185 if i < 2 else .0225 if i < 6 else .0275, .001 + .0015 * i, -.004 + .0012 * i - (.010 if long else 0), .10, bend=(.02, (.02 if long else 0) * k), tip=.62 if i < 3 else .80, sharp_=1.5 if i < 5 else 2.6, root=.62, n=9, th=.003, ridge=.09, seed=('f', i), notch=1 if i in (1, 3, 6, 11) else 0)
        tc, bc = spline([(.118, 0, -.022), (.195, 0, -.044), (.28, 0, -.044), (.350, 0, -.026), (.430, 0, .006), (.505, 0, .044), (.545, 0, .078)], 40), spline([(.105, 0, .075), (.20, 0, .080), (.28, 0, .085), (.335, 0, .095), (.39, 0, .106), (.44, 0, .116), (.475, 0, .122)], 40)
        for i in range(12): u = int(i / 11 * 39); put(cov, bc[u][[0, 2]], tc[u][[0, 2]], .0290, .024 + .002 * (i % 2), .017 + .002 * (i % 2) + .010 * (i < 7), .12, bend=(.05, 0), tip=.78, sharp_=2.4, root=.62, n=7, th=.003, ridge=.10, seed=('c', i))
        for nm, L, d in (('fly', fly, 1.25), ('cov', cov, 1.15)):
            ks = sorted({q for m in L for q in m.w})
            for m in L: m.w = {q: m.w.get(q, np.zeros(len(m.v))) for q in ks}
            ch.add(nm + sd, join(L), under, dens=d)
        q = spline(A([(.050, .040, .070), (.105, .056, .098), (.20, .069, .092), (.30, .070, .108), (.40, .067, .118), (.49, .061, .112), (.560, .056, .088)]) * (k, 1, 1), 18); u = np.linspace(0, 1, 18); m = orient(sweep(q, np.interp(u, [0, .15, .45, .8, 1], [.040, .046, .040, .026, .004]), np.interp(u, [0, .15, .45, .8, 1], [.030, .024, .017, .011, .003]), n=10, up=(0, 1, 0))); x = np.abs(m.v[:, 0]) - wp[0, 0]; m.w = RG.by_length(x, S_, ns, 'body', .45); ch.add('arm' + sd, m, dict(INK, d=(1, 0, 0)), dens=1.15)
    # ── 다리 ──
    for sd, k in (('_l', 1), ('_r', -1)):
        G = A(s['leg'], float) * (k, 1, 1); th = sweep(spline([G[0] + A((0, .022, -.004)), G[0], G[1]], 6), [.020, .020, .016, .011, .0065, .0055], n=8); sh = sweep(spline([G[1], G[2]], 3), [.0056, .0048, .0052], n=6); toes = []
        for a, l in ((-26, .9), (0, 1.0), (26, .9), (180, .7)): d = rot('y', rad(a)) @ A((0, 0, 1.)); toes.append(sweep(spline([G[2], G[2] + d * .017 * l + A((0, -.008, 0)), G[2] + d * .026 * l + A((0, -.022, 0)), G[2] + d * .014 * l + A((0, -.034, 0))], 7), [.0046, .0044, .0042, .0038, .0032, .0022, .0006], n=5, cap=(True, False)))
        ch.add('thigh' + sd, RG.setw(orient(th), **{'leg' + sd: 1}), INK, dens=.8); ch.add('claw' + sd, RG.setw(orient(join([sh] + toes)), **{'foot' + sd: 1}), LEG, dens=1.0)
    return ch

def clips(ch):
    rig = ch.rig; W = lambda t, T, p=0.0: math.sin(TAU * (t / T + p)); G0 = dict(b=(0, 0, 0), r=(0, 0, 0), hd=(0, 0, 0), jaw=0, tl=(0, 0, 0), fg=(0, 0), lg=0, wl=(7, 0, 0, 2, 0, -5, 0), wr=(7, 0, 0, 2, 0, -5, 0))
    def pose(p):
        """b 옮김, r 몸(숙임·돌기·기울임), hd 머리, jaw 부리 벌림, tl 기둥 깃, fg 깃발(들리기, 옆으로), lg 다리 펴기 0..1, wl·wr 날개 (들기, 뒤로 젖히기, 비틀기, 들기2, 젖히기2, 들기3, 젖히기3)"""
        p = {**G0, **p}; R = {'body': E(*np.ravel(p['r'])), 'head': E(*np.ravel(p['hd'])), 'jaw': rot('x', rad(float(p['jaw']))), 'stem_01': E(*np.ravel(p['tl'])), 'stem_02': E(*(np.ravel(p['tl']) * .35))}; u, v = np.ravel(p['fg']); R['flag_01'] = rot('x', rad(u * .6)) @ rot('y', rad(v * .6)); R['flag_02'] = rot('x', rad(u)) @ rot('y', rad(v)); g = float(p['lg'])
        for sd, k in (('_l', 1), ('_r', -1)):
            w = np.ravel(p['wl' if k > 0 else 'wr']); B = lambda f, s, t=0: rot('y', rad(s * k)) @ rot('z', rad(f * k)) @ rot('x', rad(t)); R['wing%s_01' % sd] = B(w[0], w[1], w[2]); R['wing%s_02' % sd] = B(w[3], w[4], w[2] * .4); R['wing%s_03' % sd] = B(w[5], w[6], w[2] * .5); R['leg' + sd] = rot('x', rad(-62 * g)); R['foot' + sd] = rot('x', rad(-38 * g))
        return R, {'body': p['b']}
    def fly(t):
        f = TAU * t / .5; c, sn = math.cos(f), math.sin(f); up = max(0, -sn); w = (9 + 37 * c, 4 + 10 * up, -13 * sn, 21 * math.cos(f - .85) - 3, 5 + 20 * up, 27 * math.cos(f - 1.5) - 3, 4 + 16 * up); return pose(dict(b=(0, -.034 * c, 0), r=(-4 + 3 * sn, 0, 0), hd=(4 - 3 * sn, 0, 0), tl=(5 * math.cos(f - 1.2), 0, 0), fg=(12 + 11 * math.cos(f - 2.2), 9 * math.sin(f - .5)), wl=w, wr=w))
    def glide(t):
        a, b = W(t, 2.4), W(t, 1.2, .1); r = 5 * W(t, 2.4, .2); w = lambda s: (8 + 2.4 * a - s * r * .5, 1.5 * b, 2 * a, 3 + 1.5 * b, 0, -6 + 4 * W(t, .8, .3 if s > 0 else .55) + 2 * a, 2 * b); return pose(dict(b=(0, .018 * W(t, 2.4, -.25), 0), r=(2 * a, 0, r), hd=(-2 * a, 6 * W(t, 2.4, .4), -r * .8), tl=(3 * b, 0, 2 * a), fg=(10 + 7 * W(t, .8, .2), 10 * W(t, 1.2, .5)), wl=w(1), wr=w(-1)))
    U_ = (58, -4, -8, 16, 2, 14, 6); D_ = (-26, 48, 0, -4, 30, -4, 22); F_ = (34, -14, 16, 14, -4, 20, 2); DN = (-34, 8, -12, -16, 6, -22, 6); two = lambda w: dict(wl=w, wr=w)
    AT_ = [(0, dict(G0)), (.10, dict(b=(0, .05, -.05), r=(-20, 0, 0), hd=(22, 0, 0), jaw=24, tl=(-10, 0, 0), fg=(-16, 6), **two(U_))), (.20, dict(b=(0, .02, .03), r=(30, 0, 0), hd=(-6, 0, 0), jaw=8, tl=(12, 0, 0), fg=(30, -6), **two((-8, 38, 0, 0, 24, -2, 16)))), (.32, dict(b=(0, 0, .07), r=(37, 0, 0), hd=(-10, 0, 0), jaw=4, tl=(16, 0, 0), fg=(44, 4), lg=.2, **two(D_))),
          (.40, dict(b=(0, 0, .13), r=(10, 0, 0), hd=(18, 0, 0), jaw=30, tl=(-14, 0, 0), fg=(20, 0), lg=1.0, **two((26, 2, 14, 8, 6, 10, 4)))), (.50, dict(b=(0, .02, .08), r=(-24, 0, 0), hd=(16, 0, 0), jaw=12, tl=(-18, 0, 0), fg=(-24, -8), lg=1.0, **two(F_))), (.68, dict(b=(0, .06, .02), r=(-14, 0, 0), hd=(10, 0, 0), jaw=0, tl=(8, 0, 0), fg=(16, 8), lg=.6, **two(DN))), (.90, dict(b=(0, .0, 0), r=(-10, 0, 0), hd=(6, 0, 0), tl=(-4, 0, 0), fg=(2, -6), lg=.2, **two((44, 8, -2, 12, 18, 6, 16)))), (1.10, dict(b=(0, .03, 0), r=(-4, 0, 0), hd=(2, 0, 0), lg=0, tl=(4, 0, 0), fg=(14, 4), **two((-22, 4, -6, -10, 4, -16, 4)))), (1.3, dict(G0))]
    HU = [(0, dict(G0)), (.07, dict(b=(.02, .03, -.10), r=(-26, 14, 26), hd=(26, -18, 0), jaw=32, tl=(22, 0, 10), fg=(-20, 24), lg=.7, wl=(46, 12, 8, 26, 26, 30, 18), wr=(-6, 26, 0, 22, 44, 30, 34))), (.22, dict(b=(0, -.05, -.06), r=(12, -8, -16), hd=(-10, 10, 0), jaw=14, tl=(-14, 0, -6), fg=(26, -22), lg=.4, wl=(-18, 6, -4, -10, 10, -14, 8), wr=(40, 6, 4, 10, 16, 20, 10))), (.37, dict(b=(0, .01, -.02), r=(-5, 2, 5), hd=(4, 0, 0), jaw=0, tl=(5, 0, 2), fg=(-6, 10), lg=.1, wl=(26, 2, 0, 6, 6, 0, 4), wr=(4, 2, 0, 0, 4, -8, 4))), (.5, dict(G0))]
    LIMP = (52, 16, 0, 24, 14, 34, 10); fy = S.get('floor', -.045); DE = [(0, dict(G0)), (.09, dict(b=(0, .05, -.08), r=(-34, 20, 30), hd=(30, -20, 0), jaw=36, lg=.8, wl=(50, 10, 0, 26, 24, 30, 18), wr=(10, 24, 0, 22, 40, 30, 30))), (.30, dict(b=(0, 0, 0), r=(-10, 100, 60), hd=(24, 10, 0), jaw=20, lg=.5, tl=(20, 0, 0), fg=(-30, 20), wl=LIMP, wr=(44, 20, 0, 30, 16, 30, 12))), (.55, dict(r=(14, 215, 24), hd=(16, -10, 0), wl=(46, 22, 0, 30, 14, 30, 14), wr=LIMP, jaw=14)), (.80, dict(r=(6, 318, 8), hd=(12, 0, 0), wl=LIMP, wr=LIMP, b=(0, 0, 0), fg=(-40, -14))),
          (.94, dict(b=(0, fy, 0), r=(9, 346, 4), hd=(16, 14, 0), tl=(12, 0, 0), fg=(24, 6), lg=.1, wl=(-6, 10, 0, -4, 6, -2, 6), wr=(-4, 16, 0, -3, 12, -1, 8))), (1.04, dict(b=(0, fy + .03, 0), r=(5, 351, 0), wl=(8, 12, 0, 2, 8, 4, 8), wr=(7, 18, 0, 3, 14, 4, 10))), (1.18, dict(b=(0, fy, 0), r=(9, 353, 3), hd=(24, 24, 6), jaw=9, tl=(20, 0, 8), fg=(6, 10), wl=(-7, 14, 0, -4, 10, -1, 8), wr=(-5, 20, 0, -3, 16, -1, 10)), 'flat'), (1.5, dict(hd=(25, 26, 6), tl=(24, 0, 12), fg=(-4, 14)))]
    L = [OW.bake(rig, 'fly', .5, fn=fly, loop=True, note='한 번 치는 데 0.5초 (♩=120의 한 박)'), OW.bake(rig, 'glide', 2.4, fn=glide, loop=True), OW.bake(rig, 'attack', 1.3, pose, keys=AT_, marks=dict(raise_=.10, hit=.40), note='0.10에 솟구쳤다가 날개를 접고 내리꽂아 0.40에 부리와 발톱이 닿는다'), OW.bake(rig, 'hurt', .5, pose, keys=HU), OW.bake(rig, 'death', 1.5, pose, keys=DE, marks=dict(land=.94), note='맴돌며 떨어져 0.94에 바닥에 닿는다. 바닥은 원점보다 0.10 아래')]
    OW.write(ch.id, L); return L
WING = ['fly_l', 'fly_r', 'cov_l', 'cov_r', 'arm_l', 'arm_r']; REST = ['body', 'beak', 'beak_lo', 'eye_l', 'eye_r', 'pupil_l', 'pupil_r', 'stem', 'flag', 'thigh_l', 'thigh_r', 'claw_l', 'claw_r']
# 위에서 본 그림은 앞·옆 그림보다 작게 그려졌다 (날개폭 1.6m 기준 941화소, 앞·옆은 1134화소). 앞·옆 그림의 날개는 치켜든 자세라 쓰지 않는다
FIT = [dict(name='top', yaw=0, pitch=90, cx=1360.5, by=1125.4, u=941.0, hide=['stem', 'flag']), dict(name='front', yaw=0, cx=793.6, by=534.3, u=1134.0, hide=WING, k=.8), dict(name='left', yaw=90, cx=2025.4, by=534.3, u=1134.0, hide=WING, k=.8)]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['shape'])[0]; reset(); ch = build(); ch.log('면', sum(ch.tri_count().values()), sorted(ch.tri_count().items(), key=lambda q: -q[1])[:12]); ch.cull(dist=.05); ch.atlas(ao=mode != 'fit', ao_size=768); ch.base(); LK = dict(at=(0, .08, -.02), size=1.2, w=440, h=420, ss=2); VW = ((0, 0), (90, 0), (0, 89), (40, 25), (215, 30))
    if mode == 'shape': ch.look('crow_s', VW, **LK)
    if mode == 'fit': I = load_art('crow_turn', 2720, 1530); ch.compare(I, fig_mask(I), FIT, *ch.posed(None), 'crow_fit')
    if mode in ('clips', 'draft', 'export'): clips(ch)
    if mode == 'draft': ch.finish()
    if mode in ('paint', 'export'):
        f = lambda P: [(x / .70 + 60, y / .70 + 80) for x, y in P]; wing = f([(1278, 292), (1272, 240), (1300, 170), (1420, 80), (1500, 60), (1570, 130), (1545, 250), (1505, 296), (1450, 318), (1380, 308), (1320, 306)])   # 옆 그림의 치켜든 날개
        p, W, cx = flip_view('crow_turn', 1600, 2600, 'crow_wide'); mr = [(cx(x), y) for x, y in wing]; V = FIT + [dict(FIT[2], name='right', yaw=-90, cx=cx(2025.4))]; sf = f([(0, 0), (446, 0), (446, 476), (0, 476)]), f([(580, 0), (1040, 0), (1040, 476), (580, 476)])
        ch.sheet(p, V, None, W=W, fit=False, pre=0, name='crow', nobg=.16, own=[(wing, ('none',)), (mr, ('none',)), (sf[0], ('none',)), (sf[1], ('flag',))], maxd=16, side=(.9, .6)); ch.finish(); ch.look('crow_p', VW, **LK)
    if mode in ('draft', 'export'): ch.export(tris=9000, lod=.28, height=.6, note='전용 뼈대와 동작 5개. 원점은 몸 가운데')
