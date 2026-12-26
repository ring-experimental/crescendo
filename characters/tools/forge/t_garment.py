import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from garment import *
import scene as SC
t0 = time.time()
SC.reset()
h = BD.Human(gender=1, age=.46, muscle=.55, weight=.42, height=.5, proportions=.8, race='caucasian')
b = h.pose(height=1.78, scale={'Head': (1.05, 1.05)}); sk = skin(b); P = b.P
print('skin', len(sk.v), len(sk.f), time.time() - t0)
X = lambda v: np.abs(v[:, 0])
# 웃옷
def coat_cut(v):
    x, y, z = X(v), v[:, 1], v[:, 2]; arm = lin(.17, .24, x)
    hem = y - 1.035; front = np.where(z > .0, x - np.interp(y, [1.0, 1.05, 1.16, 1.30, 1.42, 1.5], [.085, .078, .070, .088, .082, .070]), 1.0); neck = 1.0 - 0 * x
    neck = np.where(x < .16, 1.500 - .10 * lin(0, .16, x) * 0 - y + .02 * (z < 0), 1.0)
    wrist = .690 - x
    return np.minimum(np.minimum(np.where(arm > 0, 1.0, np.minimum(hem, front)), neck), wrist)
coat = wear(sk, coat_cut, off=lambda v: .016 + .012 * lin(.25, .45, X(v)) * lin(.72, .6, X(v)) + .008 * lin(1.25, 1.05, v[:, 1]) * (X(v) < .2), it=14)
print('coat', len(coat.v), time.time() - t0)
coat = thicken(coat, .005, .05)
vest = wear(sk, lambda v: np.minimum(np.minimum(v[:, 1] - 1.0 + .35 * np.maximum(X(v), 0) * (v[:, 2] > 0), np.minimum(1.47 - v[:, 1], .19 - X(v))), np.where((v[:, 2] > 0) & (v[:, 1] > 1.24), X(v) - np.interp(v[:, 1], [1.24, 1.44], [0, .07]), 1.0)), off=.008, it=16)
vest = thicken(vest, .003, .03)
tr = wear(sk, lambda v: np.minimum(1.03 - v[:, 1], v[:, 1] - .36), off=lambda v: .010 + .008 * lin(.95, .7, v[:, 1]), it=16)
print('cloth', time.time() - t0)
# 장화: 발을 한 덩어리로
ft = take(sk, np.nonzero((sk.v[sk.f][:, :, 1] < .50).all(1) & (sk.v[sk.f][:, 0, 0] > 0))[0])
print('foot', ft.v.min(0), ft.v.max(0))
F = Field.from_mesh(ft, h=.004, pad=.03, blur=.006); bt = F.mesh(iso=.008); bt = clip(bt, .43 - bt.v[:, 1])
print('boot', len(bt.v), time.time() - t0)
for n, m, c in (('body', sk, '#e0b090'), ('coat', coat, '#2a3a5c'), ('vest', vest, '#e8dcc0'), ('trousers', tr, '#4a4038'), ('boot', bt, '#6a4530')): SC.to_obj(n, m, c)
SC.shot(BD.ROOT + '/work/shots/g1.png', [0, 45, 90, 180], at=(0, .9, 0), size=1.9, w=640, h=760)
SC.shot(BD.ROOT + '/work/shots/g2.png', [0, 50, 180], at=(0.1, 1.25, 0), size=.75, w=800, h=760)
print('done', time.time() - t0)
