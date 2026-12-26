import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from garment import *
reset()
T = {}
for a in (sys.argv[sys.argv.index('--') + 1:]):
    k, v = a.split('='); T[k] = float(v)
h = BD.Human(gender=1, age=.42, muscle=.52, weight=.42, height=.5, proportions=.8, race='caucasian', targets=T)
b = h.pose(height=1.78, scale={'Head': (1.05, 1.05)}); sk = skin(b)
hd = take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > 1.40).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .2).all(1))[0]); hd = subdiv(hd)
ey = join([skin(b, 'helper-l-eye'), skin(b, 'helper-r-eye')])
v = hd.v; mid = np.abs(v[:, 0]) < .004; fr = v[mid & (v[:, 2] > 0)]; print('눈', ey.v.mean(0), ey.v.min(0), ey.v.max(0)); print('위', v[:, 1].max(), '코끝', fr[np.argmax(fr[:, 2])])
low = fr[(fr[:, 1] > 1.50) & (fr[:, 1] < 1.60)]; print('턱 언저리', low[np.argsort(low[:, 1])][::6].round(3).tolist()); print('폭', np.abs(v[v[:, 1] > 1.58][:, 0]).max(), 'z', v[v[:, 1] > 1.58][:, 2].min(), v[:, 2].max())
to_obj('head', hd, '#e8b894'); to_obj('eye', ey, '#e8e8ee')
shot(WORK + 'shots/face.png', [0, 90, 180], at=(0, 1.64, .02), size=.42, w=640, h=640, cavity=False, outline=False)
