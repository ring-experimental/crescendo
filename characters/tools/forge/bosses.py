"""수호자 넷의 몸 (MakeHuman CC0 바탕, 뼈마다 길이와 굵기를 바꾼다). 짓는 크기는 사람 크기이고, 마지막에 ch.scale로 키운다"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from garment import *
WHO = {   # h: 몸을 짓는 키, K: 마지막 배율
    'boss_troll': dict(h=2.36, K=2.5, human=dict(gender=1, age=.65, muscle=1.0, weight=.95, height=.5, proportions=.1), face={}, scale={'pelvis': (1.05, 1.16, 1.45), 'spine_01': (1.10, 1.20, 1.85), 'spine_02': (1.08, 1.24, 1.75), 'spine_03': (1.00, 1.28, 1.40), 'clavicle': (1.60, 1.1), 'neck_01': (.55, 1.15, 1.15), 'Head': (1.15, 1.25), 'upperarm': (1.07, 1.34), 'lowerarm': (.99, 1.42), 'hand': (1.23, 1.68), 'thigh': (.69, .92, 1.06), 'calf': (.595, 1.24), 'foot': (.96, 1.58)}, shift={'thigh': (.012, 0, .03), 'calf': (0, 0, .040), 'foot': (0, 0, -.040), 'spine_01': (0, 0, -.035), 'spine_02': (0, 0, -.03), 'spine_03': (0, 0, -.03), 'neck_01': (0, .02, .09), 'Head': (0, -.02, .10), 'upperarm': (.02, -.03, -.03)}),
    'boss_odile': dict(h=1.78, K=2.3 / 1.78, human=dict(gender=0, age=.47, muscle=.50, weight=.30, height=.6, proportions=.95, cup=.30, firm=.8), face={'head/head-oval': .5, 'neck/neck-scale-horiz-decr': .5, 'neck/neck-scale-vert-incr': .4}, scale={'Head': (1.127, 1.06, 1.02), 'neck_01': (.937, .92), 'spine_01': (1.0, .90, 1.05), 'spine_02': (1.0, .95, 1.03), 'upperarm': (1.08, .92), 'lowerarm': (1.07, .92), 'thigh': (1.04, .94), 'calf': (1.05, .95)}, shift={}),
    'boss_valkyrie': dict(h=1.80, K=2.6 / 1.80, human=dict(gender=0, age=.50, muscle=.68, weight=.48, height=.6, proportions=.85, cup=.45, firm=.8), face={'head/head-oval': .5, 'cheek/cheek-bones-incr': .3, 'expression/units/caucasian/eye-left-closure': 1, 'expression/units/caucasian/eye-right-closure': 1}, scale={'Head': (1.0, 1.0), 'clavicle': (1.10, 1.0), 'thigh': (1.03, 1.0), 'calf': (1.03, 1.0)}, shift={'Head': (0, 0, -.016)}),
    'boss_silence': dict(h=1.90, K=4.2 / 1.90, human=dict(gender=1, age=.6, muscle=.40, weight=.12, height=.7, proportions=.8), face={}, scale={'Head': (.90, .88), 'clavicle': (.95, .90), 'upperarm': (1.09, .74), 'lowerarm': (1.10, .72), 'hand': (1.18, .90), 'spine_01': (1.0, .82, .90), 'spine_02': (1.0, .84, 1.02), 'spine_03': (1.0, .92, 1.12), 'pelvis': (1.0, .86), 'thigh': (1.06, .82, .90), 'calf': (1.06, .82, .92)}, shift={'pelvis': (0, 0, .010), 'spine_02': (0, 0, -.014), 'clavicle': (0, -.006, -.018), 'spine_03': (0, 0, -.026), 'upperarm': (0, -.010, 0)}),
}
def human(id, sole=.014, morphs=None):
    w = WHO[id]; return BD.Human(race='caucasian', targets=w['face'], **w['human']).pose(height=w['h'] - .02, sole=sole, scale=w['scale'], shift=w['shift'], morphs=morphs)
if __name__ == '__main__':
    ims = []
    for id in (sys.argv[sys.argv.index('--') + 1:] or list(WHO)):
        reset(); b = human(id); sk = skin(b); to_obj('b', Mesh(sk.v, sk.f), '#b9a9b0'); p = WORK + 'shots/tmp_boss.png'; h = sk.v[:, 1].max(); shot(p, [0, 90, 180], at=(0, h * .5, 0), size=h * 1.12, w=330, h=430, cavity=False, outline=False); ims.append(cv2.imread(p)); P = b.P
        print(id, '정수리 %.3f 목 %.3f 어깨 %.3f/%.3f 골반 %.3f 무릎 %.3f 손목 %.3f 손끝 %.3f' % (h, P['neck_01'][1], P['upperarm_l'][0], P['upperarm_l'][1], P['pelvis'][1], P['calf_l'][1], P['hand_l'][0], sk.v[:, 0].max()))
    cv2.imwrite(WORK + 'shots/bosses.png', np.concatenate(ims, 1))
