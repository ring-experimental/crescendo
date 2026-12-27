import * as THREE from 'three';
import { makeBody, type Body } from '../combat/bodies.ts';
import { dampAngle } from '../core/math.ts';
import { F as SF } from '../world/solids.ts';
import { box, type Part, prop, REDC, WOOD } from '../gfx/props.ts';
import type { App } from './app.ts';
import type { Voice } from '../ui/ui.ts';
import { ids, type LineId, type Said, say, T } from './lines.ts';

/** 악단석의 의자 */
const CHAIR: Part[] = [[box(0.46, 0.05, 0.44), REDC, 0, 0.42, 0], ...[-1, 1].flatMap((s): Part[] => [[box(0.045, 0.42, 0.045), WOOD, s * 0.2, 0.2, 0.19], [box(0.045, 0.98, 0.045), WOOD, s * 0.2, 0.48, -0.2, -0.06]]), [box(0.42, 0.13, 0.03), WOOD, 0, 0.86, -0.225, -0.06], [box(0.42, 0.06, 0.03), WOOD, 0, 0.66, -0.21, -0.06]];
const F_PASS = SF.pass | SF.over;
/** key는 저장에 남는 이름이라 바꾸지 않는다. 없으면 'say' */
type Line = { key?: string; when?: (a: App) => boolean; say: Said[] };
export type Person = { id: string; body: string; name: string; role: string; x: number; z: number; yaw: number; clip: string; voice: Voice; /** 침묵 속에서도 깨어 있다 */ awake?: boolean; lines: Line[]; frozen?: string; tint?: [number, number, number]; tint2?: [number, number, number]; scale?: number; /** 얼어 있을 때 벌린 입 */ gape?: number; /** 이때만 그 자리에 있다 */ when?: (a: App) => boolean; /** 땅이 아니라 구조물 위에 선다 */ up?: boolean; /** 의자에 앉아 있다. 의자는 사람이 없어도 놓여 있다 */ sit?: boolean };
const won = (a: App) => a.save.boss.filter((b) => b !== 'silence').length, did = (b: string) => (a: App) => a.save.boss.includes(b), told = (k: string) => (a: App) => a.save.talked.includes(k), at = (s: string) => (a: App) => a.story.cur.id === s, all = (...f: ((a: App) => boolean)[]) => (a: App) => f.every((q) => q(a)), not = (f: (a: App) => boolean) => (a: App) => !f(a);
/** 마을의 되찾은 악장 수에 맞춘 로자의 말. 망토를 받은 뒤부터 */
const sung = (n: number) => (a: App) => a.story.past('rosa2') && won(a) >= n;
/** 모든 것이 끝난 뒤의 이야기. 질주를 권하는 이는 한 번 하고 나면 다시 질주 이야기로 돌아간다 */
const after = (id: string, host = false): Line => ({ key: 'end', when: host ? all(did('silence'), not(told(id + ':end'))) : did('silence'), say: say(`ch5_${id}_`, 1, 3) });
const run = (id: string, race: LineId[], ...need: ((a: App) => boolean)[]): Line => ({ key: 'race', when: all(told(id), ...need), say: race.map(T) });
const F = (id: string, body: string, name: string, role: string, x: number, z: number, yaw: number, clip: string, i: string, k: number, lines: Line[], frozen: string, tint: [number, number, number], tint2: [number, number, number]): Person => ({ id, body, name, role, x, z, yaw, clip, voice: { i, k }, lines, frozen, tint, tint2 });
export const PEOPLE: Person[] = [
  { id: 'rosa', body: 'npc_bell', name: '로자', role: '대성당의 종지기', x: 378, z: 92, yaw: -2.2, clip: 'Idle_Loop', voice: { i: 'cl', k: 57 }, awake: true, lines: [
    { key: '0', when: did('silence'), say: say('ch5_rosa_', 1, 3) }, { key: '1', when: sung(3), say: say('ch2_rosa_b3_', 1, 3) }, { key: 'b2', when: sung(2), say: say('ch2_rosa_b2_', 1, 3) }, { key: 'b1', when: sung(1), say: say('ch2_rosa_b1_', 1, 3) },
    { key: '2', when: (a) => a.save.towers.includes('belfry'), say: say('ch1_rosa2_01_', 1, 6) }, { key: '3', say: say('ch1_rosa_01_', 1, 5) }] },
  { id: 'anton', body: 'npc_luthier', name: '안톤', role: '현악기 장인', x: 318, z: 84, yaw: 0.4, clip: 'Idle_FoldArms_Loop', voice: { i: 'vc', k: 50 }, lines: [{ key: '0', when: (a) => a.save.pages.length >= 12, say: say('ch5_anton_12_', 1, 3) }, { key: 'end', when: did('silence'), say: say('ch5_anton_', 1, 3) }, { say: say('ch1_folk_01_', 1, 5) }], frozen: T('ch1_town_01_03') },
  { ...F('mina', 'npc_folk_a', '미나', '빵집 딸', 370.6, 88.6, 1.2, 'Idle_Talking_Loop', 'fl', 74, [after('mina'), { say: say('ch1_folk_01_', 6, 7) }], T('ch1_town_01_04'), [0.9, 0.34, 0.34], [0.98, 0.9, 0.74]), gape: 0.7 },
  F('otto', 'npc_folk_b', '오토', '굴뚝 청소부', 380, 104, -0.6, 'Idle_FoldArms_Loop', 'bn', 48, [after('otto', true), run('otto', ids('race_roofs_ask_', 1, 2)), { say: say('ch1_folk_01_', 8, 10) }], T('ch1_town_01_05'), [0.34, 0.42, 0.36], [0.5, 0.36, 0.24]),
  F('liesl', 'npc_folk_a', '리즐', '무용수', 364.6, 80.6, 2, 'Dance_Loop', 'ob', 70, [after('liesl'), { key: 'swan', when: all(told('liesl'), at('three'), not(did('odile'))), say: say('ch2_odile_01_', 1, 3) }, { key: 'free', when: did('odile'), say: say('ch1_folk_01_', 11, 11) }, { say: say('ch1_folk_01_', 11, 12) }], T('ch1_town_01_06'), [0.36, 0.5, 0.78], [0.96, 0.94, 0.9]),
  F('karl', 'npc_folk_b', '카를', '뱃사공', 258, 66, -1.5, 'Idle_Loop', 'hn', 50, [after('karl'), { key: 'ford', when: all(told('karl'), at('three'), not(did('odile'))), say: say('ch2_odile_01_', 4, 5) }, { say: say('ch1_folk_01_', 13, 14) }], T('ch1_town_01_07'), [0.28, 0.36, 0.56], [0.6, 0.5, 0.36]),
  F('greta', 'npc_folk_a', '그레타', '빨래하던 사람', 302, 40, 1.2, 'Idle_Talking_Loop', 'va', 60, [after('greta'), { say: say('ch1_folk_01_', 15, 16) }], T('ch1_town_01_08'), [0.56, 0.68, 0.5], [0.96, 0.9, 0.8]),
  F('hans', 'npc_folk_b', '한스', '숲지기', -440, 30, 0.6, 'Idle_FoldArms_Loop', 'bn', 45, [{ key: 'end', when: did('troll'), say: say('ch5_hans_', 1, 3) }, { say: say('ch2_troll_01_', 4, 8) }], T('ch2_troll_01_03'), [0.36, 0.44, 0.24], [0.48, 0.32, 0.2]),
  F('elsa', 'npc_folk_a', '엘자', '천문학자', 58, -590, -2, 'Idle_Loop', 'glock', 79, [after('elsa', true), run('elsa', ids('race_stars_ask_', 1, 2), did('valkyrie')), { key: 'sky', when: did('valkyrie'), say: [...say('ch2_valk_elsa_', 1, 1), ...say('ch2_valk_elsa_', 5, 5)] }, { say: say('ch2_valk_elsa_', 1, 5) }], T('ch2_valk_elsa_frz'), [0.3, 0.34, 0.6], [0.92, 0.92, 0.96]),
  F('peter', 'npc_folk_b', '페터', '풍차지기', -122, 410, -2.4, 'Idle_Loop', 'cl', 55, [after('peter', true), run('peter', ids('race_arches_ask_', 1, 2)), { say: say('ch0_faith_01_', 4, 7) }], '밀가루 자루를 진 채 멈춰 있다. 흩날린 밀가루가 점으로 찍혀 있다.', [0.8, 0.76, 0.66], [0.46, 0.36, 0.3]),
  // 초연 사흘 전에 내쫓긴 네 단원. 몸에 밴 음 하나를 붙들어 굳지 않았다
  ...([['bruno', '브루노', '팀파니 주자', 'npc_folk_b', -470, 108, 2.5, 'Idle_FoldArms_Loop', 'bn', 40, [0.3, 0.2, 0.14], [0.2, 0.2, 0.22], [6.2, 4.4]], ['clara', '클라라', '제2바이올린 수석', 'npc_folk_a', 250, -64, -1.6, 'Idle_Loop', 'va', 62, [0.2, 0.26, 0.4], [0.3, 0.28, 0.34], [8.5, 3.2]], ['fritz', '프리츠', '호른 주자', 'npc_luthier', -268, -332, 0.6, 'Idle_FoldArms_Loop', 'hn', 48, undefined, undefined, [11.5, 3.2]], ['marta', '마르타', '오보에 수석', 'npc_folk_a', -92, -250, 0.4, 'Idle_Loop', 'ob', 69, [0.42, 0.2, 0.26], [0.8, 0.74, 0.62], [13.8, 4.4]]] as const).flatMap(([id, name, role, body, x, z, yaw, clip, i, k, t1, t2, seat]): Person[] => {
    const base = { body, name, role, voice: { i, k }, awake: true, tint: t1 as Person['tint'], tint2: t2 as Person['tint'] }, sat = (a: App) => a.save.towers.includes('pavilion') && a.quests.done(id);
    return [{ ...base, id, x, z, yaw, clip, lines: [], when: (a) => a.story.past('rosa2') && !sat(a) }, { ...base, id: id + '@', x: seat[0], z: seat[1], yaw: Math.atan2(10 - seat[0], 8.4 - seat[1]), clip: 'Sitting_Idle_Loop', up: true, sit: true, when: sat, lines: [{ key: 'end', when: did('silence'), say: say(`q_${id}_end_`, 1, 2) }, { key: 'sit', say: say(`q_${id}_sit_`, 1, 2) }] }];
  }),
];
export type Live = { d: Person; b: Body | null; y: number; busy: boolean; yaw: number; tt: number; /** 깨어나 또렷해졌나 */ clear?: boolean; /** 잠깐 자리를 비웠다 */ away?: boolean };
/** 마을 사람들. 침묵 속에서는 그리다 만 그림으로 멈춰 있다 */
export class Folk {
  a: App; list: Live[]; private t = 0; private beat = 0;
  constructor(a: App) { this.a = a; this.list = PEOPLE.map((d) => ({ d, b: null, y: 0, busy: false, yaw: d.yaw, tt: 0 })); const w = a.game.world; for (const d of PEOPLE) if (d.sit) { const m = prop(a.game.stage, CHAIR); m.position.set(d.x, w.build.sol.floor(d.x, d.z, w.ground.at(d.x, d.z) + 3, 0).y, d.z); m.rotation.y = d.yaw; w.scene.add(m); } }
  frozen(l: Live) { return !l.d.awake && this.a.music.at(l.d.x, l.d.z) > 0.4; }
  private async rise(l: Live) { l.busy = true; const g = this.a.game, s = (l.d.up ? { x: l.d.x, y: g.world.build.sol.floor(l.d.x, l.d.z, g.world.ground.at(l.d.x, l.d.z) + 3, 0).y, z: l.d.z } : this.a.camps.spot(l.d.x, l.d.z, null)) ?? { x: l.d.x, y: g.world.ground.at(l.d.x, l.d.z), z: l.d.z }; const C = (t?: [number, number, number]) => new THREE.Color(...(t ?? [0.7, 0.6, 0.5])).convertSRGBToLinear(); const b = await makeBody(g.cast, l.d.body, g.db, g.stage, { mask: l.d.awake ? 0 : 1, tint: l.d.tint ? { tint_a: C(l.d.tint), tint_b: C(l.d.tint2) } : undefined, scale: l.d.scale }); l.d.x = s.x; l.d.z = s.z; l.y = s.y; b.root.position.set(s.x, s.y, s.z); b.root.rotation.y = l.yaw; b.play(l.d.clip, 0); if (this.frozen(l)) b.mien?.(l.d.gape ?? 0, 0); b.update(0.2 + Math.random(), 0); g.world.scene.add(b.root); l.b = b; l.busy = false; }
  near() { const p = this.a.game.pl.p; let r: Live | null = null, bd = 2.4; for (const l of this.list) if (l.b && !l.away) { const d = Math.hypot(p.x - l.d.x, p.z - l.d.z); if (d < bd && Math.abs(p.y - l.y) < 1.6) { bd = d; r = l; } } return r; }
  where(id: string) { const l = this.list.find((x) => x.d.id === id)!; return { x: l.d.x, y: (l.y || this.a.game.world.ground.at(l.d.x, l.d.z)) + 2.1, z: l.d.z }; }
  /** 두 사람이 잘 보이는 자리를 골라 어깨너머로 비춘다 */
  frame(l: Live) {
    const g = this.a.game, S = g.world.build.sol, p = g.pl.p, H = 1.52, d = Math.hypot(l.d.x - p.x, l.d.z - p.z) || 1, yaw = Math.atan2(l.d.x - p.x, l.d.z - p.z), at = (r: number, w: number, u: number) => new THREE.Vector3(l.d.x + Math.sin(yaw + w) * r, l.y + u, l.d.z + Math.cos(yaw + w) * r), look = new THREE.Vector3((l.d.x * 3 + p.x) / 4, l.y + H - 0.12, (l.d.z * 3 + p.z) / 4); g.pl.yaw = yaw;
    let best: THREE.Vector3 | null = null, w1 = 0, bd = 0; for (const w of [2.62, -2.62, 2.2, -2.2, 1.6, -1.6, 0.9, -0.9]) { const c = at(d + 1.25, w, H + 0.18), v = c.clone().sub(look), L = v.length(); v.divideScalar(L); const t = Math.min(L, S.ray(look.x, look.y, look.z, v.x, v.y, v.z, L + 0.3, F_PASS).t - 0.3); if (t > bd + 0.25) { bd = t; best = look.clone().addScaledVector(v, Math.min(L, t)); w1 = w; } if (t >= L) break; }
    if (!best || bd < 1.2) return; const c2 = best.clone().add(at(0.35, w1 + 1.5, 0).sub(at(0, 0, 0))); g.cam.play([{ pos: best, look, t: 0, fov: 40 }, { pos: c2, look, t: 24, fov: 37 }]);
  }
  /** 마주 서서 이 말들을 한다 */
  async words(l: Live, list: Said[]) { l.tt = 1; this.frame(l); await this.a.ui.say(l.d.name, l.d.role, list, l.d.voice); this.a.game.cam.stop(); l.tt = 0; }
  /** 새로 할 말이 있으면 그 말부터, 다음은 곁이야기, 카를이면 배 */
  async talk(l: Live) {
    const a = this.a, d = l.d; if (this.frozen(l)) { await a.ui.say('…', '', [d.frozen ?? '멈춰 있다.'], { i: 'harp', k: 57 }); return; } const L = d.lines.find((x) => !x.when || x.when(a)), key = `${d.id}:${L?.key ?? 'say'}`, Q = a.quests.of(d.id), live = a.quests.live(d.id), boat = d.id === 'karl' && a.ferry.open; if (!a.save.talked.includes(d.id)) a.save.talked.push(d.id);
    const heard = a.save.talked.includes(key), busy = live && a.quests.st(Q!.id).s > 0; if (L && !busy && !(heard && (live || boat))) { await this.words(l, L.say); if (!heard) a.save.talked.push(key); } else if (!L && Q && !live) await this.words(l, say(`q_${d.id}_aft_`, 1, 2)); if (live) await a.quests.talk(l); if (boat && !a.inScene) await a.ferry.offer('town'); a.commit();
  }
  update(dt: number) {
    const g = this.a.game, p = g.pl.p; this.beat += dt; this.t -= dt; if (this.t <= 0) { this.t = 0.6; for (const l of this.list) { const d = Math.hypot(p.x - l.d.x, p.z - l.d.z); const here = !l.d.when || l.d.when(this.a); if (here && !l.b && !l.busy && d < 85) void this.rise(l); else if (l.b && (d > 120 || (!here && d > 40))) { l.b.dispose(); l.b = null; l.clear = false; } if (l.b) { l.b.lod(d > 26 ? 1 : 0); l.b.root.visible = !l.away; } } }
    for (const l of this.list) { if (!l.b) continue; const fz = this.frozen(l); if (fz === !!l.clear) { l.clear = !fz; if (!l.d.awake) for (const m of l.b.mats) m.uniforms.uMask.value = fz ? 1 : 0; } if (fz) continue; const d = Math.hypot(p.x - l.d.x, p.z - l.d.z), y = !l.d.sit && (l.tt || d < 3.4) ? Math.atan2(p.x - l.d.x, p.z - l.d.z) : l.d.yaw; if (l.d.clip !== 'Dance_Loop' || l.tt) l.yaw = dampAngle(l.yaw, y, 4, dt); l.b.root.rotation.y = l.yaw; l.b.mien?.(l.tt ? this.a.ui.mouth : 0, l.tt || d < 4 ? 0.85 : 0.3); l.b.play(l.tt ? (l.d.sit ? 'Sitting_Talking_Loop' : 'Idle_Talking_Loop') : l.d.clip, 0.3); l.b.update(dt, g.fight.beat); }
  }
}
