import * as THREE from 'three';
import type { FightEvent } from '../combat/fight.ts';
import type { Foe } from '../combat/foe.ts';
import { COL } from '../gfx/vfx.ts';
import { AMBER, ball, box, BRASS, GREEN, IRONC, LINEN, PALEW, type Part, prop, rod, sheet, tube, WOOD } from '../gfx/props.ts';
import type { Mark } from '../ui/hud.ts';
import type { App } from './app.ts';
import type { Live } from './folk.ts';
import { by, ids, type LineId, readT, type Said, T } from './lines.ts';
import type { PhraseId } from './phrase.ts';

export type QuestId = 'bruno' | 'clara' | 'fritz' | 'marta' | 'greta' | 'mina' | 'anton' | 'liesl' | 'karl';
type Look = 'stick' | 'rosin' | 'score' | 'plate' | 'tubeA' | 'tubeB' | 'cloth' | 'shirt' | 'lamp' | 'bread' | 'bow' | 'bench' | 'none';
/** how: touch 닿으면 줍는다, use 멈춰 서서 듣는다, foe 무음병이 쥐고 있다. top이면 그 자리에서 가장 높은 곳 */
type Spot = { x: number; z: number; how: 'touch' | 'use' | 'foe'; top?: boolean; look: Look; name: string; /** 들으며 바라볼 곳 */ to?: [number, number] };
export type Quest = { id: QuestId; who: string; name: string; sub: string; /** 비워 둔 네 자리 가운데 하나 */ mate?: boolean; ask: number; note: number; back?: number; phrase?: PhraseId; spots: Spot[]; open: (a: App) => boolean; todo: string; /** 시간 안에 (초) */ lim?: number; foe?: { id: string; x: number; z: number; parry?: number }; gain: [string, string]; ico: ['a' | 'b', number] };
const S = (x: number, z: number, how: Spot['how'], look: Look, name: string, more: Partial<Spot> = {}): Spot => ({ x, z, how, look, name, ...more });
const ch2 = (a: App) => a.story.past('rosa2');
/** 2장부터 열리는 곁이야기. 어느 것도 길을 막지 않는다 */
export const QUESTS: Quest[] = [
  { id: 'bruno', who: '브루노', name: '비워 둔 넷째 박', sub: 'Il timpanista', mate: true, ask: 5, note: 3, back: 3, phrase: 'bruno', open: ch2, todo: '숲길 너머의 무음병에게서 북채를 되찾는다', foe: { id: 'brute', x: -478, z: 4 }, spots: [S(-478, 4, 'foe', 'stick', '브루노의 북채')], gain: ['브루노가 뒤를 받친다', '셈여림이 더 오래 머물고, 기둥에 부딪힌 산왕이 오래 비틀거립니다'], ico: ['a', 3] },
  { id: 'clara', who: '클라라', name: '반 박의 떨림', sub: 'Il secondo violino', mate: true, ask: 5, note: 3, back: 3, phrase: 'clara', open: ch2, todo: '부두 지붕과 말뚝에서 클라라의 물건을 찾는다', spots: [S(274, -60, 'touch', 'rosin', '송진갑', { top: true }), S(259, -44, 'touch', 'score', '악보 껍질', { top: true }), S(244.7, -20, 'touch', 'plate', '이름표', { top: true })], gain: ['클라라가 곁을 지킨다', '셈여림이 더 오래 머물고, 오딜의 공격을 받아넘기는 박이 넉넉해집니다'], ico: ['b', 2] },
  { id: 'fritz', who: '프리츠', name: '내려앉을 바닥 음', sub: 'Il cornista', mate: true, ask: 5, note: 3, back: 3, phrase: 'fritz', open: ch2, todo: '산장 지붕과 벼랑에서 변조관을 찾고, 골짜기의 메아리를 듣는다', spots: [S(-275, -340, 'touch', 'tubeA', '첫째 변조관', { top: true }), S(-236, -386, 'touch', 'tubeB', '둘째 변조관'), S(-262, -446, 'use', 'none', '메아리 자리', { to: [-420, -330] })], gain: ['프리츠가 바닥 음을 깐다', '셈여림이 더 오래 머물고, 발키리가 내려앉기 한 박 전에 호른이 먼저 웁니다'], ico: ['b', 3] },
  { id: 'marta', who: '마르타', name: '라를 기다리며', sub: "L'oboista", mate: true, ask: 5, note: 3, back: 3, phrase: 'marta', open: ch2, todo: '북쪽 길의 세 자리에서 호수의 소리를 듣는다', spots: [S(-10, -266, 'use', 'none', '호수가 트이는 굽이', { to: [0, 0] }), S(92, -292, 'use', 'none', '음악당이 보이는 굽이', { to: [10, 12] }), S(130, -300, 'use', 'bench', '스승의 벤치', { to: [40, -60] })], gain: ['마르타가 라를 붙든다', '셈여림이 더 오래 머물고, 대침묵이 소리를 지운 동안에도 한 박 전에 오보에가 들립니다'], ico: ['a', 4] },
  { id: 'greta', who: '그레타', name: '바람에 날린 빨래', sub: 'Bucato al vento', ask: 4, note: 4, open: ch2, todo: '지붕 위의 빨래를 걷는다', spots: [S(303, 28, 'touch', 'cloth', '침대 시트', { top: true }), S(317, 8, 'touch', 'cloth', '식탁보', { top: true }), S(336, 42, 'touch', 'cloth', '앞치마', { top: true }), S(364, 32, 'touch', 'shirt', '흰 셔츠', { top: true })], gain: ['가벼운 발', '낙법을 미리 눌러 두어도 더 오래 기다려 줍니다'], ico: ['b', 4] },
  { id: 'mina', who: '미나', name: '식기 전에', sub: 'Presto, prima che si freddi', ask: 4, note: 3, open: ch2, todo: '빵이 식기 전에 차례로 나른다', lim: 95, spots: [S(283, 47, 'touch', 'bread', '시청 앞'), S(248, 10, 'touch', 'bread', '부두'), S(372, 34, 'touch', 'bread', '대성당 뒤편')], gain: ['따뜻한 빵', '싸우지 않을 때 체력이 두 배로 빨리 돌아옵니다'], ico: ['a', 5] },
  { id: 'anton', who: '안톤', name: '마지막 활', sub: 'Il ventesimo archetto', ask: 4, note: 3, open: ch2, todo: '수도교 아래의 무음병을 정박 받아넘기기 세 번으로 풀어 준다', foe: { id: 'lancer', x: 289, z: 275, parry: 3 }, spots: [S(289, 275, 'foe', 'bow', '스무 번째 활')], gain: ['다 마른 활', '정박에 받아넘기면 셈여림이 더 크게 자랍니다'], ico: ['b', 1] },
  { id: 'liesl', who: '리즐', name: '셋을 세는 춤', sub: 'Valzer', ask: 4, note: 0, back: 2, phrase: 'liesl', open: ch2, todo: '광장의 리즐과 왈츠를 맞춘다', spots: [], gain: ['왈츠의 발놀림', '정박에 비켜서면 셈여림이 더 크게 자랍니다'], ico: ['a', 4] },
  { id: 'karl', who: '카를', name: '다릿발의 등불', sub: 'Cinque lanterne', ask: 4, note: 5, open: (a) => a.story.past('three'), todo: '끊어진 다리의 등불을 켜며 건넌다', spots: [219, 184, 159, 111, 57].map((x, i) => S(x, 13.1, 'touch', 'lamp', `${['첫', '두', '세', '네', '다섯'][i]} 번째 등불`, { top: true })), gain: ['물을 아는 몸', '헤엄이 한결 빨라집니다'], ico: ['b', 6] },
];
/** 악보첩에 적는 자리 */
export const WHERE: Record<QuestId, string> = { bruno: '서쪽 숲길 어귀', clara: '젤론도 부두 북쪽', fritz: '협곡의 산장', marta: '호수 북쪽 길', greta: '젤론도 부두 뒷골목', mina: '대성당 광장', anton: '대성당 광장 옆', liesl: '대성당 광장', karl: '젤론도 부두' };
export const MATES = QUESTS.filter((q) => q.mate).map((q) => q.id);
const PARTS: Record<Look, Part[]> = {
  none: [], stick: [[rod(0.022, 0.62, 0.016), PALEW, 0, 0, 0, 0, 0, 1.1], [ball(0.075), LINEN, -0.28, 0.14, 0]], rosin: [[box(0.26, 0.12, 0.18), WOOD], [box(0.2, 0.08, 0.13), AMBER, 0, 0.08, 0]], score: [[box(0.42, 0.56, 0.02), [0.2, 0.1, 0.1]], [box(0.38, 0.52, 0.03), LINEN, 0.02, 0, 0.005]], plate: [[box(0.44, 0.15, 0.02), BRASS], [box(0.34, 0.018, 0.026), IRONC, 0, 0.02, 0], [box(0.24, 0.018, 0.026), IRONC, 0, -0.03, 0]],
  tubeA: [[tube(0.2, 0.034, 3.6), BRASS], [rod(0.034, 0.26), BRASS, 0.2, -0.13, 0], [rod(0.034, 0.2), BRASS, -0.18, -0.18, 0]], tubeB: [[tube(0.15, 0.04, 3.3), BRASS], [rod(0.04, 0.44), BRASS, 0.15, -0.22, 0], [rod(0.04, 0.44), BRASS, -0.15, -0.22, 0]], cloth: [[sheet(1.05, 0.8, 0.12), LINEN], [box(0.05, 0.11, 0.04), PALEW, -0.4, 0.4, 0], [box(0.05, 0.11, 0.04), PALEW, 0.4, 0.4, 0]], shirt: [[sheet(0.62, 0.78, 0.08), [0.92, 0.9, 0.86]], [sheet(0.24, 0.56, 0.05), [0.88, 0.86, 0.82], -0.42, 0.06, 0, 0, 0, -0.5], [sheet(0.24, 0.56, 0.05), [0.88, 0.86, 0.82], 0.42, 0.06, 0, 0, 0, 0.5], [box(0.24, 0.08, 0.05), LINEN, 0, 0.4, 0]],
  lamp: [[rod(0.045, 1.5), WOOD, 0, 0.75, 0], [box(0.3, 0.05, 0.3), IRONC, 0, 1.5, 0], [box(0.2, 0.28, 0.2), LINEN, 0, 1.67, 0], [rod(0.2, 0.16, 0.02, 4), IRONC, 0, 1.9, 0, 0, 0.785]], bread: [[box(0.34, 0.36, 0.22), [0.52, 0.36, 0.2], 0, 0.18, 0], [rod(0.07, 0.46, 0.05), [0.6, 0.33, 0.12], 0.05, 0.36, 0, 0, 0, 0.25], [rod(0.06, 0.4, 0.05), [0.55, 0.3, 0.1], -0.07, 0.36, 0.02, 0, 0, -0.2]], bow: [[rod(0.014, 1.15, 0.01), WOOD, 0, 0, 0, 0, 0, 1.5708], [box(1.02, 0.008, 0.012), LINEN, 0, -0.045, 0], [box(0.09, 0.06, 0.03), IRONC, 0.5, -0.03, 0]],
  bench: [[box(1.7, 0.07, 0.46), PALEW, 0, 0.46, 0], [box(1.7, 0.36, 0.05), PALEW, 0, 0.84, -0.24, -0.16], [box(0.09, 0.46, 0.42), WOOD, -0.7, 0.23, 0], [box(0.09, 0.46, 0.42), WOOD, 0.7, 0.23, 0], [box(0.07, 0.6, 0.06), WOOD, -0.7, 0.75, -0.24, -0.16], [box(0.07, 0.6, 0.06), WOOD, 0.7, 0.75, -0.24, -0.16], [ball(0.06), GREEN, 0.95, 0.05, 0.2]],
};
/** 땅에 놓여 있는 것 (나머지는 떠서 돈다) */
const STILL: Look[] = ['lamp', 'bread', 'bench', 'none'];
type Thing = { q: Quest; s: Spot; i: number; x: number; y: number; z: number; m: THREE.Mesh | null; on: boolean };
const L = (id: QuestId, part: string, n: number): LineId[] => ids(`q_${id}_${part}_`, 1, n);
const asSaid = (l: LineId[]): Said[] => l.map((id) => (by(id) ? T(id) : { me: T(id) }));

