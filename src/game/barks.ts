import type { FightEvent } from '../combat/fight.ts';
import { clamp } from '../core/math.ts';
import type { Voice } from '../ui/ui.ts';
import type { App } from './app.ts';
import { by, ids, type LineId, readT, T } from './lines.ts';

/** 외치는 이마다의 악기 */
const VOICE: Record<string, Voice> = { 산왕: { i: 'bn', k: 38 }, 오딜: { i: 'ob', k: 69 }, 발키리: { i: 'hn', k: 55 }, 대침묵: { i: 'vc', k: 40 }, 브루노: { i: 'bn', k: 43 }, 클라라: { i: 'va', k: 67 }, 프리츠: { i: 'hn', k: 50 }, 마르타: { i: 'ob', k: 69 } };
const A = 'ch2_troll_02_', B = 'ch2_odile_02_', C1 = 'ch2_valk_b1_', C2 = 'ch2_valk_b2_', C3 = 'ch2_valk_b3_', D = 'ch4_castle_02_', L = (h: string, ...n: number[]) => n.flatMap((i) => ids(h, i, i));
/**
 * 싸움의 대목마다 외칠 말. 열쇠는 '수호자.대목.국면', 여러 묶음이면 번갈아 쓴다
 *   대목: 기술 이름(boss.ts의 moves) · phase 국면이 바뀜 · stun 기절 · open 큰 빈틈 · good 정박을 이어 침 · parry 받아넘김 · swell 셈여림이 자람 · full 투티를 부를 수 있음 · down 지휘자가 쓰러짐
 */
const CUES: Record<string, LineId[][]> = {
  'troll.stomp.1': [L(A, 1, 3)], 'troll.sweep.1': [L(A, 2)], 'troll.slam.1': [L(A, 2)], 'troll.charge.1': [L(A, 4)], 'troll.phase.2': [L(A, 6)], 'troll.stomp.2': [L(A, 7), L(A, 10)], 'troll.rocks.2': [L(A, 10)], 'troll.slam.2': [L(A, 8)], 'troll.charge.2': [L(A, 9)], 'troll.phase.3': [L(A, 11)], 'troll.stomp.3': [L(A, 12)], 'troll.good.3': [L(A, 13)], 'troll.charge.3': [L(A, 14)], 'troll.stun': [L(A, 15, 16)], 'troll.down': [L(A, 17)],
  'odile.spin.1': [L(B, 1)], 'odile.fan': [L(B, 3)], 'odile.jete.1': [L(B, 4)], 'odile.parry': [L(B, 5)], 'odile.good.1': [L(B, 5)], 'odile.phase.2': [L(B, 6)], 'odile.sky': [L(B, 7)], 'odile.phase.3': [L(B, 9, 10)],
  'valkyrie.rush.1': [L(C1, 1)], 'valkyrie.bolt.1': [L(C1, 2)], 'valkyrie.rings': [L(C1, 4)], 'valkyrie.phase.2': [L(C2, 1)], 'valkyrie.rush.2': [L(C2, 2)], 'valkyrie.bolt.2': [L(C2, 3)], 'valkyrie.bolt.3': [L(C2, 3)], 'valkyrie.phase.3': [L(C3, 1)], 'valkyrie.swoop.3': [L(C3, 2)], 'valkyrie.open.3': [L(C3, 3)],
  'silence.fate.1': [L(D, 1, 2)], 'silence.fate.2': [L(D, 1, 2)], 'silence.fate.3': [L(D, 1, 2)], 'silence.rain.1': [L(D, 4)], 'silence.rain.2': [L(D, 4)], 'silence.rain.3': [L(D, 4)], 'silence.blink.1': [L(D, 5)], 'silence.blink.2': [L(D, 5)], 'silence.blink.3': [L(D, 5)], 'silence.phase.2': [L(D, 6, 7)], 'silence.phase.3': [L(D, 8)], 'silence.rest': [L(D, 9, 10)], 'silence.swell.4': [L('ch4_castle_03_', 8)],
};
/** 같은 열쇠에 처음 한 번 띄우는 조작 안내 */
const GUIDE: Record<string, LineId> = { 'troll.charge': 'ch2_troll_02_05', 'odile.fan': 'ch2_odile_02_02', 'odile.jete.2': 'ch2_odile_02_08', 'odile.jete.3': 'ch2_odile_02_08', 'odile.full.3': 'ch2_odile_02_11', 'valkyrie.swoop': 'ch2_valk_b1_03', 'silence.fate': 'ch4_castle_02_03', 'silence.rest': 'ch4_castle_02_11', 'silence.full.4': 'ch4_castle_03_09' };
/** 하던 말을 끊고라도 들려야 하는 대목 */
const LOUD = ['phase', 'stun', 'rest', 'down'];
/** 환희의 합창 속에서, 되찾은 단원들이 한마디씩 얹는다 */
const JOY: Record<string, LineId> = { bruno: 'q_joy_01', clara: 'q_joy_02', fritz: 'q_joy_03', marta: 'q_joy_04' };
type Thought = { key: string; list: LineId[]; ok?: () => boolean };

