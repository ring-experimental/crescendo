"""머리카락 다발"""
from garment import *

class Scalp:
    """머리 둘레의 방향 (θ: 정면 0, 왼쪽 +90, 뒤 180. φ: 위로) → 두피 위의 점"""
    def __init__(s, S, c, r=.3): s.S, s.c, s.r = S, A(c, float), r; s.memo = {}
    def dir(s, th, ph): t, p = math.radians(th), math.radians(ph); return A([math.sin(t) * math.cos(p), math.sin(p), math.cos(t) * math.cos(p)])
    def at(s, th, ph, off=0.0):
        k = (round(th, 2), round(ph, 2))
        if k not in s.memo: d = s.dir(th, ph); s.memo[k] = s.S.cast(s.c + d * s.r, -d, s.r)
        return s.memo[k] + s.dir(th, ph) * off
    def path(s, pts):
        """(θ, φ, 띄움) 또는 세계 좌표 ('p', x, y, z) 점들"""
        return A([A(p[1:], float) if p[0] == 'p' else s.at(*p) for p in pts])

def lock(P, w, th=None, c=(0, 1.62, 0), n=10, peak=.35, root=.55, sharp=1.1, cone=1.5, ridge=.18, out=None, roll=0.0, m=7, belly=-.30, up=None):
    """한 다발: 두상을 감싸듯 휜 납작한 단면이 끝으로 갈수록 붓끝처럼 좁아진다. attr: hv 뿌리→끝, hu 가로, id"""
    P = spline(P, n); t = np.linspace(0, 1, n); th = w * .36 if th is None else th; s = clamp((t - peak) / (1 - peak)); a = np.where(t < peak, lerp(root, 1.0, smooth(0, peak, t)), (1 - s ** cone) ** sharp); a[-1] = 0; T = norm(np.gradient(P, axis=0))
    Y = norm(P - A(c)) if out is None else np.broadcast_to(norm(out), P.shape); Y = norm(Y - T * (Y * T).sum(1, keepdims=True)); X = np.cross(Y, T); r = np.broadcast_to(roll, n); q, z = np.cos(r)[:, None], np.sin(r)[:, None]; X, Y = X * q + Y * z, Y * q - X * z
    W, H = a * w, a ** .85 * th; u = np.linspace(-1, 1, m); top = np.stack([u + ridge * (1 - u * u), (1 - np.abs(u) ** 1.8) * .92], 1); ui = A((.5, -.5)); bot = np.stack([ui, belly * np.ones(2)], 1); sec = np.vstack([top, bot]); Q = P[:, None] + X[:, None] * (sec[None, :, :1] * W[:, None, None]) + Y[:, None] * (sec[None, :, 1:] * H[:, None, None]); g = grid(Q, closed_u=True)
    g.attr['hv'] = np.repeat(t, len(sec)); g.attr['hu'] = np.tile(sec[:, 0], n); g.attr['id'] = np.full(len(g.v), hash01(round(float(P.sum()), 5), w).rand()); g = weld(g, 1e-6); g.path = P; return g
