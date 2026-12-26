/** 화음표: 악기마다 어떤 소리를 낼지 적어 두고, 화음 이름의 줄로 반주를 펼친다 */
export type Voi = Record<string, Record<string, string>>;
export const seq = (v: Voi, chords: string, who: string, f: (x: string, c: string) => string) => chords.trim().split(/\s+/).map((c) => { const x = v[c]?.[who]; if (x === undefined) throw new Error(`화음표에 없음: ${c}.${who}`); return f(x, c); }).join(' | ') + ' |';
export const rep = (n: number, s: string) => Array(n).fill(s).join(' ');
