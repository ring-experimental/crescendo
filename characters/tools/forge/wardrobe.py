"""여러 인물이 함께 쓰는 옷가지: 신발, 스카프, 술, 단추 줄"""
from garment import *
from char import deci
import rig as RG

def shoe(sk, side='_l', top=.16, off=.006, toe=0.0, tris_=900, blur=.007, h=.0035, extra=None):
    """발가락이 갈라지지 않은 신발 몸통"""
    k = 1 if side == '_l' else -1; v = sk.v; f = sk.f; ok = (v[f][:, :, 1] < top + .06).all(1) & ((v[f][:, 0, 0] * k) > 0); m = take(sk, np.nonzero(ok)[0]); m = Mesh(m.v, m.f); L = loops(m); L = max(L, key=len); m = join([m, cap_loop(m.v[L])]); m = weld(m, 1e-6); F = Field.from_mesh(m, h=h, pad=.03, blur=blur)
    if extra: P = F.points(); F.a = smin(F.a.ravel(), extra(P, k), .02).reshape(F.a.shape)
    b = F.mesh(iso=off, relax_=3); b = clip(b, top - b.v[:, 1]); c = components(b); n = np.bincount(c); b = take(b, np.nonzero(c[b.f[:, 0]] == n.argmax())[0]); b = deci(b, tris_); b.uv = None; edge_dist(b); dress(b, sk, 6); return b
def cap_loop(ring): return fan(ring, ring.mean(0))
def sole(b, sk, side='_l', th=.014, heel=.0, grow=.004, y0=0.0, n=40):
    """신발 바닥: 신발 몸통의 아래 윤곽을 두께 있는 판으로"""
    from scipy.spatial import ConvexHull
    p = b.v[b.v[:, 1] < b.v[:, 1].min() + .035][:, [0, 2]]; h = p[ConvexHull(p).vertices]; h = resample(np.c_[h, np.zeros(len(h))], n, True)[:, :2]; c = h.mean(0); h = c + (h - c) * (1 + grow / np.linalg.norm(h - c, axis=1, keepdims=True)); h = np.stack([ndi.gaussian_filter1d(h[:, i], 1.0, mode='wrap') for i in (0, 1)], 1); P = np.c_[h[:, 0], -h[:, 1]]; m = slab(P, th, r=min(th * .3, .004), n=2); m.v = np.stack([m.v[:, 0], m.v[:, 2] + y0, -m.v[:, 1]], 1); out = [m]
    if heel: pass
    m = orient(m); m.uv = None; return dress(m, sk, 6)
def tassels(p0, p1, down, n=10, l=.05, w=.0045, seed=0, m=5, out=(0, 0, 1)):
    """끝단 p0→p1을 따라 매달린 술"""
    r = hash01('tassel', seed); L = []
    for i in range(n):
        t = (i + .5) / n; a = lerp(A(p0, float), A(p1, float), t); d = norm(A(down, float) + (r.rand(3) - .5) * .35); k = l * (.8 + .4 * r.rand()); q = np.stack([a - d * .006, a + d * k * .5 + A(out) * .003 * (r.rand() - .5), a + d * k]); L.append(sweep(spline(q, 4), [w * .8, w * 1.1, w * .9, w * .3], n=m, cap=(False, False)))
    return join(L)
def cowl(c, rx, rz, w, th, n=48, m=14, tilt=0.0, roll=0.0, folds=3, amp=.14, seed=0, a0=None, a1=None, lift=None, twist=1.0):
    """목을 감는 스카프 한 바퀴 (a0..a1을 주면 그 각 사이만). tilt: 앞이 처지는 정도, roll: 왼쪽이 올라가는 정도"""
    full = a0 is None; a = np.linspace(0, TAU, n, endpoint=False) if full else np.linspace(math.radians(a0), math.radians(a1), n); s, q = np.sin(a), np.cos(a); P = np.stack([c[0] + rx * s, c[1] - tilt * q + roll * s + (lift(a) if lift else 0), c[2] + rz * q], 1); X = norm(np.stack([s / rx, 0 * a, q / rz], 1)); T = norm(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if full else norm(np.gradient(P, axis=0)); X = norm(X - T * (X * T).sum(1, keepdims=True)); Y = np.cross(T, X); Y = Y * np.sign(Y[:, 1:2] + 1e-9); f = np.linspace(0, TAU, m, endpoint=False); r = hash01('cowl', seed); ph = r.rand(3) * TAU
    g = 1 + amp * np.cos(folds * f[None] + twist * a[:, None] + ph[0]) + amp * .5 * np.cos((folds + 2) * f[None] - 2 * a[:, None] + ph[1]); W = np.broadcast_to(A(w, float), n)[:, None]; H = np.broadcast_to(A(th, float), n)[:, None]
    Q = P[:, None] + X[:, None] * (np.cos(f)[None] * g * H)[..., None] + Y[:, None] * (np.sin(f)[None] * g * W)[..., None]; M = grid(Q, closed_u=True, closed_v=full); M.attr['gu'] = np.tile(f, n); M.attr['ga'] = np.repeat(a, m)
    return weld(orient(M), 1e-6)
def ribbon(P, X, w, th=.006, n=26, folds=2.0, amp=.006, seed=0, nu=9):
    """길 P(마디)를 따라 폭 방향 X로 펼친 천 자락. 길이 방향 주름이 있다. 결과: 메시(shell), 끝단 두 점"""
    P = spline(P, n); w = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, np.size(w)), np.atleast_1d(w)); T = norm(np.gradient(P, axis=0)); X = np.broadcast_to(A(X, float), P.shape); X = norm(X - T * (X * T).sum(1, keepdims=True)); N = np.cross(X, T); u = np.linspace(-1, 1, nu); t = np.linspace(0, 1, n); r = hash01('ribbon', seed).rand(3) * TAU; z = amp * (np.cos(u[None] * math.pi * folds + r[0] + 1.5 * t[:, None]) + .5 * np.cos(u[None] * math.pi * folds * 1.9 + r[1] - 2 * t[:, None])); G = P[:, None] + X[:, None] * (u[None] * w[:, None])[..., None] + N[:, None] * z[..., None]
    if (np.cross(G[0, -1] - G[0, 0], G[1, 0] - G[0, 0]) @ N[0]) < 0: G = G[:, ::-1]
    return G, N