/** 곁이야기: 부탁을 받고, 찾거나 듣거나 맞서고, 돌아와 마디를 맞춘다 */
export class Quests {
  private a: App; things: Thing[] = []; private t = 0; private clock = -1; /** 지난 번에 늦었다 */ private late = false; private foe: { q: Quest; f: Foe; n: number } | null = null; private busy = false; private last: QuestId | null = null; private lit = new Map<Thing, number>();
  constructor(a: App) { this.a = a; }
  of(id: string) { return QUESTS.find((q) => q.id === id); }
  st(id: QuestId) { return this.a.save.quests[id] ?? { s: 0, got: [] }; }
  done(id: QuestId) { return this.st(id).s === 3; }
  /** 함께하는 단원들 */
  get mates() { return MATES.filter((m) => this.done(m)); }
  /** 지금 부탁할 수 있거나 부탁받은 일이 있나 */
  live(id: string) { const q = this.of(id); return !!q && !this.done(q.id) && (this.st(q.id).s > 0 || q.open(this.a)); }
  /** 처음 자리로 */
  reset() { this.clock = -1; this.late = false; this.busy = false; this.last = null; this.lose(); for (const h of this.things) h.m?.removeFromParent(); this.things = []; this.lit.clear(); this.t = 0; }
  private set(q: Quest, s: number) { const S = this.a.save.quests, o = S[q.id] ?? (S[q.id] = { s: 0, got: [] }); o.s = s; return o; }

