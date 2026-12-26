"""갑옷 조각을 짓는 도구: 팔을 두르는 관과 판, 자세를 되돌리는 셈"""
from garment import *
import rig as RG

def _call(f, d, i):
    """dx·bump 함수는 (각) 또는 (각, 줄)을 받는다"""
    if f is None: return 0
    try: return f(d, i)
    except TypeError: return f(d)
def arm_rows(F, xs, rr, an, dx=None, bump=None):
    """T자 자세의 왼팔(+X)을 두르는 점 격자. F(x): 축 위의 점, rr: 줄마다 (위아래 반지름, 앞뒤 반지름), an: 각(도) — 0 위, 90 앞, 180 아래, 270 뒤"""
    a = np.radians(an); R = []
    for i, (x, (ru, rv)) in enumerate(zip(xs, rr)):
        c = F(x); b = _call(bump, an, i); R.append(np.stack([c[0] + _call(dx, an, i) + 0 * a, c[1] + np.cos(a) * (ru + b), c[2] + np.sin(a) * (rv + b)], 1))
    return np.stack(R)
def shell_out(G, th=.006, c=None, d=None, closed_u=False, lip=None):
    """겉이 점 c의 바깥(또는 방향 d)을 보는 판. lip을 주면 안쪽 면은 가장자리에서 그만큼만 남긴다"""
    G = A(G, float); N = grid_normals(G, closed_u); s = (N * A(d, float)).sum() if d is not None else (N * (G - A(c if c is not None else G.mean((0, 1)), float))).sum()
    if s < 0: G = G[:, ::-1]
    m = shell(G, th, closed_u=closed_u)
    if lip is not None: k = (m.attr['back'][m.f] > .9).all(1) & (m.attr['ed'][m.f] > lip).any(1) if 'back' in m.attr else np.zeros(len(m.f), bool); m = take(m, np.nonzero(~k)[0])
    return m
def arm_tube(F, xs, rr, nu=20, th=.006, dx=None, bump=None, lip=.010):
    G = arm_rows(F, xs, rr, np.arange(nu) * 360 / nu, dx, bump); return shell_out(G, th, c=F(float(np.mean(xs))), closed_u=True, lip=lip)
def arm_plate(F, xs, rr, a0, a1, nu=11, th=.006, dx=None, bump=None, lip=.010):
    G = arm_rows(F, xs, rr, np.linspace(a0, a1, nu), dx, bump); return shell_out(G, th, c=F(float(np.mean(xs))), lip=lip)
def shell_inside(G, th):
    """점 격자의 안쪽 겉면 (안을 보는 한 겹)"""
    c = G.mean((0, 1)); P = G.copy(); d = P - A((c[0], 0, c[2])); d[..., 1] = 0; P -= norm(d) * th; m = grid(P, closed_u=True); m = Mesh(m.v, m.f); n = m.normals(); s = (n * (m.v - A(c, float)) * A((1, 0, 1))).sum(); return m.flip() if s > 0 else m
def unpose(m, W, rig):
    """자세 W에서 지은 메시(무게가 정해진)를 기준 자세로 되돌린다"""
    n = len(m.v); M = np.zeros((n, 3, 3)); t = np.zeros((n, 3)); tot = sum(m.w.values())
    for k, w in m.w.items(): D, q = W[k]; w = w / tot; M += w[:, None, None] * D; t += w[:, None] * (q - D @ rig.P[k])
    r = m.copy(); r.v = np.linalg.solve(M, (m.v - t)[..., None])[..., 0]; r.n = None; return r
