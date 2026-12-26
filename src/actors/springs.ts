/** 옷자락·스카프·머리카락·날개의 흔들림. 캐릭터 세션의 characters/springs.js를 옮겨 왔다 */
import * as THREE from 'three';

const STEP = 1 / 60;
const v = Array.from({ length: 10 }, () => new THREE.Vector3()), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), scl = new THREE.Vector3();
const NEXT: Record<string, string> = { thigh_l: 'calf_l', thigh_r: 'calf_r', calf_l: 'foot_l', calf_r: 'foot_r', pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head', upperarm_l: 'lowerarm_l', upperarm_r: 'lowerarm_r', lowerarm_l: 'hand_l', lowerarm_r: 'hand_r' };
export type SpringDef = { nodes: string[]; tip: number; stiffness?: number; damping?: number; gravity?: number; wind?: number; collide?: string[]; radius?: number };
type N = { o: THREE.Object3D; q: THREE.Quaternion; len: number; axis: THREE.Vector3; cur: THREE.Vector3; prev: THREE.Vector3 };
export class Springs {
  private left = 0; private fresh = true; private t = 0; floor = -Infinity; chains: { d: SpringDef; nodes: N[]; caps: { a: THREE.Object3D; b: THREE.Object3D }[] }[] = [];
  constructor(root: THREE.Object3D, defs: SpringDef[] = []) {
    const get = (n: string) => root.getObjectByName(n);
    for (const d of defs ?? []) { const o = d.nodes.map(get); if (o.some((x) => !x)) continue; const L = o as THREE.Object3D[]; this.chains.push({ d, nodes: L.map((x, i) => ({ o: x, q: x.quaternion.clone(), len: i < L.length - 1 ? L[i + 1].position.length() : d.tip, axis: i < L.length - 1 ? L[i + 1].position.clone().normalize() : new THREE.Vector3(0, 1, 0), cur: new THREE.Vector3(), prev: new THREE.Vector3() })), caps: (d.collide ?? []).map((n) => ({ a: get(n)!, b: get(NEXT[n] ?? n)! })).filter((c) => c.a && c.b) }); }
  }
  reset() { this.fresh = true; }
  update(dt: number, wind = 1) {
    if (!this.chains.length) return; this.left = Math.min(this.left + dt, STEP * 4); this.t += dt; let k = this.fresh ? 1 : 0; while (this.left >= STEP) { this.left -= STEP; k++; }
    const t = this.t, [head, rest, a, b, c, d, dir] = v;
    for (const ch of this.chains) {
      const { d: o, nodes, caps } = ch, par = nodes[0].o.parent!; par.matrixWorld.decompose(a, q0, scl); const S = scl.y;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i], len = n.len * S; head.copy(n.o.position).applyMatrix4(n.o.parent!.matrixWorld); q1.copy(q0).multiply(n.q); rest.copy(n.axis).applyQuaternion(q1);
        if (this.fresh || head.distanceToSquared(n.cur) > (len + 1.2 * S) ** 2) { n.cur.copy(head).addScaledVector(rest, len); n.prev.copy(n.cur); }
        for (let s = 0; s < k; s++) {
          a.copy(n.cur).sub(n.prev).multiplyScalar(1 - (o.damping ?? 0.3)); n.prev.copy(n.cur); n.cur.add(a).addScaledVector(b.copy(head).addScaledVector(rest, len).sub(n.cur), (o.stiffness ?? 0.3) * 0.5); n.cur.y -= (o.gravity ?? 0.5) * 0.0011 * S;
          if (o.wind && wind) { const w = o.wind * wind * 0.0007 * S; n.cur.x += (Math.sin(t * 1.7 + i * 0.8 + head.z * 0.6) + Math.sin(t * 4.1 - i * 1.3) * 0.7) * w; n.cur.z += (Math.cos(t * 1.3 + i * 0.7 + head.x * 0.6) - 0.5) * w; n.cur.y += Math.sin(t * 3.3 - i * 1.1) * w * 0.6; }
          for (const cp of caps) { c.setFromMatrixPosition(cp.a.matrixWorld); d.setFromMatrixPosition(cp.b.matrixWorld).sub(c); const h = Math.min(1, Math.max(0, dir.copy(n.cur).sub(c).dot(d) / Math.max(d.lengthSq(), 1e-9))); c.addScaledVector(d, h); dir.copy(n.cur).sub(c); const L = dir.length(), R = (o.radius ?? 0.08) * S; if (L < R && L > 1e-5) n.cur.addScaledVector(dir, (R - L) / L); }
          if (n.cur.y < this.floor) n.cur.y = this.floor; n.cur.sub(head).setLength(len).add(head);
        }
        dir.copy(n.cur).sub(head).normalize(); q1.premultiply(q2.setFromUnitVectors(rest, dir)); n.o.quaternion.copy(q0).invert().multiply(q1); n.o.updateMatrix(); n.o.matrixWorld.multiplyMatrices(n.o.parent!.matrixWorld, n.o.matrix); q0.copy(q1);
      }
    }
    this.fresh = false;
  }
}