  // ── 말 ──
  private words(l: Live, part: string, n: number, last = false) { return this.a.folk.words(l, asSaid(L(l.d.id as QuestId, part, n).slice(last ? -1 : 0))); }
  /** 그 사람과의 곁이야기를 한 걸음 */
  async talk(l: Live) {
    const q = this.of(l.d.id)!, o = this.st(q.id); this.last = q.id;
    if (o.s === 0) { await this.words(l, 'ask', q.ask); if (q.lim && !(await this.offer(q))) return; this.begin(q); if (!q.spots.length && q.phrase) await this.tune(q, l); return; }
    if (o.s === 1) { if (!q.spots.length) { await this.words(l, 'mid', 1); await this.tune(q, l); return; } if (q.lim && this.clock < 0) { await this.words(l, this.late ? 'late' : 'mid', 1); if (await this.offer(q)) this.begin(q); return; } await this.words(l, 'mid', 1); return; }
    if (o.s === 2) { if (q.phrase) await this.tune(q, l); else { await this.words(l, 'fin', 4); this.finish(q); } }
  }
  private offer(q: Quest) { return this.a.ui.ask(q.name, q.sub, `<p>${q.spots.map((s) => s.name).join(' → ')}<br>${q.lim}초 안에 차례로 들릅니다.</p>`, '나른다', '다음에'); }
  private begin(q: Quest) { const a = this.a; this.set(q, 1); if (q.lim) { this.set(q, 1).got = []; this.clock = q.lim; this.late = false; this.things = this.things.filter((h) => { if (h.q === q) h.m?.removeFromParent(); return h.q !== q; }); } this.t = 0; a.game.sfx.discover(); if (q.spots.length) a.ui.toast(q.name, q.todo, a.ui.icon(...q.ico)); a.story.show(); a.commit(); }
  /** 돌아와 마디를 맞춘다. 두 번째부터는 규칙만 다시 일러 준다 */
  private async tune(q: Quest, l: Live) { const k = `${q.id}:back`, first = !this.a.save.talked.includes(k); await this.words(l, 'back', q.back!, !first); if (first) this.a.save.talked.push(k); if (!(await this.a.phrase.play(q.phrase!, l))) return; await this.words(l, 'fin', 4); this.finish(q); }
  /** 마침 */
  finish(q: Quest) {
    const a = this.a, g = a.game, P = g.pl.p; this.set(q, 3); this.last = null; a.power(); g.sfx.fanfare(!!q.mate); g.vfx.pillar(P, 1.8, 11, 1.8, COL.gold); g.vfx.notes({ x: P.x, y: P.y + 1.4, z: P.z }, 26, [COL.gold, COL.white, COL.rose], 0.44); a.pulse(P.x, P.z, q.mate ? 60 : 34, 2.6); g.fight.heal(60); a.ui.toast(q.gain[0], q.gain[1], a.ui.icon(...q.ico), 7); if (q.mate) a.ui.toast(`비워 둔 네 자리 ${this.mates.length} / ${MATES.length}`, this.mates.length < MATES.length ? '내쫓긴 단원이 아직 어딘가에서 박을 지키고 있습니다' : '네 사람이 모두 음을 되찾았습니다', a.ui.icon('b', 7)); a.story.show(); a.commit();
  }

