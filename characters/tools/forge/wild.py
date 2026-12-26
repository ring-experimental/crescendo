"""산왕의 바위·이끼·뿌리"""
from garment import *
from hair import lock
def boulder(c, r, R=None, seed=0, n=20, flat=.0, bevel=.10):
    """모난 바위: 타원면에 흩은 점의 볼록 껍질. 모서리는 조금 깎는다"""
    from scipy.spatial import ConvexHull
    q = hash01('boulder', seed); i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = math.pi * (1 + 5 ** .5) * i; P = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); P = norm(P + (q.rand(n, 3) - .5) * .55) * (.86 + .22 * q.rand(n))[:, None]
    if flat: P[:, 2] = np.minimum(P[:, 2], 1 - flat)
    H = ConvexHull(P); eq = H.equations
    # 모서리 깎기: 꼭짓점마다 각 면의 가운데 쪽으로 조금 들여 다시 껍질을 씌운다
    if bevel:
        V = []
        for s in H.simplices: g = P[s].mean(0); V += [P[k] + (g - P[k]) * bevel for k in s]
        P = A(V); H = ConvexHull(P)
    f = H.simplices.copy(); a, b, d = P[f[:, 0]], P[f[:, 1]], P[f[:, 2]]; w = (np.cross(b - a, d - a) * H.equations[:, :3]).sum(1) < 0; f[w] = f[w][:, ::-1]; u, inv = np.unique(f, return_inverse=True); v = P[u] * A(r, float); v = v @ (np.eye(3) if R is None else A(R)).T + A(c, float); f = inv.reshape(f.shape); m = Mesh(v, np.c_[f, f[:, 2]]); return orient(m)
def slabs(S, spots, seed=0, th=.5, out=.35):
    """겉면에 돋은 납작한 바위들. spots: [(자리, 크기, 돌린 각)] 자리는 겉면 근처의 점"""
    L = []; P = A([s[0] for s in spots], float); Q, N = S.near(P); N = S.nrm(Q, 24)
    for i, (s, q, n) in enumerate(zip(spots, Q, N)):
        r = s[1]; r = (r, r * .8, r * th) if np.isscalar(r) else r; a = math.radians(s[2]) if len(s) > 2 else 0; u = A((0, 1., 0)) - n * n[1]; u = norm(u if np.linalg.norm(u) > .1 else np.cross(n, (1., 0, 0))); x = np.cross(u, n); R = np.stack([x * math.cos(a) + u * math.sin(a), u * math.cos(a) - x * math.sin(a), n], 1); L.append(boulder(q + n * r[2] * out, r, R, (seed, i), n=16 + i % 5, flat=.25))
    return join(L)
def cushion(S, spots, h=.03, k=.05, seed=0, lift=.3):
    """이끼 방석: 겉면에 얹힌 납작한 덩어리들을 하나로 녹인다. spots: [(자리, 반지름)]"""
    P = A([s[0] for s in spots], float); r = A([s[1] for s in spots], float); Q, _ = S.near(P); N = S.nrm(Q, 24); C = Q + N * (r * lift)[:, None]; R = [basis(n) if False else np.stack([norm(np.cross(n, (.3, .9, .2))), np.cross(n, norm(np.cross(n, (.3, .9, .2)))), n], 1) for n in N]
    def f(p):
        d = None
        for c, x, q in zip(C, r, R): e = sd_ell(p, c, (x, x, x * .55), q); d = e if d is None else smin(d, e, k)
        w = np.sin(p[:, 0] * 41 + p[:, 1] * 17) * np.sin(p[:, 1] * 37 + p[:, 2] * 23) * np.sin(p[:, 2] * 43 + p[:, 0] * 11); return d - w * .012 * (h / .03)
    lo, hi = (C - r[:, None] * 1.3).min(0) - .02, (C + r[:, None] * 1.3).max(0) + .02; return sdf_mesh(f, lo, hi, h, relax=2, project=3)
def root(P, r, n=12, seed=0, m=7, wob=.25, knots=.18, tip=True):
    """비틀린 나무뿌리 한 가닥: 마디가 불거지고 끝이 가늘다"""
    q = hash01('root', seed); C = spline(P, n); L = np.linalg.norm(np.diff(C, axis=0), axis=1).sum(); t = np.linspace(0, 1, n); T, X, Y = frames(C); a = q.rand(4) * TAU; s = np.interp(t, np.linspace(0, 1, np.size(r)), np.atleast_1d(r)); amp = s * wob * smooth(0, .15, t); C = C + X * (np.sin(t * 9 + a[0]) * amp)[:, None] + Y * (np.sin(t * 11 + a[1]) * amp)[:, None]; k = 1 + knots * np.sin(t * 21 + a[2]) * np.sin(t * 13 + a[3]); sec = ellipse(m) * (1 + .16 * np.cos(np.arange(m) / m * TAU * 3 + a[0]))[:, None]; return orient(sweep(C, s * k, s * k * .92, sec=sec, twist=np.linspace(0, 2.2, n), cap=(True, not tip)))
def beard_of_moss(P, w, l, n=9, seed=0, out=(0, 0, 1), down=(0, -1, 0)):
    """늘어진 이끼 수염: 뿌리 줄 P를 따라 끝이 가는 다발"""
    r = hash01('moss', seed); q = spline(P, 40) if len(P) > 2 else A(P, float); L = []
    for i in range(n):
        t = (i + .5) / n; a = q[int(t * (len(q) - 1))]; ln = np.interp(t, np.linspace(0, 1, np.size(l)), np.atleast_1d(l)) * (.8 + .4 * r.rand()); d = norm(A(down, float) + (r.rand(3) - .5) * .30); o = A(out, float); p = np.stack([a - d * .02, a + d * ln * .35 + o * ln * (.10 + .08 * r.rand()), a + d * ln * .72 + o * ln * (.07 + .06 * r.rand()), a + d * ln]); L.append(lock(p, w * (.8 + .5 * r.rand()), w * (.42 + .2 * r.rand()), a - o * .5, n=8, m=6, root=.7, peak=.35))
    return join(L)
