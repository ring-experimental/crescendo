/**
 * 날개를 접고 펴고 치기 (흑조 오딜, 발키리). springs.js와 짝이다: 뼈를 직접 돌리지 않고 스프링의 "쉬는 모양"을 돌리므로 깃 끝이 저절로 뒤따라온다.
 *
 *   const wings = new Wings(model, springs);        // springs: 같은 모델의 Springs. 날개가 없으면 아무 일도 하지 않는다
 *   wings.pose(open, lift); springs.update(dt, wind);   // 프레임마다, 스프링보다 먼저
 *
 *   open: -1 등 뒤로 접기 · 0 만들어진 모양 · 1 활짝 펴기,  lift: 어깨에서 위(+)·아래(-)로 드는 각도(rad, 대략 -0.6..0.7)
 *   한 번 치기: wings.pose(1, Math.cos(phase * 2π) * 0.55)   — phase 0에서 가장 높고 0.5에서 가장 낮다
 */
import * as THREE from 'three';

const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), a = new THREE.Quaternion(), b = new THREE.Quaternion(), m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3();
/** 마디마다: 펼 때 z로 도는 각(바깥·위로), 펼 때 y로 도는 각(옆으로), 접을 때의 z·y, 들 때 나눠 갖는 몫 */
const GAIN = [[0.10, 0.45, -0.10, -0.30, 0.62], [0.05, 0.20, -0.12, -0.16, 0.38], [0.95, 0.10, -0.22, -0.10, 0.16], [0.42, 0.05, -0.06, -0.04, 0.12]];

export class Wings {
  constructor(model, springs) {
    let sk = null; model.traverse((o) => { if (o.isSkinnedMesh) sk ??= o.skeleton; });
    const bind = (n) => { const i = sk?.bones.findIndex((x) => x.name === n) ?? -1; if (i < 0) return null; const q = new THREE.Quaternion(); m.copy(sk.boneInverses[i]).invert().decompose(p, q, s); return q; };
    this.sides = [['l', 1], ['r', -1]].flatMap(([k, sign]) => {
      const c = springs.chains.find((c) => c.d.nodes[0] === `x_wing_${k}_01`); if (!c) return [];
      // 부모의 기준 회전: 모델의 축(위·앞)으로 말한 회전을 뼈의 회전으로 옮길 때 쓴다
      return [{ sign, nodes: c.nodes.map((n) => ({ n, rest: n.q.clone(), par: bind(n.o.parent.name) ?? new THREE.Quaternion() })) }];
    });
  }
  pose(open = 0, lift = 0) {
    const o = Math.max(open, 0), f = Math.max(-open, 0);
    for (const { sign, nodes } of this.sides) nodes.forEach(({ n, rest, par }, i) => {
      const g = GAIN[Math.min(i, 3)];
      a.setFromAxisAngle(Z, sign * (g[0] * o + g[2] * f + g[4] * lift)).multiply(b.setFromAxisAngle(Y, -sign * (g[1] * o + g[3] * f)));
      n.q.copy(b.copy(par).invert()).multiply(a).multiply(par).multiply(rest);
    });
  }
}
