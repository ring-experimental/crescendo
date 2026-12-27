import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/cormorant-garamond/latin-600-italic.css';
import '@fontsource/cormorant-garamond/latin-700-italic.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import './style.css';
import type { Piece } from '../audio/score.ts';
import type { Sfx } from '../audio/sfx.ts';
import type { Act, Input, PadKind } from '../core/input.ts';
import { BASE } from '../core/pack.ts';
import { readT, type Said } from '../game/lines.ts';

const KEY: Record<Act, string> = { jump: 'Space', sprint: 'Shift', roll: 'C', attack: '왼쪽 클릭', guard: '오른쪽 클릭', shoot: 'Q', use: 'E', tutti: 'R', lock: 'F', map: 'M', book: 'Tab', menu: 'Esc', heavy: 'V' };
const PADK: Record<Act, string> = { jump: 'A', roll: 'B', attack: 'X', use: 'Y', shoot: 'LB', guard: 'RB', sprint: 'RT', lock: 'R3', map: 'View', menu: 'Menu', tutti: '↑', book: '↓', heavy: 'X' };
/** 플레이스테이션 단추의 도형. 글꼴마다 크기가 달라 그림으로 넣는다 (hint가 innerHTML과 견주므로 닫는 태그까지 적는다) */
const ps = (d: string) => `<svg viewBox="0 0 12 12"><path d="${d}"></path></svg>`, CROSS = ps('M2.4 2.4l7.2 7.2M9.6 2.4l-7.2 7.2'), CIRCLE = ps('M6 1.7a4.3 4.3 0 1 0 0 8.6a4.3 4.3 0 1 0 0-8.6z'), SQUARE = ps('M2.3 2.3h7.4v7.4h-7.4z'), TRIANGLE = ps('M6 1.6l4.7 8.1h-9.4z');
const DS5: Record<Act, string> = { ...PADK, jump: CROSS, roll: CIRCLE, attack: SQUARE, use: TRIANGLE, heavy: SQUARE, shoot: 'L1', guard: 'R1', sprint: 'R2', map: 'Create', menu: 'Options' };
const PADS: Record<PadKind, Record<Act, string>> = { xbox: PADK, ds5: DS5, ds4: { ...DS5, map: 'Share' } };
export const el = (tag: string, cls = '', html = '', to?: HTMLElement) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; to?.append(e); return e; };
const wait = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));

