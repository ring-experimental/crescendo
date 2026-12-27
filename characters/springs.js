/**
 * 옷자락·스카프·머리카락·날개의 흔들림 (확인용 뷰어가 쓰고, 본 세션이 그대로 가져다 써도 된다).
 *
 *   const s = new Springs(gltf.scene, gltf.scene.userData.springs);   // GLB 장면 extras의 springs
 *   mixer.update(dt); model.updateMatrixWorld(true); s.update(dt, wind);
 *
 * springs의 한 줄: { nodes:[뼈 이름…], tip:마지막 마디 길이, stiffness, damping, gravity, wind, collide:[뼈…], radius, lead:허벅지, out, face }
 *   - 뼈의 +Y가 다음 마디를 본다. 마디마다 끝점을 세계 좌표에서 관성으로 움직이고, 쉬는 모양으로 되돌린다.
 *   - stiffness 0..1: 1초의 60분의 1마다 쉬는 자리로 돌아가는 비율, damping 0..1: 속도가 줄어드는 비율,
 *     gravity: 아래로 당기는 힘(1 = 실제 중력의 1/3쯤), wind: 바람을 타는 정도, radius: 몸 캡슐의 굵기(m)
 *   - lead: 사슬의 어미 뼈가 이 허벅지를 한쪽으로만 따른다. 다리가 뒤나 바깥으로 가면 옷이 함께 밀려나고, 앞이나 안쪽으로 가면 그대로 늘어져 있다.
 *     out은 바깥으로 따르는 비율(적지 않으면 1). 이런 사슬은 쉴 때의 거리보다 멀리 밀리지 않는다
 *   - face: 옷의 겉이 보는 쪽(어미 뼈의 축). 다리 안쪽에 낀 마디는 이쪽으로 빼낸다
 */
import * as THREE from 'three';