def rag(x, seed=0, amp=.02, step=.02, lo=0.0):
    """너덜너덜한 끝단: x(길이 m)를 따라 이가 빠진 톱니 (0..amp)"""
    r = hash01('rag', seed); x = A(x, float); a, b = x.min() - step * 2, x.max() + step * 2; k = [a]
    while k[-1] < b: k.append(k[-1] + step * (.35 + 1.3 * r.rand()))
    v = r.rand(len(k)) ** 1.6 * amp + lo; v[::2] *= .25; return np.interp(x, k, v)
def fold_collar(sk, prof, c=(0, -.004), a0=28, n=28, th=.004, S=None, r=.25, smooth_=1.0, rmax=None):
    """접어 넘긴 깃. prof: [(각마다의 높이 함수, 목에서 띄우는 거리 또는 (반지름) 함수)] 안쪽 아래 → 접힌 꼭대기 → 바깥 깃 끝. 각은 정면 0, a0..360-a0"""
    S = S or Surface(sk); a = np.radians(np.linspace(a0, 360 - a0, n)); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); back = (1 - np.cos(a)) / 2; rows = []
    for y, o in prof:
        yy = np.broadcast_to(A(y(back), float), n); q = S.around(a, yy, c, r); R = np.hypot(q[:, 0] - c[0], q[:, 2] - c[1]); R = ndi.gaussian_filter1d(R, smooth_, mode='nearest') + np.broadcast_to(A(o(back) if callable(o) else o, float), n); R = np.minimum(R, rmax(back)) if rmax else R; rows.append(np.stack([c[0] + R * d[:, 0], yy, c[1] + R * d[:, 2]], 1))
    m = shell(np.stack(rows), th); return dress(orient(m), sk)
def grips(ch, b, palm=.030, at=.80):
    """손아귀의 뼈 x_grip_l·x_grip_r. +Y로 무기가 뻗는다"""
    P = b.P
    for s, sd in ((1, '_l'), (-1, '_r')):
        h_, k = P['hand' + sd], P['middle_01' + sd]; ix, pk = P['index_01' + sd], P['pinky_01' + sd]; d = norm(k - h_); side = norm((ix - pk) - d * ((ix - pk) @ d)); pa = norm(np.cross(d, side)) * s; pa = pa * (-1 if pa[1] > 0 else 1); ch.rig.aim('x_grip' + sd, 'hand' + sd, lerp(h_, k, at) + pa * palm, side, -pa)
def hands(ch, sk, b, paint, n=620, x0=-.010, name='hand', off=0.0, dens=1.0, side=None):
    """맨손 (손목에서 손끝까지)"""
    xH = b.P['hand_l'][0]
    for s, sd in ((1, '_l'), (-1, '_r')):
        if side and sd != side: continue
        m = wear(sk, lambda m: m.v[:, 0] * s - (xH + x0), off=off, it=1 if off else 0, dmin=off * .6); m = deci(take(m, np.arange(len(m.f))), n); ch.add(name + sd, dress(m, sk), paint, dens=dens, fix=False)
def cap_to(ring, c, d):
    """고리를 막는 부채. 겉이 d 쪽을 본다"""
    m = fan(A(ring, float), A(c, float)); return m.flip() if (m.normals().mean(0) @ A(d, float)) < 0 else m