  // ── 찾을 것 ──
  private place(q: Quest, i: number): Thing {
    const a = this.a, s = q.spots[i], w = a.game.world, S = w.build.sol, sp = s.top ? null : a.camps.spot(s.x, s.z, null), x = sp?.x ?? s.x, z = sp?.z ?? s.z, y = s.top ? S.floor(s.x, s.z, 400, 0).y : sp?.y ?? w.ground.at(s.x, s.z), P = PARTS[s.look]; let m: THREE.Mesh | null = null;
    if (P.length) { m = this.mesh(s.look); m.position.set(x, y + (STILL.includes(s.look) ? 0 : 1.1), z); if (s.to) m.rotation.y = Math.atan2(s.to[0] - x, s.to[1] - z); if (s.look === 'bench') { const d = Math.hypot(s.to![0] - x, s.to![1] - z); m.position.x -= ((s.to![0] - x) / d) * 1.1; m.position.z -= ((s.to![1] - z) / d) * 1.1; } w.scene.add(m); } return { q, s, i, x, y, z, m, on: s.how !== 'foe' };
  }
  /** 한 번 만든 모양은 다시 쓴다 (그림자 목록이 불어나지 않도록) */
  private pool = new Map<Look, THREE.Mesh[]>();
  private mesh(k: Look) { const L = this.pool.get(k) ?? []; this.pool.set(k, L); let m = L.find((x) => !x.parent); if (!m) { m = prop(this.a.game.stage, PARTS[k], { mask: k === 'bench' || k === 'lamp' ? 1 : 0, rough: k.startsWith('tube') || k === 'plate' ? 0.25 : 0.6 }); L.push(m); } m.rotation.set(0, 0, 0); m.visible = true; const u = (m.material as THREE.ShaderMaterial).uniforms; (u.uGlow.value as THREE.Color).setRGB(0, 0, 0); u.uMask.value = k === 'bench' || k === 'lamp' ? 1 : 0; return m; }
  /** 있어야 할 것만 세운다 */
  private sync() {
    const a = this.a, keep = new Set<Thing>(); for (const q of QUESTS) { const o = this.st(q.id); q.spots.forEach((s, i) => {
      const got = o.got.includes(i), stay = got && (s.look === 'lamp' || s.look === 'bread') || s.look === 'bench' && ch2(a), want = stay || (o.s === 1 && !got && s.how !== 'foe' && (!q.lim || (this.clock > 0 && i === o.got.length))); let h = this.things.find((x) => x.q === q && x.i === i); if (want && !h) { h = this.place(q, i); this.things.push(h); if (s.look === 'lamp' && got && i < 4) this.light(h); if (s.look === 'bread' && !got && h.m) h.m.visible = false; } if (h && (want || (s.how === 'foe' && o.s === 1 && !got))) keep.add(h);
      if (h) h.on = o.s === 1 && !got && (s.how !== 'foe' || h.on);
    }); } for (const h of this.things) if (!keep.has(h)) h.m?.removeFromParent(); this.things = this.things.filter((h) => keep.has(h));
  }
  private light(h: Thing) { if (!h.m) return; const u = (h.m.material as THREE.ShaderMaterial).uniforms; (u.uGlow.value as THREE.Color).setRGB(0.9, 0.45, 0.12); u.uMask.value = 0; this.lit.set(h, 1); }
  /** 멈춰 서서 들을 자리 */
  near(): Thing | null { const p = this.a.game.pl.p; return this.things.find((h) => h.on && h.s.how === 'use' && Math.hypot(p.x - h.x, p.z - h.z) < 2.6 && Math.abs(p.y - h.y) < 1.8) ?? null; }
  /** 귀를 기울인다: 풍경을 오래 바라본다 */
  async listen(h: Thing) {
    const a = this.a, g = a.game, pl = g.pl, [tx, tz] = h.s.to ?? [0, 0], yaw = Math.atan2(tx - h.x, tz - h.z), s = Math.sin(yaw), c = Math.cos(yaw), p = pl.p, V = (f: number, r: number, u: number) => new THREE.Vector3(p.x + s * f - c * r, Math.max(p.y + u, g.world.ground.at(p.x + s * f - c * r, p.z + c * f + s * r) + 0.5), p.z + c * f + s * r); if (this.busy) return; this.busy = true; a.scene(true); pl.yaw = yaw; pl.go('scene'); pl.sceneClip = 'Idle_Loop'; g.cam.play([{ pos: V(-3.4, 1.3, 1.9), look: V(8, 0.2, 1.3), t: 1.4, fov: 50 }, { pos: V(-5.6, 1.9, 3), look: V(40, 0, -1), t: 12, fov: 58 }]);
    const fr = h.q.id === 'fritz'; for (let k = 0; k < (fr ? 5 : 3); k++) g.sfx.note(fr ? 'hn' : 'ob', fr ? [50, 57, 62, 50, 38][k] : [69, 76, 69][k], (fr ? [0.8, 0.8, 0.8, 0.4, 0.3] : [0.4, 0.3, 0.22])[k], fr ? 0.5 : 1.6, 'sus', 0.8 + (fr ? [0, 0.35, 0.7, 1.7, 2.6][k] : k * 1.7)); await g.eng.load(['hn', 'ob']); g.vfx.ring(p, 0.6, 14, 2.6, COL.gold, 0.8); a.pulse(p.x, p.z, 46, 3.4); await a.lines([`q_${h.q.id}_note_${String(h.i + 1).padStart(2, '0')}` as LineId]); g.cam.stop(); g.cam.snap(p, yaw); pl.go('ground'); a.scene(false); this.busy = false; this.take(h, false);
  }
  private take(h: Thing, tell = true) {
    const a = this.a, g = a.game, q = h.q, o = this.set(q, 1), n = q.spots.length; if (o.got.includes(h.i)) return; o.got.push(h.i); h.on = false; const at = { x: h.x, y: h.y + 1.2, z: h.z }; this.last = q.id;
    if (h.s.look === 'lamp') { if (h.i < 4) { this.light(h); g.sfx.note('glock', 74 + [0, 4, 7, 12][h.i], 0.5, 1); } else g.sfx.note('cb', 33, 0.4, 0.3, 'pizz'); } else { g.sfx.pickup(o.got.length); if (h.s.look === 'bread') { if (h.m) h.m.visible = true; } else if (h.m && h.s.look !== 'bench') h.m.removeFromParent(); } g.vfx.notes(at, 12, [COL.gold, COL.white], 0.34); g.vfx.ring({ x: h.x, y: h.y, z: h.z }, 0.3, 4, 0.8, COL.gold); g.fight.heal(20);
    if (tell && q.note > h.i) { const s = q.foe?.parry && !this.freed ? '먹물이 걷힌 자리에 흠집 없는 활 한 자루가 놓여 있다.' : T(`q_${q.id}_note_${String(q.foe ? 3 : h.i + 1).padStart(2, '0')}` as LineId); a.ui.toast(`${h.s.name} · ${o.got.length} / ${n}`, s, '', 7 + readT(s) * 0.4); } if (o.got.length >= n) { this.set(q, 2); this.clock = -1; g.sfx.discover(); a.ui.toast(q.name, q.id === 'karl' ? '카를에게 이야기를 듣는다. 배에서 만날 수도 있습니다' : `${q.who}에게 돌아갑니다`, a.ui.icon(...q.ico)); } a.story.show(false); a.commit(); this.t = 0;
  }