const STEP = 1 / 60;
const v = Array.from({ length: 10 }, () => new THREE.Vector3()), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), scl = new THREE.Vector3();
/** 몸 캡슐: 뼈 → 끝이 되는 뼈 */
const NEXT = { thigh_l: 'calf_l', thigh_r: 'calf_r', calf_l: 'foot_l', calf_r: 'foot_r', foot_l: 'ball_l', foot_r: 'ball_r', pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head', upperarm_l: 'lowerarm_l', upperarm_r: 'lowerarm_r', lowerarm_l: 'hand_l', lowerarm_r: 'hand_r' };

/** p에서 n 쪽으로 곧장 나아가 캡슐(c에서 d만큼 뻗은 축, 굵기 R)을 벗어나는 거리. 스치지 않으면 0 */
const leave = (p, n, c, d, R) => {
  const L = d.length() || 1e-6, mx = p.x - c.x, my = p.y - c.y, mz = p.z - c.z, nu = n.dot(d) / L, mu = (mx * d.x + my * d.y + mz * d.z) / L, mn = mx * n.x + my * n.y + mz * n.z, mm = mx * mx + my * my + mz * mz, A = 1 - nu * nu, B = mn - mu * nu; let s = nu > 0 ? L + 1 : -1;
  if (A > 1e-6) { const D = B * B - A * (mm - mu * mu - R * R); if (D < 0) return 0; const t = (-B + Math.sqrt(D)) / A; s = mu + t * nu; if (s >= 0 && s <= L) return t; }
  const k = s > L ? L : 0, b = mn - k * nu, D = b * b - (mm - 2 * k * mu + k * k - R * R); return D < 0 ? 0 : -b + Math.sqrt(D);
};
/** 허벅지 a→b를 따르는 뼈 o. q는 쉴 때의 회전, d0은 쉴 때 허벅지가 뻗은 쪽(인물의 축: x 왼쪽, y 위, z 앞), s는 바깥쪽의 부호 */
class Lead {
  constructor(o, a, b, root, out = 1) {
    root.updateWorldMatrix(true, true); Object.assign(this, { o, a, b, out, q: o.quaternion.clone(), d0: new THREE.Vector3(), s: root.worldToLocal(v[0].setFromMatrixPosition(a.matrixWorld)).x < 0 ? -1 : 1 });
    this.dir(this.d0); this.sag = Math.atan2(-this.d0.z, -this.d0.y); this.lat = Math.asin(this.d0.x * this.s);
  }
  /** 허벅지가 뻗은 쪽을 골반에 실린 인물의 축에서 본다 */
  dir(d) { this.o.parent.matrixWorld.decompose(v[0], q0, scl); return d.setFromMatrixPosition(this.b.matrixWorld).sub(v[0].setFromMatrixPosition(this.a.matrixWorld)).applyQuaternion(q0.multiply(this.q).invert()).normalize(); }
  update() {
    const d = this.dir(v[1]), g = Math.atan2(-d.z, -d.y) - this.sag, l = Math.asin(Math.max(-1, Math.min(1, d.x * this.s))) - this.lat, c = g < 0 ? Math.max(0, Math.cos(g)) ** 2 : 1, G = Math.max(0, g) + this.sag, W = Math.max(0, l) * c * this.out + this.lat;
    d.set(this.s * Math.sin(W), -Math.cos(W) * Math.cos(G), -Math.cos(W) * Math.sin(G)); this.o.quaternion.copy(this.q).multiply(q1.setFromUnitVectors(this.d0, d)); this.o.updateMatrix(); this.o.matrixWorld.multiplyMatrices(this.o.parent.matrixWorld, this.o.matrix);
  }
}
export class Springs {
  constructor(root, defs = []) {
    this.left = 0; this.fresh = true; this.t = 0; this.floor = -Infinity;
    const get = (n) => root.getObjectByName(n);
    this.chains = (defs ?? []).map((d) => {
      const o = d.nodes.map(get);
      if (o.some((x) => !x)) return null;
      const nodes = o.map((x, i) => ({ o: x, q: x.quaternion.clone(), len: i < o.length - 1 ? o[i + 1].position.length() : d.tip, axis: i < o.length - 1 ? o[i + 1].position.clone().normalize() : new THREE.Vector3(0, 1, 0), cur: new THREE.Vector3(), prev: new THREE.Vector3() }));
      const caps = (d.collide ?? []).map((n) => ({ a: get(n), b: get(NEXT[n] ?? n) })).filter((c) => c.a && c.b);
      return { d, nodes, caps, lead: d.lead && get(d.lead) ? new Lead(o[0].parent, get(d.lead), get(NEXT[d.lead]), root, d.out) : null };
    }).filter(Boolean);
    // 쉴 때 몸 캡슐마다의 거리. 그보다 멀리 밀지 않는다
    for (const { nodes, caps, lead } of this.chains) if (lead) {
      nodes[0].o.parent.matrixWorld.decompose(v[0], q0, scl);
      for (const n of nodes) { const p = n.o.localToWorld(v[1].copy(n.axis).multiplyScalar(n.len)); n.far = caps.map((c) => { const a = v[2].setFromMatrixPosition(c.a.matrixWorld), d = v[3].setFromMatrixPosition(c.b.matrixWorld).sub(a), q = v[4].copy(p).sub(a); return q.addScaledVector(d, -Math.min(1, Math.max(0, q.dot(d) / Math.max(d.lengthSq(), 1e-9)))).length() / scl.y; }); }
    }
  }
  reset() { this.fresh = true; }
  /** 쉬는 자세로 되돌린다 (스프링을 끌 때) */
  rest() { for (const c of this.chains) { for (const n of c.nodes) n.o.quaternion.copy(n.q); if (c.lead) c.lead.o.quaternion.copy(c.lead.q); } }
  update(dt, wind = 1) {
    this.left = Math.min(this.left + dt, STEP * 4); this.t += dt;
    let k = this.fresh ? 1 : 0;
    while (this.left >= STEP) { this.left -= STEP; k++; }
    const t = this.t, [head, rest, a, b, c, d, dir, face] = v;
    for (const ch of this.chains) {
      const { d: o, nodes, caps } = ch, par = nodes[0].o.parent; ch.lead?.update();
      par.matrixWorld.decompose(a, q0, scl);
      const S = scl.y; if (o.face) face.fromArray(o.face).applyQuaternion(q0);
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i], len = n.len * S;
        head.copy(n.o.position).applyMatrix4(n.o.parent.matrixWorld);
        q1.copy(q0).multiply(n.q); rest.copy(n.axis).applyQuaternion(q1);
        if (this.fresh || head.distanceToSquared(n.cur) > (len + 1.2 * S) ** 2) { n.cur.copy(head).addScaledVector(rest, len); n.prev.copy(n.cur); }
        for (let s = 0; s < k; s++) {
          a.copy(n.cur).sub(n.prev).multiplyScalar(1 - (o.damping ?? 0.3)); n.prev.copy(n.cur);
          n.cur.add(a).addScaledVector(b.copy(head).addScaledVector(rest, len).sub(n.cur), (o.stiffness ?? 0.3) * 0.5);
          n.cur.y -= (o.gravity ?? 0.5) * 0.0011 * S;
          if (o.wind && wind) {
            const w = o.wind * wind * 0.0007 * S;
            n.cur.x += (Math.sin(t * 1.7 + i * 0.8 + head.z * 0.6) + Math.sin(t * 4.1 - i * 1.3) * 0.7) * w; n.cur.z += (Math.cos(t * 1.3 + i * 0.7 + head.x * 0.6) - 0.5) * w; n.cur.y += Math.sin(t * 3.3 - i * 1.1) * w * 0.6;
          }
          for (let j = 0; j < caps.length; j++) {
            const cp = caps[j]; c.setFromMatrixPosition(cp.a.matrixWorld); d.setFromMatrixPosition(cp.b.matrixWorld).sub(c);
            const R = Math.min(o.radius ?? 0.08, n.far ? n.far[j] : 9) * S, h = Math.min(1, Math.max(0, dir.copy(n.cur).sub(c).dot(d) / Math.max(d.lengthSq(), 1e-9))); dir.addScaledVector(d, -h);
            if (o.face && dir.dot(face) < 0) { const u = leave(n.cur, face, c, d, R); if (u > 0) n.cur.addScaledVector(face, Math.min(u, 0.4 * S)); continue; }
            const L = dir.length(); if (L < R && L > 1e-5) n.cur.addScaledVector(dir, (R - L) / L);
          }
          if (n.cur.y < this.floor) n.cur.y = this.floor;
          n.cur.sub(head).setLength(len).add(head);
        }
        dir.copy(n.cur).sub(head).normalize();
        q1.premultiply(q2.setFromUnitVectors(rest, dir));
        n.o.quaternion.copy(q0).invert().multiply(q1); n.o.updateMatrix(); n.o.matrixWorld.multiplyMatrices(n.o.parent.matrixWorld, n.o.matrix);
        q0.copy(q1);
      }
    }
    this.fresh = false;
  }
}
