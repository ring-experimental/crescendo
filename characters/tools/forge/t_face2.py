"""설정화의 머리와 나란히 놓고 얼굴 모양을 맞춘다"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from garment import *
I = cv2.imread(ART + 'hero_head.png'); k = 2720 / 2576
F = cv2.resize(I[int(270*k):int(1010*k), int(60*k):int(660*k)], (600, 740)); S = cv2.resize(I[int(270*k):int(1010*k), int(700*k):int(1300*k)], (600, 740))
# 설정화: 눈 y 640, 턱 912 → 자른 그림에서 370, 642
VAR = {
 'a': {},
 'b': {'eyes/eye-scale-incr': .5, 'head/head-age-decr': .5, 'nose/nose-scale-horiz-decr': .35, 'nose/nose-hump-incr': .25, 'chin/chin-width-incr': .2, 'mouth/mouth-scale-horiz-incr': .15, 'chin/chin-prominent-incr': .25, 'cheek/cheek-volume-decr': .3, 'cheek/cheek-bones-incr': .3, 'neck/neck-scale-horiz-decr': .2, 'ears/ear-scale-decr': .3},
}
rows = []
for name, T in VAR.items():
    reset(); h = BD.Human(gender=1, age=.40, muscle=.52, weight=.40, height=.5, proportions=.9, race='caucasian', targets=T); b = h.pose(height=1.78, scale={'Head': (1.05, 1.05)}); sk = skin(b)
    hd = subdiv(take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > 1.40).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .2).all(1))[0])); ey = join([skin(b, 'helper-l-eye'), skin(b, 'helper-r-eye')]); v = hd.v
    fr = v[(np.abs(v[:, 0]) < .003) & (v[:, 2] > .1)]; q = fr[(fr[:, 1] < 1.60) & (fr[:, 2] > .145)]; chin = q[np.argmin(q[:, 1])]; eye = ey.v[:, 1].mean(); print(name, '눈', eye.round(4), '턱', chin.round(4), '눈-턱', (eye - chin[1]).round(4), '눈 사이', ey.v[:, 0].max().round(4), '정수리', v[:, 1].max().round(4))
    to_obj('head', hd, '#e8b894'); to_obj('eye', ey, '#5a6470'); u = 272 / (eye - chin[1]); cy = eye - (370 - 370) / u; shot(WORK + 'shots/tmp.png', [0, -90], at=(0, eye, .045), size=740 / u, w=600, h=740, cavity=False, outline=False, light='STUDIO'); M = cv2.imread(WORK + 'shots/tmp.png'); M0, M1 = M[:, :600], M[:, 600:]
    rows.append(np.concatenate([M0, F, M1, S], 1))
R = np.concatenate(rows, 0)
for y in range(len(rows)):
    for a in (370, 642): R[y * 740 + a, ::3] = (0, 255, 0)
cv2.imwrite(WORK + 'shots/face2.png', R)