  // ── 맞설 것 ──
  private lose() { if (this.foe) { const f = this.foe.f; this.foe = null; f.onDie = null; if (!f.gone) this.a.game.fight.remove(f); } }
  private raising = false; /** 베지 않고 풀어 주었다 */ private freed = false;
  private async raise(q: Quest) {
    const a = this.a, F = a.game.fight, w = q.foe!, s = a.camps.spot(w.x, w.z, null); if (!s || this.raising) return; this.raising = true; const f = await F.spawn(w.id, s.x, s.z, 0, { y: s.y + 1.2, elite: true }); this.raising = false; if (this.st(q.id).s !== 1 || this.foe) { F.remove(f); return; } this.foe = { q, f, n: 0 }; this.freed = false; f.group = [f];
    f.onDie = () => { const p = f.p, h: Thing = { q, s: q.spots[0], i: 0, x: p.x, y: F.sol.floor(p.x, p.z, p.y + 1, 0).y, z: p.z, m: this.mesh(q.spots[0].look), on: true }; h.m!.position.set(h.x, h.y + 1, h.z); a.game.world.scene.add(h.m!); this.things.push(h); this.foe = null; if (q.id === 'bruno') a.barks.shout(['q_bruno_note_02'], 1); };
  }
  event(e: FightEvent) {
    const w = this.foe; if (!w || (e.k !== 'spot' && e.k !== 'parry')) return; const id = w.q.id, B = this.a.barks; if (e.k === 'spot' && e.foe === w.f) B.shout([`q_${id}_note_01` as LineId], 1);
    else if (e.k === 'parry' && w.q.foe!.parry && w.f.alive && w.f.dist < 6) { if (e.j < 2) { this.a.hud.word('정박에 받아넘긴다', '#f6ecd6', 1.1); return; } w.n++; this.a.hud.word(`풀린 말총 ${w.n} / ${w.q.foe!.parry}`, '#f0c465', 1.4); if (w.n === 1) B.shout(['q_anton_note_02'], 1); if (w.n >= w.q.foe!.parry) { const f = w.f; this.freed = true; this.a.game.sfx.release(f.p, true); this.a.game.vfx.pillar(f.p, 1.4, 9, 1.4, COL.gold); f.die(null, 0); } }
  }