/** 놀이를 멈추지 않는 말: 싸우며 외치는 말과, 걸으며 스치는 속말 */
export class Barks {
  private a: App; private line: LineId | null = null; private t = 0; private pri = 0; private rest: LineId[] = []; private gap = 0; private turn: Record<string, number> = {}; private at: Record<string, number> = {}; private now = 0; private q: Thought[] = []; private th: Thought | null = null; private run = 0;
  constructor(a: App) { this.a = a; }
  /** 화면을 비운다. all이면 기다리던 속말까지 */
  clear(all = false) { this.line = null; this.rest = []; this.pri = 0; this.gap = 0; this.a.ui.bark(); if (this.th) { if (!all) this.q.unshift(this.th); this.th = null; } if (all) { this.q = []; this.at = {}; this.run = 0; } }
  /** 외친다. pri 1은 조용할 때만, 2는 하던 말을 끊고 */
  shout(list: LineId[], pri = 2) { if (pri < 2 && ((this.line && !this.th) || this.gap > 0)) return false; if (this.line && pri < this.pri) return false; if (this.th) { this.q.unshift(this.th); this.th = null; } this.pri = pri; this.rest = [...list]; this.next(); return true; }
  /** 처음 한 번만, 조용해지면 떠올린다. ok가 거짓이 되면 때를 놓친 것 */
  think(key: string, list: LineId[], ok?: () => boolean) { if (this.done(key) || this.th?.key === key || this.q.some((x) => x.key === key)) return; this.q.push({ key, list: [...list], ok }); }
  done(key: string) { return this.a.save.seen.includes('s-' + key); }
  /** 처음이면 적어 두고 참을 돌려준다 */
  first(key: string) { if (this.done(key)) return false; this.a.save.seen.push('s-' + key); return true; }
  private next() {
    const id = this.rest.shift(); if (!id) { this.line = null; this.a.ui.bark(); this.gap = this.th ? 0.8 : this.pri > 1 ? 1.6 : 3; this.pri = 0; if (this.th) { this.first(this.th.key); this.th = null; } return; }
    const w = by(id), s = T(id), v = VOICE[w]; this.line = id; this.t = this.th ? readT(s) + 0.6 : clamp(1.3 + s.length * 0.075, 1.9, 4.4); this.a.ui.bark(s, w, !this.th); if (v) for (let i = 0; i < 4; i++) this.a.game.sfx.later(i * 0.11, () => { if (this.line === id) this.a.game.sfx.voice(v.i, v.k); }); if (this.th) this.th.list = [id, ...this.rest];
  }
  // ── 싸움의 소식 ──
  event(e: FightEvent) {
    const F = this.a.game.fight, b = F.boss as (typeof F.boss & { id: string; phase: number }) | null; if (e.k === 'boss') { this.cue(e.id, e.what, e.ph); return; } if (!b || this.a.inScene) return;
    if (e.k === 'parry') this.cue(b.id, 'parry', b.phase); else if (e.k === 'judge' && e.what === 'attack') { this.run = e.j === 2 ? this.run + 1 : 0; if (this.run === 3) { this.run = 0; this.cue(b.id, 'good', b.phase); } } else if (e.k === 'level' && e.up) { if (e.l >= F.tutAt) this.cue(b.id, 'full', b.phase); if (e.l >= 4) this.cue(b.id, 'swell', b.phase); }
  }
  cue(id: string, what: string, ph: number) {
    const k = `${id}.${what}`, full = `${k}.${ph}`, g = GUIDE[full] ?? GUIDE[k]; if (g) this.a.tip(g, T(g), 9); const key = CUES[full] ? full : k, joy = full === 'silence.swell.4' ? this.a.quests.mates.map((m) => [JOY[m]]) : [], C = joy.length ? [...CUES[key], ...joy] : CUES[key]; if (!C) return; const loud = LOUD.includes(what); if (!loud && this.now - (this.at[key] ?? -99) < (joy.length ? 9 : 24)) return;
    const n = this.turn[key] ?? 0; if (this.shout(C[n % C.length], loud ? 2 : 1)) { this.turn[key] = n + 1; this.at[key] = this.now; }
  }
  update(dt: number) {
    this.now += dt; const a = this.a, F = a.game.fight, hush = a.inScene || a.ui.talking || a.ui.telling || a.race.on || a.game.pl.state === 'dead'; if (this.th && hush) { this.clear(); this.gap = 0.8; return; }
    if (this.line) { if ((this.t -= dt) <= 0) this.next(); return; } if (this.gap > 0) { this.gap -= dt; return; } if (hush || F.inCombat || F.boss || !this.q.length) return;
    const x = this.q.shift()!; if (x.ok && !x.ok()) { this.first(x.key); return; } this.th = x; this.pri = 0; this.rest = [...x.list]; this.next();
  }
}
