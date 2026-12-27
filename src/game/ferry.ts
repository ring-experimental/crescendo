import * as THREE from 'three';
import { makeBody, type Body } from '../combat/bodies.ts';
import { clamp, dampAngle, sat } from '../core/math.ts';
import { AMBER, ball, box, BRASS, hull, IRONC, PALEW, prop, REDC, rod, WOOD } from '../gfx/props.ts';
import { COL, P as DOT } from '../gfx/vfx.ts';
import type { Mark } from '../ui/hud.ts';
import type { App } from './app.ts';
import { readT, type Said, say } from './lines.ts';
import { PEOPLE } from './folk.ts';

export type DockId = 'town' | 'west' | 'north' | 'isle';
type Dock = { id: DockId; name: string; sub: string; /** 내리는 자리 */ x: number; z: number; /** 배가 닿는 물 위 */ w: [number, number]; yaw: number };
export const DOCKS: Record<DockId, Dock> = {
  town: { id: 'town', name: '젤론도 부두', sub: '도시와 오딜의 여울', x: 246, z: 58, w: [237.5, 57], yaw: 1.57 }, west: { id: 'west', name: '서쪽 물가', sub: '산왕의 숲과 협곡길', x: -284, z: -18, w: [-273, -16.5], yaw: -1.8 },
  north: { id: 'north', name: '북쪽 물가', sub: '북쪽 길과 마르타의 산장', x: 22, z: -238, w: [28, -224], yaw: 3.1 }, isle: { id: 'isle', name: '호수 섬', sub: '원형 음악당', x: 47, z: 32, w: [53, 39], yaw: -2.3 },
};
/** 물길. 끊어진 다리는 빈 칸으로 지나고, 섬과 여울은 비켜 간다 */
const WAYS: [DockId, DockId, [number, number][]][] = [
  ['town', 'west', [[205, 56], [120, 100], [10, 92], [-120, 60], [-230, 0]]], ['town', 'isle', [[205, 56], [130, 80], [75, 58]]], ['town', 'north', [[205, 48], [195.5, 30], [194, 12], [189, -8], [150, -60], [120, -130], [62, -200]]],
  ['isle', 'west', [[44, 72], [-40, 78], [-140, 45], [-230, 0]]], ['west', 'north', [[-230, -20], [-160, -80], [-60, -130], [8, -180]]], ['isle', 'north', [[88, 42], [94, 12], [92, -20], [72, -120], [44, -190]]],
];
const SPEED = 24;
type Ride = { from: DockId; to: DockId; cv: THREE.CatmullRomCurve3; len: number; s: number; end: () => void; said: number; list: Said[]; hold: number; fin: boolean };
/** 카를의 나룻배: 호숫가 네 나루를 잇는다 */
export class Ferry {
  private a: App; private boat = new THREE.Group(); private oars: THREE.Mesh[] = []; private posts: { d: Dock; x: number; y: number; z: number; bell: THREE.Mesh; ring: number }[] = []; private karl: Body | null = null; private r: Ride | null = null; private t = 0; private busy = false; private at: DockId = 'town'; private yaw = 0;
  constructor(a: App) {
    this.a = a; const g = a.game, w = g.world, st = g.stage, h = prop(st, [[hull(), REDC], [hull(5.1, 0.78, 0.5), WOOD, 0, 0.05, 0], [box(1.45, 0.07, 0.36), PALEW, 0, 0.46, 0.75], [box(1.45, 0.07, 0.36), PALEW, 0, 0.46, -0.85], [rod(0.035, 1.2), WOOD, 0, 1, 2.2], [box(0.17, 0.22, 0.17), AMBER, 0, 1.62, 2.2]]); this.boat.add(h); for (const s of [-1, 1]) { const o = prop(st, [[rod(0.028, 2.5), PALEW, 0, 0, 0, 0, 0, 1.5708], [box(0.55, 0.03, 0.17), PALEW, 1.4 * s, 0, 0]]); o.position.set(s * 1.15, 0.62, -0.4); this.boat.add(o); this.oars.push(o); }
    w.scene.add(this.boat); for (const d of Object.values(DOCKS)) { const s = a.camps.spot(d.x, d.z, null) ?? { x: d.x, y: w.ground.at(d.x, d.z), z: d.z }, dx = d.w[0] - s.x, dz = d.w[1] - s.z, l = Math.hypot(dx, dz), px = s.x + (dz / l) * 1.3, pz = s.z - (dx / l) * 1.3, y = w.build.sol.floor(px, pz, s.y + 1.4, 0).y, post = prop(st, [[rod(0.075, 2.2), WOOD, 0, 1.1, 0], [box(0.62, 0.08, 0.08), WOOD, 0.24, 2.12, 0], [box(0.9, 0.24, 0.04), PALEW, 0, 1.55, 0.07], [rod(0.1, 0.08), IRONC, 0, 0.04, 0]]), bell = prop(st, [[rod(0.13, 0.17, 0.06, 14), BRASS, 0, -0.2, 0], [ball(0.03), IRONC, 0, -0.3, 0], [rod(0.01, 0.13), IRONC, 0, -0.06, 0]], { rough: 0.25, mask: 0 }); post.position.set(px, y, pz); post.rotation.y = d.yaw; bell.position.set(px + Math.cos(d.yaw) * 0.46, y + 2.08, pz - Math.sin(d.yaw) * 0.46); w.scene.add(post, bell); d.x = s.x; d.z = s.z; this.posts.push({ d, x: s.x, y: s.y, z: s.z, bell, ring: 0 }); } this.moor('town');
  }
  get on() { return this.busy; }
  /** 로자에게 망토를 받고 나면 배가 뜬다 */
  get open() { return this.a.story.past('rosa2'); }
  get known() { return this.a.save.talked.includes('karl:boat'); }
  /** 닫힌 물길이라면 그 까닭 */
  private shut(id: DockId) { const s = this.a.save; return id === 'north' && !s.boss.includes('odile') ? 1 : id === 'isle' && !s.towers.includes('pavilion') ? 2 : 0; }
  /** 지도에 찍을 나루 */
  docks() { return this.posts.map((q) => ({ x: q.x, z: q.z, name: q.d.name, shut: !!this.shut(q.d.id) })); }
  private moor(id: DockId) { const d = DOCKS[id]; this.at = id; this.yaw = d.yaw + 1.57; this.boat.position.set(d.w[0], 0.02, d.w[1]); this.boat.rotation.set(0, this.yaw, 0); }
  near() { const p = this.a.game.pl.p; return this.open ? this.posts.find((q) => Math.hypot(p.x - q.x, p.z - q.z) < 3 && Math.abs(p.y - q.y) < 1.7) ?? null : null; }
  /** 종을 울려 배를 부른다 */
  async call(id: DockId) {
    const a = this.a, g = a.game, q = this.posts.find((x) => x.d.id === id)!; if (this.busy) return; q.ring = 1; g.sfx.note('bells', 74, 0.6, 1.6, 'sus', 0, q); g.sfx.note('bells', 74, 0.4, 1.4, 'sus', 0.42, q); g.vfx.ring(q, 0.5, 9, 1.4, COL.gold, 0.8);
    if (!this.known) { a.ui.toast('빈 나루의 종', id === 'town' ? '바로 옆 부두에 뱃사공 카를이 있습니다' : '젤론도 부두의 뱃사공 카를에게 먼저 배를 부탁해 봅니다', a.ui.icon('b', 6)); return; } await this.offer(id);
  }
  /** 어디로 갈지 고른다 */
  async offer(from: DockId) {
    const a = this.a, me = PEOPLE.find((x) => x.id === 'karl')!, s = a.save; if (this.busy || a.inScene || a.game.fight.inCombat || a.game.fight.boss) return; if (!this.known) { await a.ui.say(me.name, me.role, say('boat_ask_', 1, 2), me.voice); s.talked.push('karl:boat'); }
    const L = Object.values(DOCKS).filter((d) => d.id !== from), k = await a.ui.pick('카를의 나룻배', 'Barcarola', L.map((d) => ({ t: d.name, s: this.shut(d.id) ? '물길이 닫혀 있다' : d.sub, no: !!this.shut(d.id) })), '다음에'); if (k < 0) return; const to = L[k].id, no = this.shut(to); if (no) { await a.ui.say(me.name, me.role, say('boat_shut_', no, no), me.voice); return; } await this.go(from, to);
  }
  /** 배를 탄다. 노래 한 자락 같은 짧은 뱃길 */
  async go(from: DockId, to: DockId) {
    const a = this.a, g = a.game, pl = g.pl; if (this.busy) return; this.busy = true; a.scene(true); await a.ui.fade(true, 0.5); if (!this.busy) return; a.camps.off = true; a.camps.clear(); g.fight.clear();
    const W = WAYS.find((w) => (w[0] === from && w[1] === to) || (w[0] === to && w[1] === from))!, mid = W[0] === from ? W[2] : [...W[2]].reverse(), cv = new THREE.CatmullRomCurve3([DOCKS[from].w, ...mid, DOCKS[to].w].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); cv.arcLengthDivisions = 400; const len = cv.getLength(), hand = a.folk.list.find((l) => l.d.id === 'karl'); if (hand) { hand.away = true; if (hand.b) hand.b.root.visible = false; }
    const me = PEOPLE.find((x) => x.id === 'karl')!, C = (t: [number, number, number]) => new THREE.Color(...t).convertSRGBToLinear(); this.karl = await makeBody(g.cast, me.body, g.db, g.stage, { mask: 0, tint: { tint_a: C(me.tint!), tint_b: C(me.tint2!) } }); if (!this.busy) { this.karl.dispose(); this.karl = null; return; } this.karl.play('Sitting_Idle_Loop', 0); this.boat.add(this.karl.root); this.karl.root.position.set(0, SEAT, -0.85); this.karl.root.rotation.y = 0;
    const fin = a.quests.st('karl').s === 2, list = fin ? say('q_karl_fin_', 1, 4) : say(`boat_${to === 'town' ? 'home' : to}_`, 1, 3); const tan = cv.getTangentAt(0); this.yaw = Math.atan2(tan.x, tan.z); pl.go('scene'); pl.sceneClip = 'Sitting_Idle_Loop'; const wait = new Promise<void>((end) => (this.r = { from, to, cv, len, s: 0, end, said: 0, list, hold: 1.2, fin })); this.row(0); g.cam.snap(pl.p, this.yaw + 0.5); g.cam.pitch = 0.16; g.inp.clear(); g.inp.on = true; a.ui.skip(true); await a.ui.fade(false, 0.7); await wait;
    if (!this.busy) return; g.inp.on = false; a.ui.skip(false); await a.ui.fade(true, 0.45); if (!this.busy) return; this.r = null; a.ui.caption(); this.off(); this.moor(to); const d = DOCKS[to], q = this.posts.find((x) => x.d.id === to)!; a.stand(q.x, q.y, q.z, d.yaw); pl.go('ground'); a.scene(false); a.camps.off = false; a.mark(); this.busy = false; await a.ui.fade(false, 0.6); a.ui.area(d.name, d.sub); a.story.named(); if (fin) { a.quests.finish(a.quests.of('karl')!); } a.commit();
  }
  private off() { this.karl?.root.removeFromParent(); this.karl?.dispose(); this.karl = null; const h = this.a.folk.list.find((l) => l.d.id === 'karl'); if (h) { h.away = false; if (h.b) h.b.root.visible = true; } }
  /** 놀이가 바뀌면 배도 멎는다 */
  stop() { if (!this.busy) return; this.busy = false; this.r = null; this.off(); this.a.ui.skip(false); this.a.ui.caption(); this.a.camps.off = false; this.moor('town'); }
  private row(dt: number) {
    const R = this.r!, a = this.a, g = a.game, pl = g.pl, T0 = this.t, left = R.len - R.s, v = Math.min(SPEED, 3 + R.s * 0.55, 3 + left * 0.5); R.s = Math.min(R.len, R.s + v * dt); const k = clamp(R.s / R.len, 0, 1), p = R.cv.getPointAt(k), d = R.cv.getTangentAt(Math.min(0.999, k)), st = T0 * 1.9, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.yaw = dampAngle(this.yaw, Math.atan2(d.x, d.z), 2.4, dt); this.boat.position.set(p.x, 0.02 + Math.sin(T0 * 1.3) * 0.05, p.z); this.boat.rotation.set(Math.sin(st) * 0.018, this.yaw, Math.sin(T0 * 0.9) * 0.03, 'YXZ');
    this.oars.forEach((o, i) => { const m = i ? 1 : -1; o.rotation.set(0, m * Math.sin(st) * 0.5, -m * (0.22 + Math.cos(st) * 0.16)); }); pl.p.set(p.x + s * 0.75, 0.02 + SEAT, p.z + c * 0.75); pl.yaw = this.yaw; this.karl?.update(dt, g.fight.beat);
    if (dt && Math.random() < dt * 14) g.vfx.emit({ x: p.x - s * 2.6, y: 0.08, z: p.z - c * 2.6 }, { n: 2, kind: DOT.dab, col: COL.water, sp: 0.8, up: 0.5, size: 0.3, life: 0.8, g: 3, box: 0.6, a: 0.6 }, true); if (Math.cos(st) > 0.98 && Math.random() < 0.4) for (const m of [-1, 1]) g.vfx.splash({ x: p.x + c * m * 2.3, y: 0, z: p.z - s * m * 2.3 }, 0.12); g.sfx.amb.v.water = Math.max(g.sfx.amb.v.water, 0.7);
    if (g.cam.idle > 1.4) { const q = this.yaw + 0.42 * Math.sin(k * 5 + 1); g.cam.yaw = dampAngle(g.cam.yaw, q, 0.9 * sat(g.cam.idle - 1.4), dt); }
    if ((R.hold -= dt) <= 0 && R.said < R.list.length) { const q = R.list[R.said++], x = typeof q === 'string' ? q : q.me, t = readT(x) + 0.6; a.ui.caption(x, t, typeof q === 'string' ? '카를' : ''); R.hold = t + 0.7; }
    if (R.s >= R.len - 0.4 || (T0 > 1.6 && (g.inp.hit('use') || g.inp.hit('jump')))) { const e = R.end; R.s = 0; this.r = null; e(); }
  }
  update(dt: number) {
    this.t += dt; const P = this.a.game.pl.p; for (const q of this.posts) { q.ring = Math.max(0, q.ring - dt * 0.5); q.bell.rotation.z = Math.sin(this.t * 11) * 0.5 * q.ring + Math.sin(this.t * 1.7 + q.x) * 0.03; } if (this.r) this.row(dt); else { const d = DOCKS[this.at]; this.boat.position.y = 0.02 + Math.sin(this.t * 1.1) * 0.04; this.boat.rotation.z = Math.sin(this.t * 0.8) * 0.025; this.boat.visible = Math.hypot(P.x - d.x, P.z - d.z) < 260; }
  }
  marks(): Mark[] { if (!this.open || this.busy) return []; const P = this.a.game.pl.p, L: Mark[] = []; if (!this.known && !this.a.quests.marks().some((m) => m.label === '카를')) { const w = this.a.folk.where('karl'); if (Math.hypot(P.x - w.x, P.z - w.z) < 420) L.push({ ...w, kind: 'talk', label: '카를 · 나룻배' }); } if (this.known) for (const q of this.posts) if (Math.hypot(P.x - q.x, P.z - q.z) < 120) L.push({ x: q.x, y: q.y + 3, z: q.z, kind: 'note', label: '나루' }); return L; }
}
/** 걸터앉은 몸을 배 바닥에서 얼마나 올릴지 */
const SEAT = 0.06;