  // ── 한 화면마다 ──
  update(dt: number) {
    const a = this.a, g = a.game, P = g.pl.p; if (this.clock > 0 && !a.inScene && !a.ui.talking) { this.clock -= dt; if (this.clock <= 0) { this.clock = -1; this.late = true; this.st('mina').got.length = 0; a.ui.toast('빵이 식었습니다', '미나에게 다시 부탁해 봅니다', a.ui.icon('a', 5)); g.sfx.level(false, 0); this.t = 0; a.story.show(false); } }
    if ((this.t -= dt) <= 0) { this.t = 0.5; this.sync(); if (this.clock > 0) a.story.show(false); for (const q of QUESTS) if (q.foe && !this.foe && this.st(q.id).s === 1 && !this.things.some((h) => h.q === q && h.on) && !g.fight.boss && !a.camps.off && Math.hypot(P.x - q.foe.x, P.z - q.foe.z) < 80) void this.raise(q); if (this.foe && (this.foe.f.dist > 150 || this.foe.f.gone)) this.lose(); }
    const T0 = performance.now() / 1000; for (const h of this.things) { const d = Math.hypot(P.x - h.x, P.z - h.z); if (h.m && !STILL.includes(h.s.look) && h.m.parent) { h.m.visible = d < 170; h.m.position.y = h.y + 1.1 + Math.sin(T0 * 1.8 + h.i) * 0.1; h.m.rotation.y = T0 * 0.8 + h.i; if (d < 60 && Math.random() < dt * 1.6) g.vfx.notes({ x: h.x, y: h.y + 1.1, z: h.z }, 1, COL.gold, 0.2); } else if (h.s.look === 'bread' && h.on && Math.random() < dt * 9) g.vfx.emit({ x: h.x, y: h.y + 0.2, z: h.z }, { n: 1, kind: 8, col: COL.gold, sp: 0.5, up: 2.2, size: 0.22, life: 1, box: 0.8 }); if (this.lit.has(h) && d < 60 && Math.random() < dt * 2) g.vfx.emit({ x: h.x, y: h.y + 1.7, z: h.z }, { n: 1, kind: 0, col: COL.gold, sp: 0.2, up: 0.4, size: 0.12, life: 1, box: 0.1 }); if (h.on && h.s.how !== 'use' && !a.inScene && !a.ui.talking && d < 1.75 && Math.abs(P.y - h.y) < 1.9 && g.pl.hp > 0) { this.take(h); break; } }
  }
  /** 시계가 도는 일은 쓰러지면 처음부터 */
  fallen() { this.lose(); if (this.clock > 0) this.clock = 0.01; }