export type Voice = { i: string; k: number };
/** 화면 위의 글과 그림. 세계 위에 그리는 것은 hud.ts, 차림표는 menus.ts */
export class UI {
  root = document.getElementById('ui')!; inp: Input; sfx: Sfx | null = null; hudC: HTMLCanvasElement; private q: HTMLElement; private hints: HTMLElement; private pr: HTMLElement; private ar: HTMLElement; private nw: HTMLElement; private ts: HTMLElement; private tk: HTMLElement; private st: HTMLElement; private cd: HTMLElement; private dd: HTMLElement; private vl: HTMLElement; private rl: HTMLElement; private go: (() => void) | null = null; private prNow = ''; private hs = new Map<string, HTMLElement>(); talking = false; /** 이야기 그림이나 두루마리가 떠 있다 */ telling = false; private cp!: HTMLElement; private cpT = 0; private bk: HTMLElement; private nwT = 0; private ak: HTMLElement; private sk: HTMLElement; private askEnd: ((v: boolean) => void) | null = null; private askT = 0;
  constructor(inp: Input) {
    this.inp = inp; const R = this.root; this.hudC = el('canvas', 'hud', '', R) as HTMLCanvasElement; el('div', 'bar t', '', R); el('div', 'bar b', '', R); this.q = el('div', 'quest', '', R); this.q.style.opacity = '0'; this.hints = el('div', 'hint', '', R); this.pr = el('div', 'prompt', '', R); this.nw = el('div', 'now', '', R); this.ts = el('div', 'toast', '', R); this.ar = el('div', 'area', '', R); this.cd = el('div', 'card', '', R); this.tk = el('div', 'talk', '', R); this.ak = el('div', 'ask', '', R); this.sk = el('div', 'skip', '', R); this.dd = el('div', 'dead', '', R); this.vl = el('div', 'veil', '', R); this.cp = el('div', 'cap', '', R); this.bk = el('div', 'bark', '', R); this.st = el('div', 'still', '', R); this.rl = el('div', 'roll', '', R);
    addEventListener('keydown', (e) => { if (!e.repeat && ['Space', 'Enter', 'KeyE', 'NumpadEnter'].includes(e.code)) this.push(); }); addEventListener('pointerdown', () => this.push());
  }
  private push() { const g = this.go; this.go = null; g?.(); }
  /** 패드 단추도 받는다 */
  update(dt: number) { this.recap(); if (this.askEnd && performance.now() - this.askT > 280) { const i = this.inp; if (i.hit('use') || i.hit('jump')) this.askEnd(true); else if (i.hit('roll') || i.hit('menu')) this.askEnd(false); } if (this.pickEnd && performance.now() - this.askT > 280) { const i = this.inp, m = Math.abs(i.move.y) > 0.5 ? Math.sign(i.move.y) : 0; if (m !== this.pickMv) { this.pickMv = m; if (m) this.pickSet?.(this.pickN - m); } if (i.hit('use') || i.hit('jump')) this.pickEnd(this.pickN); else if (i.hit('roll') || i.hit('menu')) this.pickEnd(-1); } if (this.go && (this.inp.hit('use') || this.inp.hit('jump'))) this.push(); if (this.nwT > 0 && (this.nwT -= dt) <= 0) this.nw.classList.remove('on'); }
  next() { return new Promise<void>((r) => { this.inp.clear(); this.go = r; }); }
  /** {use} 같은 자리를 지금 쓰는 장치의 단추로 바꾼다 */
  tx(s: string) { return s.replace(/\{(\w+)\}/g, (_, a) => `<key-cap data-k="${a}">${this.cap(a)}</key-cap>`); }
  private cap(a: string) {
    const pad = this.inp.pad; if (a === 'move') return pad ? '<kbd class="pad">L</kbd>' : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>'; if (a === 'look') return pad ? '<kbd class="pad">R</kbd>' : '<kbd>마우스</kbd>';
    const t = (pad ? PADS[this.inp.kind] : KEY)[a as Act] ?? a; return `<kbd class="${pad ? (t.length > 2 && t[0] !== '<' ? 'pad long' : 'pad') : ''}">${t}</kbd>`;
  }
  private dev = '';
  /** 쓰는 장치가 바뀌면 이미 떠 있는 안내의 단추도 바꾼다 */
  private recap() { const d = this.inp.pad ? this.inp.kind : ''; if (d === this.dev) return; this.dev = d; for (const e of this.root.querySelectorAll<HTMLElement>('key-cap')) e.innerHTML = this.cap(e.dataset.k!); }
  scene(on: boolean) { this.root.classList.toggle('scene', on); }
  private qNow = '';
  quest(title: string, text: string, fresh = true) { this.q.style.opacity = text ? '1' : '0'; if (!text) { this.qNow = ''; return; } const h = `<b>${title}</b><p>${this.tx(text)}</p>`; if (h !== this.qNow) { this.qNow = h; this.q.innerHTML = h; } else if (!fresh) return; if (fresh) { this.q.classList.remove('new'); void this.q.offsetWidth; this.q.classList.add('new'); } }
  hint(id: string, text: string, sec = 0) { const h = this.tx(text), o = this.hs.get(id); if (o) { if (o.innerHTML !== h) o.innerHTML = h; return; } const e = el('div', '', h, this.hints); this.hs.set(id, e); if (sec) setTimeout(() => this.unhint(id), sec * 1000); }
  unhint(id?: string, ok = false) { for (const [k, e] of [...this.hs]) if (!id || k === id) { this.hs.delete(k); if (ok) { e.classList.add('ok'); setTimeout(() => e.remove(), 1400); } else e.remove(); } }
  prompt(s: string | null) { const h = s ?? ''; if (h === this.prNow) return; this.prNow = h; if (h) this.pr.innerHTML = this.tx(h); this.pr.classList.toggle('on', !!h); }
  private play(e: HTMLElement) { e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  area(name: string, sub: string) { this.ar.innerHTML = `<h2>${name}</h2><u></u><i>${sub}</i>`; this.play(this.ar); }
  /** 장면 위의 한 줄 해설 */
  skip(on: boolean, text = '건너뛰기') { if (on) this.sk.innerHTML = this.tx(`{use} ${text}`); this.sk.classList.toggle('on', on); }
  caption(s = '', sec = readT(s), name = '') { clearTimeout(this.cpT); if (!s) { this.cp.classList.remove('on'); return; } this.cp.innerHTML = `${name ? `<b>${name}</b>` : ''}${this.tx(s)}`; this.cp.classList.add('on'); this.cpT = window.setTimeout(() => this.cp.classList.remove('on'), sec * 1000); }
  /** 놀이 중에 스치는 한 줄: 외침(loud)이거나 속말. 비우려면 인자 없이 */
  bark(s = '', name = '', loud = false) { const b = this.bk; if (!s) { b.classList.remove('on'); return; } b.innerHTML = `${name ? `<b>${name}</b>` : ''}<span>${this.tx(s)}</span>`; b.classList.toggle('loud', loud); b.classList.toggle('foe', !!name); this.play(b); }
  card(name: string, sub: string) { this.cd.innerHTML = `<h2>${name}</h2><i>${sub}</i>`; this.play(this.cd); }
  art(a?: [string, number]) { return a ? `<div class="art" style="background-image:url(${BASE}art/ui_works_${a[0]}.webp);background-position:${ART_X[a[1] % 3]}% ${ART_Y[Math.floor(a[1] / 3)]}%"></div>` : ''; }
  icon(a: 'a' | 'b', n: number) { return `<div class="ico" style="background-image:url(${BASE}art/ui_icons_${a}.webp);background-position:${(n % 4) * 33.333}% ${Math.floor(n / 4) * 100}%"></div>`; }
  /** 전망대의 풍경 한 폭 (여덟 폭이 그려진 한 장에서) */
  view(id: string) { const i = VIEWS.indexOf(id); return `<div class="view" style="background-image:url(${BASE}art/ui_views.webp);background-position:${[5.5, 35.2, 64.9, 94.6][i % 4]}% ${i < 4 ? 18.4 : 82}%"></div>`; }
  /** 장막 위에 풍경 엽서를 얹는다. 비우려면 인자 없이 */
  post(id?: string, name = '', sub = '') { this.vl.innerHTML = id ? `<div class="post">${this.view(id)}<b>${name}</b><i>${sub}</i></div>` : ''; }
  now(p: Piece, sec = 7) { this.nw.innerHTML = `<div><em>♪ 지금 흐르는 곡</em><b>${p.title}</b><span>${p.work}</span><span>${p.by} · ${p.years}</span></div>${this.art(p.art)}`; this.nw.classList.add('on'); this.nwT = sec; }
  /** 오른쪽 쪽지. sec를 길게 주면 읽을거리(leaf) */
  toast(title: string, text = '', ico = '', sec = 5.2) { const e = el('div', sec > 6 ? 'leaf' : '', `${ico}<p style="margin:0"><b>${title}</b><span>${this.tx(text)}</span></p>`, this.ts); setTimeout(() => e.classList.add('off'), sec * 1000); setTimeout(() => e.remove(), sec * 1000 + 700); while (this.ts.children.length > 3) this.ts.children[0].remove(); }
  async fade(on: boolean, sec = 0.6, col = '#0f0c0e') { const v = this.vl; v.style.background = col; v.style.transition = `opacity ${sec}s`; void v.offsetWidth; v.style.opacity = on ? '1' : '0'; await wait(sec); }
  /** 지금 말하는 입의 크기 (0~1) */
  mouth = 0;
  /** 대화. 한 글자씩 악기 소리와 함께 나온다 */
  async say(name: string, role: string, lines: Said[], v: Voice) {
    if (this.talking) return; this.talking = true; const on = this.inp.on; this.inp.on = false; this.prompt(null); const T = this.tk; T.classList.add('on');
    for (const q of lines) {
      const me = typeof q !== 'string', l = me ? q.me : q; T.classList.toggle('me', me); T.innerHTML = `<b>${me ? '' : `${name}<i>${role}</i>`}</b><p></p><u></u>`; const p = T.querySelector('p')!, s = this.tx(l), plain = !s.includes('<'); let full = false; const fin = this.next().then(() => { full = true; });
      if (plain) for (let i = 1; i <= s.length && !full; i++) { p.textContent = s.slice(0, i); const c = s[i - 1]; if (!me && /[가-힣a-zA-Z]/.test(c) && i % 2) this.sfx?.voice(v.i, v.k); const m = me ? 4 : i % 5; if (m === 1) this.mouth = gape(c); else if (m === 4 || /[ ,.!?…]/.test(c)) this.mouth = 0.03; await wait(/[.!?…]/.test(c) ? 0.2 : c === ',' ? 0.12 : 0.034); }
      this.mouth = 0; p.innerHTML = s; T.querySelector('u')!.innerHTML = this.tx(this.inp.pad ? '{use}' : '{use} ▾'); if (!full) await fin; else await this.next();
    }
    T.classList.remove('on', 'me'); this.inp.clear(); this.inp.on = on; this.talking = false;
  }
  /** 둘 가운데 하나를 고른다 */
  ask(title: string, sub: string, html: string, yes: string, no: string) {
    this.unask(); this.talking = true; const on = this.inp.on, A = this.ak; this.inp.on = false; this.prompt(null); this.inp.clear(); A.innerHTML = `<h3>${title}</h3><em>${sub}</em>${html}<div><button>${this.tx('{use}')} ${yes}</button><button>${this.tx('{roll}')} ${no}</button></div>`; const [y, n] = A.querySelectorAll('button'); y.onclick = () => this.askEnd?.(true); n.onclick = () => this.askEnd?.(false); A.classList.add('on'); this.sfx?.ui('page'); this.askT = performance.now();
    return new Promise<boolean>((r) => { this.askEnd = (v) => { this.askEnd = null; A.classList.remove('on'); this.talking = false; this.inp.clear(); this.inp.on = on; this.sfx?.ui(v ? 'ok' : 'back'); r(v); }; });
  }
  unask() { this.askEnd?.(false); this.pickEnd?.(-1); }
  private pickEnd: ((n: number) => void) | null = null; private pickN = 0; private pickMv = 0; private pickSet: ((n: number) => void) | null = null;
  /** 여러 갈래 가운데 하나를 고른다. 물러나면 -1 */
  pick(title: string, sub: string, list: { t: string; s: string; no?: boolean }[], back: string) {
    this.unask(); this.talking = true; const on = this.inp.on, A = this.ak; this.inp.on = false; this.prompt(null); this.inp.clear(); A.innerHTML = `<h3>${title}</h3><em>${sub}</em><div class="pick">${list.map((q) => `<button class="${q.no ? 'no' : ''}">${q.t}<small>${q.s}</small></button>`).join('')}</div><div><button>${this.tx('{use}')} 고르기</button><button>${this.tx('{roll}')} ${back}</button></div>`; const B = [...A.querySelectorAll<HTMLButtonElement>('.pick button')], [y, n] = A.querySelectorAll<HTMLButtonElement>('div:last-child > button'); const set = (i: number, tick = true) => { this.pickN = (i + B.length) % B.length; B.forEach((b, j) => b.classList.toggle('on', j === this.pickN)); if (tick) this.sfx?.ui('move'); }; set(Math.max(0, list.findIndex((q) => !q.no)), false); this.pickSet = set; this.pickMv = 1; B.forEach((b, i) => { b.onpointerenter = () => { if (this.pickN !== i) set(i); }; b.onclick = () => this.pickEnd?.(i); }); y.onclick = () => this.pickEnd?.(this.pickN); n.onclick = () => this.pickEnd?.(-1); A.classList.add('on'); this.sfx?.ui('page'); this.askT = performance.now(); const key = (e: KeyboardEvent) => { const d = ({ ArrowUp: -1, ArrowDown: 1 } as Record<string, number>)[e.code]; if (d) { e.preventDefault(); set(this.pickN + d); } }; addEventListener('keydown', key);
    return new Promise<number>((r) => { this.pickEnd = (v) => { this.pickEnd = null; this.pickSet = null; removeEventListener('keydown', key); A.classList.remove('on'); this.talking = false; this.inp.clear(); this.inp.on = on; this.sfx?.ui(v >= 0 ? 'ok' : 'back'); r(v); }; });
  }
  /** 이야기 그림. 그림마다 여러 줄의 해설 */
  async still(list: { im: string; text: string[] }[], o: { hold?: boolean } = {}) {
    this.telling = true; const S = this.st; S.innerHTML = `<div class="sh"></div><p></p><small>${this.tx('{jump} 다음')} &nbsp; ${this.tx('{menu}')} 건너뛰기</small>`; S.classList.add('on'); let skip = false; const esc = (e: KeyboardEvent) => { if (e.code === 'Escape') { skip = true; this.push(); } }; addEventListener('keydown', esc); const p = S.querySelector('p')!; let prev: HTMLElement | null = null;
    for (const s of list) { if (skip) break; const im = el('div', 'im'); im.style.backgroundImage = `url(${BASE}art/${s.im}.webp)`; S.prepend(im); await img(`${BASE}art/${s.im}.webp`); void im.offsetWidth; im.classList.add('on'); const old = prev; if (old) { old.classList.remove('on'); setTimeout(() => old.remove(), 1500); } prev = im; await wait(0.5); for (const t of s.text) { if (skip) break; p.innerHTML = this.tx(t); p.classList.add('on'); await Promise.race([this.next(), wait(readT(t) + 1.4)]); this.go = null; p.classList.remove('on'); await wait(0.35); } }
    removeEventListener('keydown', esc); if (!o.hold) { S.classList.remove('on'); await wait(0.9); S.innerHTML = ''; } this.telling = false; this.inp.clear();
  }
  /** 이름들이 흐르는 동안 뒤에서 그림을 갈아 끼운다. 돌려주는 함수를 부르면 멈춘다 */
  gallery(list: string[], sec: number) { const S = this.st; let i = 0, off = false; const next = async () => { if (off || i >= list.length) return; const u = `${BASE}art/${list[i++]}.webp`, im = el('div', 'im'); im.style.backgroundImage = `url(${u})`; await img(u); if (off) return; const old = [...S.querySelectorAll<HTMLElement>('.im')]; S.prepend(im); void im.offsetWidth; im.classList.add('on'); for (const o of old) { o.classList.remove('on'); setTimeout(() => o.remove(), 1600); } setTimeout(() => void next(), sec * 1000); }; setTimeout(() => void next(), 4000); return () => { off = true; }; }
  stillOff() { this.st.classList.remove('on'); setTimeout(() => (this.st.innerHTML = ''), 1000); }
  dead(on: boolean, text = '', tip = '') { if (on) this.dd.innerHTML = `<div><i>da capo</i><b>침묵이 내려앉았습니다</b><p>${text}</p><small>${tip}</small></div>`; this.dd.classList.toggle('on', on); }
  /** 마지막 이름들. 끝나면 돌아온다 */
  async roll(html: string, sec = 70) { this.telling = true; const R = this.rl; R.innerHTML = `<div>${html}</div>`; R.classList.add('on'); const d = R.firstElementChild as HTMLElement; await wait(0.4); const h = d.offsetHeight + innerHeight * 0.45, a = d.animate([{ transform: 'none' }, { transform: `translateY(${-h}px)` }], { duration: sec * 1000, fill: 'forwards' }); let n = 0; const quick = () => { a.playbackRate = 5; if (++n > 2) a.finish(); }; addEventListener('pointerdown', quick); addEventListener('keydown', quick); await a.finished; removeEventListener('pointerdown', quick); removeEventListener('keydown', quick); await wait(1.2); R.classList.remove('on'); await wait(2); R.innerHTML = ''; this.telling = false; }
}
/** 도감 그림 한 칸의 자리 (여섯 폭이 그려진 한 장에서) */
const VIEWS = ['mill', 'aqueduct', 'belfry', 'townhall', 'lookout', 'observatory', 'pavilion', 'keep'];
const ART_X = [5.33, 50, 94.67], ART_Y = [15.5, 84.7];
const img = (u: string) => new Promise<void>((r) => { const i = new Image(); i.onload = i.onerror = () => r(); i.src = u; });
export { wait };
/** 한글 홀소리마다 입을 벌리는 크기 (ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅘ ㅙ ㅚ ㅛ ㅜ ㅝ ㅞ ㅟ ㅠ ㅡ ㅢ ㅣ) */
const GAPE = [0.62, 0.5, 0.62, 0.5, 0.48, 0.44, 0.48, 0.44, 0.4, 0.56, 0.48, 0.4, 0.4, 0.27, 0.42, 0.4, 0.24, 0.27, 0.18, 0.18, 0.2], gape = (c: string) => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? GAPE[Math.floor((n % 588) / 28)] : 0.3; };
