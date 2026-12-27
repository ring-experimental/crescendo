import type { Quality } from '../gfx/stage.ts';

/** 이어하기 자료. 브라우저 안(localStorage)에만 남는다 */
export type Save = { v: 1; step: string; towers: string[]; camps: string[]; boss: string[]; boxes: string[]; pages: number[]; heard: string[]; seen: string[]; talked: string[]; hour: number; pos: [number, number, number, number]; /** 되살아날 자리 */ cp: [number, number, number, number]; hp: number; playT: number; at: number; deaths: number; best: number; kills: number; perfects: number; /** 질주의 최고 기록 (초) */ races: Record<string, number>; /** 만난 적들 (악보첩 인물 쪽) */ met: string[]; /** 곁이야기: s 1 부탁을 받음, 2 다 모음, 3 마침 · got 찾은 것 */ quests: Record<string, { s: number; got: number[] }>; /** 울린 늘임표 */ fers: number[] };
export type Settings = { all: number; music: number; sfx: number; amb: number; sens: number; invert: boolean; /** 박자 폭 */ ease: number; /** 소리 지연 보정 (ms) */ offset: number; /** 받는 피해 */ hard: number; q: Quality; paint: number; shake: number; beat: boolean };
/** 시험할 때는 주소에 ?slot=이름 을 붙여 저장 칸을 따로 쓴다 */
const Q = new URLSearchParams(location.search).get('slot'), K = 'crescendo.save.v1' + (Q ? '.' + Q : ''), S = 'crescendo.settings.v1' + (Q ? '.' + Q : '');
export const fresh = (): Save => ({ v: 1, step: 'look', towers: [], camps: [], boss: [], boxes: [], pages: [], heard: [], seen: [], talked: [], hour: 5.7, pos: [0, 0, 0, 0], cp: [0, 0, 0, 0], hp: 100, playT: 0, at: 0, deaths: 0, best: 0, kills: 0, perfects: 0, races: {}, met: [], quests: {}, fers: [] });
export const DEF: Settings = { all: 0.9, music: 0.85, sfx: 0.85, amb: 0.8, sens: 1, invert: false, ease: 1.2, offset: 0, hard: 1, q: 2, paint: 1, shake: 1, beat: false };
const get = <T>(k: string): T | null => { try { const s = localStorage.getItem(k); return s ? (JSON.parse(s) as T) : null; } catch { return null; } };
const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const loadSave = () => { const s = get<Save>(K); return s && s.v === 1 ? { ...fresh(), ...s } : null; };
export const writeSave = (s: Save) => { s.at = Date.now(); return put(K, s); };
export const dropSave = () => { try { localStorage.removeItem(K); } catch { /* 저장을 막아 둔 브라우저 */ } };
export const loadSettings = (): Settings => ({ ...DEF, ...(get<Partial<Settings>>(S) ?? {}) });
export const writeSettings = (s: Settings) => put(S, s);
