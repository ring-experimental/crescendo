"""설정화의 윤곽을 잰다: python measure.py <그림> <u> <by> 이름:cx ... → 높이마다 (왼쪽, 오른쪽) m"""
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../..').replace('\\', '/'); sys.path.append(ROOT + '/work/pylib')
import numpy as np, cv2
F4 = np.float32; ART = ROOT + '/art-src/'; clamp = lambda x, a=0., b=1.: np.clip(x, a, b)
src = open(HERE + '/char.py', encoding='utf8').read()
for f in ('load_art', 'fig_mask', 'runs'): exec(re.search(r'^def %s\(.*?(?=^def |^class )' % f, src, re.S | re.M).group(0))
art, u, by = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]); I = load_art(art); M = fig_mask(I); H, W = M.shape; cs = [(q.split(':')[0], float(q.split(':')[1])) for q in sys.argv[4:]]; xs = sorted(c for _, c in cs)
print('그림', I.shape)
for n, cx in cs:
    i = xs.index(cx); a = 0 if not i else int((xs[i - 1] + cx) / 2); b = W if i == len(xs) - 1 else int((xs[i + 1] + cx) / 2); ys = np.nonzero(M[:, a:b].any(1))[0]; print('==', n, 'cx', cx, '위 %.3f 아래 %.3f' % ((by - ys[0]) / u, (by - ys[-1]) / u), 'px', ys[0], ys[-1])
    for y in np.arange(round((by - ys[0]) / u, 2), float(os.environ.get('LO', 0)), -float(os.environ.get('STEP', .05))):
        r = M[int(by - y * u), a:b]; p, q = runs(r, 4); print('  %.2f' % y, ' '.join('[%+.3f %+.3f]' % ((a + s - cx) / u, (a + e - cx) / u) for s, e in zip(p, q)))
