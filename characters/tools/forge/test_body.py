import sys, os; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import time; t0 = time.time()
from kit import *; from scene import *; import body
reset()
h = body.Human(gender=1, age=.46, muscle=.55, weight=.42, proportions=.8); b = h.pose(1.78)
f, uv = b.F['body']; m = Mesh(b.V, f, uv); to_obj('body', m, '#c8a890')
for k in ('helper-l-eye', 'helper-r-eye'): to_obj(k, Mesh(b.V, b.F[k][0]), '#ffffff')
for n in body.SK.names:
    if n in ('root',): continue
    B = b.R[n]; to_obj('j' + n, sweep([b.P[n], b.P[n] + B[:, 1] * .03], .004, n=6), '#e04040')
O = body.ROOT + '/work/shots/'; os.makedirs(O, exist_ok=True)
shot(O + 'body_t.png', [0, 90, 180], at=(0, .9, 0), size=1.95, w=900, h=900)
print('키', b.height, '어깨', b.P['upperarm_l'], '손목', b.P['hand_l'], '골반', b.P['pelvis'], '규격 골반', body.SK.P['pelvis'], '초', time.time() - t0)
for n in ('pelvis', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'neck_01', 'Head'): print(n, np.round(b.P[n], 3), np.round(body.SK.P[n], 3))
