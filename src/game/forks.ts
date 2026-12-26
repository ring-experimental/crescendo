import * as THREE from 'three';
import { ease, sat } from '../core/math.ts';
import { addBlend, charMaterial, U } from '../gfx/paint.ts';
import { COL } from '../gfx/vfx.ts';
import { TOWERS, type TowerId } from '../world/layout.ts';
import { TOPS } from '../world/perch.ts';
import type { App } from './app.ts';
import { wait } from '../ui/ui.ts';
import { RISE } from '../world/landmarks.ts';
import { ids, type LineId, T as line } from './lines.ts';

export const TOWER_IDS = Object.keys(TOWERS) as TowerId[];
const forkGeo = () => { const p = new THREE.CurvePath<THREE.Vector3>(), w = 0.15, V = (x: number, y: number) => new THREE.Vector3(x, y, 0); p.add(new THREE.LineCurve3(V(-w, 1.28), V(-w, 0.62))); p.add(new THREE.CubicBezierCurve3(V(-w, 0.62), V(-w, 0.4), V(w, 0.4), V(w, 0.62))); p.add(new THREE.LineCurve3(V(w, 0.62), V(w, 1.28))); return [new THREE.TubeGeometry(p as unknown as THREE.Curve<THREE.Vector3>, 40, 0.052, 8), new THREE.CylinderGeometry(0.05, 0.065, 0.42, 10).translate(0, 0.25, 0), new THREE.SphereGeometry(0.085, 12, 8).translate(0, 0.05, 0), new THREE.SphereGeometry(0.056, 10, 6).translate(-w, 1.28, 0), new THREE.SphereGeometry(0.056, 10, 6).translate(w, 1.28, 0)]; };
export type Fork = { id: TowerId; g: THREE.Group; m: THREE.ShaderMaterial; beam: THREE.Mesh; on: boolean; x: number; y: number; z: number };
/** 전망대의 황금 소리굽쇠. 울리면 색과 음악이 돌아온다 */
export class Forks {
  list: Fork[] = []; private a: App; private t = 0; busy = false;
  constructor(a: App) {
    this.a = a; const G = forkGeo(), bg = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
    for (const id of TOWER_IDS) { const T = TOPS[id]; if (!T) continue; const g = new THREE.Group(), m = charMaterial({ color: new THREE.Color(0.78, 0.5, 0.14), glow: new THREE.Color(0.5, 0.3, 0.06), rough: 0.2, mask: 0 }); for (const q of G) g.add(new THREE.Mesh(q, m)); g.position.set(T.x, T.y + 0.58, T.z); g.scale.setScalar(1.25); a.game.world.scene.add(g); const beam = new THREE.Mesh(bg, beamMat()); beam.position.set(T.x, T.y + 1, T.z); beam.scale.set(1.5, 70, 1.5); beam.frustumCulled = false; beam.renderOrder = 17; a.game.world.scene.add(beam); this.list.push({ id, g, m, beam, on: false, x: T.x, y: T.y, z: T.z }); }
  }
  get(id: string) { return this.list.find((f) => f.id === id); }
  /** 저장한 것을 되살린다 */
  restore(done: string[]) { RISE.off = !done.includes('pavilion'); TOWER_IDS.forEach((id, i) => { const f = this.get(id), z = this.a.game.stage.zones[i], on = done.includes(id), T = TOWERS[id]; if (f) { f.on = on; f.beam.visible = !on; } z.set(T.x, T.z, on ? T.r : 0, 0); }); }
  near(): Fork | null { const p = this.a.game.pl.p; return this.list.find((f) => Math.hypot(p.x - f.x, p.z - f.z) < 2.3 && Math.abs(p.y - f.y) < 1.6) ?? null; }
  update(dt: number) { this.t += dt; const beat = U.uBeat.value; for (const f of this.list) { f.g.rotation.y += dt * (f.on ? 0.25 : 0.5); const k = f.on ? 0.5 + 0.4 * beat : 0.35 + 0.3 * Math.sin(this.t * 2.2); (f.m.uniforms.uGlow.value as THREE.Color).setRGB(0.9 * k, 0.55 * k, 0.12 * k); if (f.beam.visible) { const c = this.a.game.cam.c.position, d = Math.hypot(c.x - f.x, c.z - f.z); (f.beam.material as THREE.ShaderMaterial).uniforms.uA.value = sat((d - 12) / 40) * 0.8; f.beam.scale.x = f.beam.scale.z = 1.2 + d * 0.0042; } } }
  /** 소리굽쇠가 스스로 운다: 연출 없이 조율된 것으로 */
  self(id: TowerId) { const f = this.get(id), a = this.a, g = a.game; if (!f || f.on) return; f.on = true; f.beam.visible = false; if (!a.save.towers.includes(id)) a.save.towers.push(id); g.sfx.restore(); const p = { x: f.x, y: f.y, z: f.z }, w = g.stage.zones[TOWER_IDS.indexOf(id)]; w.set(TOWERS[id].x, TOWERS[id].z, 0.1, 0); void a.tween(5, (k) => { w.z = Math.max(0.1, 90 * ease.outCubic(k)); }); g.vfx.pillar(p, 2.4, 18, 3, COL.gold); for (let k = 0; k < 4; k++) g.vfx.ring(p, 1, 12 + k * 9, 1.4 + k * 0.4, k % 2 ? COL.white : COL.gold, 1); }
  /** 조율: 음악과 색이 함께 돌아온다 */
  async tune(f: Fork) {
    if (this.busy || f.on) return; this.busy = true; const a = this.a, g = a.game, pl = g.pl, i = TOWER_IDS.indexOf(f.id), T = TOWERS[f.id], st = g.stage, first = !a.save.towers.length; a.scene(true); const dx = pl.p.x - f.x, dz = pl.p.z - f.z, l = Math.hypot(dx, dz) || 1, yaw = Math.atan2(-dx, -dz); pl.go('scene'); pl.p.set(f.x + (dx / l) * 1.02, f.y, f.z + (dz / l) * 1.02); pl.yaw = yaw; pl.sceneClip = 'Interact'; pl.rig.play('Interact', { fade: 0.2, restart: true }); a.music.hold = 'tune'; g.k.stop(0.6); g.sfx.tuning(3.6);
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), s = Math.sin(yaw + 2.2), c = Math.cos(yaw + 2.2), look = V(f.x, f.y + 1.5, f.z), at = (r: number, h: number, w: number) => V(f.x + (s * Math.cos(w) + c * Math.sin(w)) * r, f.y + h, f.z + (c * Math.cos(w) - s * Math.sin(w)) * r);
    const [pre, on, after] = SAID[f.id] ?? [[], ids(`tower_${f.id}_`, 1, 2), []]; if (pre.length) a.ui.caption(line(pre[0]), 3.4);
    g.cam.play([{ pos: at(3.1, 1.5, 0), look, t: 1.1, fov: 46 }, { pos: at(2.5, 1.9, 0.7), look, t: 2.5, fov: 40 }, { pos: at(15, 7.5, 1.5), look: V(f.x, f.y + 0.4, f.z), t: 2.6, fov: 58 }, { pos: at(27, 15, 2.5), look: V(f.x, f.y - 3, f.z), t: 5.4, fov: 62 }, { pos: at(33, 18, 3.3), look: V(f.x, f.y - 4, f.z), t: 30, fov: 62 }]);
    await a.wait(1.5); pl.sceneClip = g.db.has('Conduct_Big') ? 'Conduct_Big' : 'Spell_Simple_Idle_Loop'; g.vfx.ring({ x: f.x, y: f.y, z: f.z }, 0.4, 5, 1.6, COL.gold, 0.8); await a.wait(1.1); g.vfx.ring({ x: f.x, y: f.y, z: f.z }, 0.4, 6, 1.2, COL.gold, 1); await a.wait(1);
    f.on = true; f.beam.visible = false; g.sfx.restore(); g.cam.shake(1.2, 0.5); g.vfx.pillar({ x: f.x, y: f.y, z: f.z }, 2.4, 15, 2.6, COL.gold); g.vfx.notes({ x: f.x, y: f.y + 2, z: f.z }, 34, [COL.gold, COL.white, COL.ice], 0.6); for (let k = 0; k < 4; k++) g.vfx.ring({ x: f.x, y: f.y, z: f.z }, 1, 10 + k * 7, 1.3 + k * 0.4, k % 2 ? COL.white : COL.gold, 1);
    a.save.towers.push(f.id); const z = st.zones[i]; z.set(T.x, T.z, 0.1, 0); st.wave.set(T.x, T.z, 0, 1); void a.tween(6.5, (k) => { const e = ease.outCubic(k); z.z = Math.max(0.1, T.r * e); st.wave.z = z.z; st.wave.w = 1 - k; }); pl.maxHp = a.maxHp(); pl.hp = pl.maxHp; pl.rig.smile = 1; const free = a.camps.wash(f.x, f.z, 46); a.music.release(0.8);
    await a.wait(1.2); a.ui.area(T.name, f.id === 'keep' ? 'la tonica' : 'accordato'); await a.wait(1.4); if (f.id === 'pavilion') RISE.off = false;
    await a.lines(on, (k) => { if (f.id !== 'pavilion' || k !== 2) return; /* 성으로 오르는 다섯 줄 */ const d = V(RISE.b[0] - f.x, 0, RISE.b[2] - f.z).normalize(); g.sfx.discover(); g.cam.play([{ pos: V(f.x - d.x * 9 - d.z * 3, f.y + 4.2, f.z - d.z * 9 + d.x * 3), look: V(RISE.b[0], RISE.b[1] - 30, RISE.b[2]), t: 1.6, fov: 52 }, { pos: V(f.x - d.x * 7 - d.z * 3, f.y + 5.4, f.z - d.z * 7 + d.x * 3), look: V(RISE.b[0], RISE.b[1] - 24, RISE.b[2]), t: 14, fov: 40 }]); }); if (after.length) a.barks.think('tower-' + f.id, after); g.cam.stop(); g.cam.snap(pl.p, g.cam.open(pl.p, TOPS[f.id].perch?.yaw ?? yaw)); pl.go('ground'); a.scene(false); a.story.named(); a.check(); a.ui.toast(`${T.name} 조율`, `체력이 늘었습니다 · 지도({map})에서 이곳으로 이동할 수 있습니다`, a.ui.icon('b', 6)); if (free) a.ui.toast('소리에 씻긴 무음병', `조율한 음이 둘레의 진영 ${free}곳을 풀어 주었습니다`, a.ui.icon('b', 1)); pl.rig.smile = a.glad(); a.commit(); this.busy = false; if (first) { await wait(0.4); a.ui.hint('faith', line('ch0_faith_01_01')); } if (f.id === 'pavilion') a.tip('rise', line('ch3_pav_02_04'), 14);
  }
}
/** 저마다의 장면이 따로 있는 전망대: [울리기 전, 색이 번질 때, 끝나고 걸으며] */
const SAID: Partial<Record<TowerId, [LineId[], LineId[], LineId[]]>> = { mill: [ids('ch0_mill_01_', 2, 2), ids('ch0_mill_01_', 3, 4), ids('tower_mill_', 1, 2)], belfry: [[], ids('ch1_belfry_02_', 1, 3), ids('tower_belfry_', 1, 2)], pavilion: [[], ids('ch3_pav_02_', 1, 3), ids('tower_pavilion_', 1, 2)] };
const beamMat = () => new THREE.ShaderMaterial({ ...addBlend, side: THREE.DoubleSide, uniforms: { uA: { value: 1 }, uTime: U.uTime }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform float uA,uTime;void main(){float x=fract(vU.x*2.+vU.y*1.6-uTime*.05);float ln=0.;for(int i=0;i<5;i++)ln+=smoothstep(.030,.006,abs(x-.3-float(i)*.10));float a=(ln*.75+.07)*smoothstep(1.,.05,vU.y)*smoothstep(0.,.02,vU.y)*uA*.62;gl_FragColor=vec4(vec3(1.7,1.05,.30)*a,a*.8);}' });
