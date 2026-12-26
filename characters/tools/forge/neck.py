"""귀 아래 목 옆과 목덜미 다듬기

그림을 옮겨 칠할 때 머리카락 끝과 옷깃의 색이 목 살갗에 톱니 모양으로 묻는다. 그런 자리를 걷어내고, 가까운 옆목의 살빛을 이어 칠한다.
  clean(Q, N, c, AO, wt, y0, z1, top) → 새 색.  y0: 입 높이, z1: 이보다 뒤만 고친다, top: 이 높이(입에서부터)까지 고친다
옷 속에 가려진 어깨는 그대로 둔다. 먼 모델에서 옷을 뚫고 비쳐도 옷 색으로 보이게 칠해 둔 자리다.
"""
import numpy as np
from scipy.spatial import cKDTree
LUM = np.array([.2126, .7152, .0722])


def ease(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def hue(c):
    M, m = c.max(1), c.min(1); d = np.maximum(M - m, 1e-6)
    h = np.where(M == c[:, 0], ((c[:, 1] - c[:, 2]) / d) % 6, np.where(M == c[:, 1], (c[:, 2] - c[:, 0]) / d + 2, (c[:, 0] - c[:, 1]) / d + 4)) * 60
    return h, (M - m) / np.maximum(M, 1e-6)


def shade(ao, lo): return lo + (1 - lo) * ease(.10, .80, ao)


def clean(Q, N, c, AO, wt, y0, z1=.012, top=(.004, .022), lo=.80, sig=.008, rim=.015, lit=.25, log=print):
    x, y, z = np.abs(Q[:, 0]), Q[:, 1] - y0, Q[:, 2]; lum = c @ LUM; h, s = hue(c)
    R = ease(z1 + .012, z1 - .008, z) * ease(top[1], top[0], y) * ease(-.125, -.10, y)
    k = np.nonzero(R > .002)[0]; o = k[(AO[k] > lit) & (y[k] > -.085)]                                  # 밖에 드러난 자리와 거기서 rim 안쪽까지만
    if len(o): R[k] *= ease(rim, rim * .55, cKDTree(Q[o]).query(Q[k], distance_upper_bound=rim * 1.5)[0])
    # 살빛의 기준은 볼에서 잡는다. 수염과 머리에 섞이지 않는다
    k = (wt > .3) & (y > .022) & (y < .050) & (x > .030) & (x < .062) & (z > .05) & (N[:, 2] > .3); rf = np.median(c[k], 0); (hr,), (sr,) = hue(rf[None]); lr = rf @ LUM
    dh = (h - hr + 180) % 360 - 180; t = np.log(np.maximum(lum, 1e-3) / lr); like = (wt > .10) * np.exp(-(dh / 11) ** 2 - ((s - sr) / .15) ** 2) * ease(-.62, -.40, t) * ease(.45, .25, t)
    A = np.nonzero((like > .60) & (y > -.075) & (y < .030) & (z < z1 + .030) & (N[:, 2] < .7))[0]; G = np.nonzero(R > .002)[0]; r = np.random.default_rng(1)
    if len(A) < 200 or not len(G): (log or print)('목덜미: 살빛 자리가 모자라 그대로 둔다', len(A)); return (c, R) if log is None else c
    A = r.choice(A, min(len(A), 12000), replace=False)
    P = r.choice(len(G), min(len(G), 9000), replace=False)                    # 성긴 점에서 셈하고 텍셀로 옮긴다
    d, j = cKDTree(Q[A]).query(Q[G[P]], k=min(160, len(A))); w = np.exp(-(d / np.maximum(sig, d[:, 30:31] * .9)) ** 2 / 2) + 1e-9; w /= w.sum(1)[:, None]
    F = (c[A][j] * w[..., None]).sum(1); fa = (shade(AO[A], lo)[j] * w).sum(1)
    d, j = cKDTree(Q[G[P]]).query(Q[G], k=min(60, len(P))); w = np.exp(-(d / .006) ** 2 / 2) + 1e-9; w /= w.sum(1)[:, None]
    F = (F[j] * w[..., None]).sum(1); fa = (fa[j] * w).sum(1); L = (like[G[P]][j] * w).sum(1)
    a = np.minimum(shade(AO[G], lo) / fa, 1.06)[:, None] ** np.array([.85, 1.10, 1.25]); keep = (ease(.62, .86, L) * ease(.35, .70, like[G]))[:, None]
    new = np.clip(F * a, 0, 1) * (1 - keep) + c[G] * keep; o = c.copy(); o[G] = c[G] * (1 - R[G, None]) + new * R[G, None]
    (log or print)('목덜미: 볼 %s, 본뜬 자리 %d, 고친 자리 %d, 남긴 비율 %.2f' % (np.round(rf, 2), len(A), len(G), float((keep[:, 0] * R[G]).sum() / R[G].sum()))); s_ = R; return (o, s_) if log is None else o