  // ── 알림 ──
  /** 할 일 아래에 붙는 한 줄 */
  line() { const q = this.now(); if (!q) return ''; const o = this.st(q.id), n = q.spots.length; return `<br><small>♪ ${o.s === 2 ? `${q.who}에게 돌아간다` : `${q.todo}${n > 1 ? ` ${o.got.length} / ${n}` : ''}${this.clock > 0 && q.lim ? ` · ${Math.ceil(this.clock)}초` : ''}`}</small>`; }
  /** 가장 가까이 손댄 일, 없으면 가까운 일 */
  now() { const L = QUESTS.filter((q) => { const s = this.st(q.id).s; return s === 1 || s === 2; }); if (!L.length) return null; const p = this.a.game.pl.p, D = (q: Quest) => { const w = this.goal(q); return Math.hypot(w.x - p.x, w.z - p.z); }, l = L.find((q) => q.id === this.last); return l ?? L.sort((x, y) => D(x) - D(y))[0]; }
  private goal(q: Quest) { const o = this.st(q.id), s = o.s === 1 ? q.spots.find((_, i) => !o.got.includes(i)) : null; return s ?? this.a.folk.where(q.id); }
  /** 지도에 찍을 것: 부탁할 사람과 찾을 자리 */
  map() { const a = this.a, L: { x: number; z: number; name: string; now: boolean }[] = []; for (const q of QUESTS) { const o = this.st(q.id), w = a.folk.where(q.id), l = a.folk.list.find((x) => x.d.id === q.id)!; if (o.s === 3 || (o.s === 0 && (!q.open(a) || a.folk.frozen(l)))) continue; if (o.s === 1 && q.spots.length && !(q.lim && this.clock < 0)) q.spots.forEach((s, i) => { if (!o.got.includes(i)) L.push({ x: s.x, z: s.z, name: s.name, now: true }); }); else L.push({ x: w.x, z: w.z, name: q.who, now: o.s > 0 }); } return L; }
  marks(): Mark[] {
    const a = this.a, p = a.game.pl.p, L: Mark[] = [], cur = this.now(), D = (x: number, z: number) => Math.hypot(p.x - x, p.z - z); for (const q of QUESTS) { const o = this.st(q.id), w = a.folk.where(q.id); if (o.s === 3) continue; if (o.s === 0) { if (q.open(a) && D(w.x, w.z) < (q.mate ? 230 : 95) && (q.mate || a.music.at(w.x, w.z) < 0.4)) L.push({ ...w, kind: 'talk', label: q.who }); continue; }
      const far = q === cur; if (o.s === 2 || !q.spots.length || (q.lim && this.clock < 0)) { if (far || D(w.x, w.z) < 260) L.push({ ...w, kind: 'talk', label: q.who, far }); continue; } if (this.foe?.q === q) { const f = this.foe.f; L.push({ x: f.p.x, y: f.p.y + 2.8, z: f.p.z, kind: 'note', label: q.spots[0].name, far }); continue; } const T = this.things.filter((h) => h.q === q && h.on); if (T.length) { for (const h of T) if (far || D(h.x, h.z) < 200) L.push({ x: h.x, y: h.y + (h.s.look === 'lamp' ? 2.4 : 1.9), z: h.z, kind: 'note', label: h.s.name, far }); } else if (q.foe) L.push({ x: q.foe.x, y: a.game.world.ground.at(q.foe.x, q.foe.z) + 2.4, z: q.foe.z, kind: 'note', label: q.spots[0].name, far });
    } return L;
  }
}
