import { SCRIPT } from './script.ts';

export type LineId = keyof typeof SCRIPT;
/** 대화 한 줄. me는 말하는 이가 아니라 지휘자의 속말 */
export type Said = string | { me: string };
const two = (n: number) => String(n).padStart(2, '0');
/** 대본의 글 */
export const T = (id: LineId): string => SCRIPT[id][1];
/** 말하는 이. 속말과 해설과 안내에는 이름이 없다 */
export const by = (id: LineId) => { const w = SCRIPT[id][0]; return (['자막', '해설', '안내'] as string[]).includes(w) ? '' : w; };
/** 머리가 같은 줄 a번부터 b번까지 */
export const ids = (head: string, a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => (head + two(a + i)) as LineId);
export const seq = (head: string, a: number, b: number) => ids(head, a, b).map(T);
/** 대화로 읽는 줄들. 사이에 낀 자막은 속말이 된다 */
export const say = (head: string, a: number, b: number): Said[] => ids(head, a, b).map((id) => (by(id) ? T(id) : { me: T(id) }));
/** '제3장 · 이름 — 악상' */
export const title = (id: LineId): [string, string] => { const [a, b = ''] = T(id).split(' — '); return [a, b]; };
/** '[이름] 이름 — 글'에서 이름과 글 */
export const perk = (id: LineId): [string, string] => { const m = /^(?:\[(.+?)\] )?(?:(.+?) — )?(.+)$/.exec(T(id))!; return [m[2] ?? m[1] ?? '', m[3]]; };
/** 악보 낱장의 뒷면: [어디에 누가, 글] */
export const pageText = (i: number) => SCRIPT[`page_${two(i)}` as LineId] as readonly [string, string];
export type BoxLine = Extract<LineId, `box_${string}`>;
export const boxText = (id: string): string => SCRIPT[id as BoxLine]?.[1] ?? '';
/** 글을 읽는 데 걸리는 시간 (초) */
export const readT = (s: string) => 1.6 + s.replace(/<[^>]*>/g, '').length * 0.085;
