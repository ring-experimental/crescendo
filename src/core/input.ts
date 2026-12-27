/** 키보드·마우스·패드. 누른 시각을 남겨 박자 판정에 쓴다 */
export type Act = 'jump' | 'sprint' | 'roll' | 'attack' | 'guard' | 'shoot' | 'use' | 'tutti' | 'lock' | 'map' | 'book' | 'menu' | 'heavy';
export const KEYS: Record<Act, string[]> = { jump: ['Space'], sprint: ['ShiftLeft', 'ShiftRight'], roll: ['KeyC'], attack: ['Mouse0'], guard: ['Mouse2'], shoot: ['KeyQ', 'Mouse1'], use: ['KeyE'], tutti: ['KeyR'], lock: ['KeyF'], map: ['KeyM'], book: ['KeyJ', 'Tab'], menu: ['Escape', 'KeyP'], heavy: ['KeyV'] };
const PAD: Record<number, Act> = { 0: 'jump', 1: 'roll', 2: 'attack', 3: 'use', 4: 'shoot', 5: 'guard', 7: 'sprint', 10: 'sprint', 11: 'lock', 8: 'map', 9: 'menu', 12: 'tutti', 13: 'book' };
let shut = false;
/** 이어진 패드들. 다른 페이지의 틀(iframe) 안에서는 읽는 것부터 막혀 오류가 날 수 있다. 그때는 패드가 없는 것으로 친다 */
export const pads = (): (Gamepad | null)[] => { if (shut) return []; try { return [...(navigator.getGamepads?.() ?? [])]; } catch { shut = true; return []; } };
/** 단추에 적힌 이름이 다른 패드들. ds5 듀얼센스, ds4 듀얼쇼크 4, 나머지는 엑스박스로 친다 */
export type PadKind = 'xbox' | 'ds5' | 'ds4';
/** 크롬·엣지는 id에 "Vendor: 054c Product: 0ce6", 파이어폭스는 "054c-0ce6-…", 사파리는 이름만 적는다 (054c는 소니) */
export const padKind = (id: string): PadKind => (/dualshock|054c\W+(product:\s*)?(05c4|09cc|0ba0)/i.test(id) ? 'ds4' : /dualsense|playstation|\b054c\b/i.test(id) ? 'ds5' : 'xbox');
export class Input {
  down = new Set<string>(); private at = new Map<Act, number>(); mx = 0; my = 0; wheel = 0; pad = false; /** 이어진 패드의 종류 */ kind: PadKind = 'xbox'; private kid = ''; private pb: boolean[] = []; private ax = [0, 0, 0, 0]; on = true; canvas: HTMLCanvasElement; sens = 1; invert = false; /** 잠금이 풀렸을 때 */ onUnlock: (() => void) | null = null; touched = false; typed: string | null = null; /** 마우스를 붙잡을 수 없는 화면 */ nolock = false; private had = false; private edge = 0;
  constructor(c: HTMLCanvasElement) {
    this.canvas = c; const press = (code: string, t: number) => { if (this.down.has(code)) return; this.down.add(code); this.touched = true; for (const a in KEYS) if (KEYS[a as Act].includes(code)) this.at.set(a as Act, t); };
    addEventListener('keydown', (e) => { if (e.repeat) { if (this.on) e.preventDefault(); return; } if ((e.target as HTMLElement)?.tagName === 'INPUT') return; if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow') || (e.code.startsWith('Key') && !e.ctrlKey && !e.metaKey)) e.preventDefault(); this.pad = false; press(e.code, e.timeStamp); });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => this.down.clear()); addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('mousedown', (e) => { this.pad = false; e.preventDefault(); if (this.on && !this.locked && !this.nolock) { this.lock(); if (this.had) return; } press('Mouse' + e.button, e.timeStamp); }); addEventListener('mouseup', (e) => this.down.delete('Mouse' + e.button)); addEventListener('mousemove', (e) => { if (this.nolock && this.on) { const k = e.clientX / innerWidth; this.edge = k < 0.03 ? -1 : k > 0.97 ? 1 : 0; } else if (!this.locked) return; if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; this.mx += e.movementX; this.my += e.movementY; }); addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { if (!this.locked) { this.down.clear(); this.onUnlock?.(); } else this.had = true; });
  }
  get locked() { return document.pointerLockElement === this.canvas; }
  lock() { try { const p = this.canvas.requestPointerLock({ unadjustedMovement: true } as never) as unknown as Promise<void> | undefined; p?.catch?.(() => { try { (this.canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.((e: Error) => this.refused(e)); } catch (e) { this.refused(e as Error); } }); } catch (e) { this.refused(e as Error); } }
  /** Esc 직후의 거절은 잠깐이지만, 처음부터 막힌 화면이면 잠그지 않고 논다 */
  private refused(e: Error) { if (!this.had && !/exited|gesture|user/i.test(e?.message ?? '')) this.nolock = true; }
  unlock() { if (this.locked) document.exitPointerLock(); }
  held(a: Act) { return KEYS[a].some((k) => this.down.has(k)) || this.down.has('pad:' + a); }
  /** ms 안에 눌렀으면 그 시각을 돌려주고 비운다 */
  hit(a: Act, ms = 140): number { const t = this.at.get(a); if (t === undefined) return 0; if (performance.now() - t > ms) { this.at.delete(a); return 0; } this.at.delete(a); return t || 1e-3; }
  peek(a: Act, ms = 140) { const t = this.at.get(a); return t !== undefined && performance.now() - t <= ms; }
  clear() { this.at.clear(); this.mx = this.my = this.wheel = 0; }
  /** 시험용: 누른 것으로 친다 */
  fake(code: string, on = true) { if (on) { this.down.add(code); for (const a in KEYS) if (KEYS[a as Act].includes(code)) this.at.set(a as Act, performance.now()); } else this.down.delete(code); }
  get move() { let x = 0, y = 0; const d = this.down; if (d.has('KeyA') || d.has('ArrowLeft')) x--; if (d.has('KeyD') || d.has('ArrowRight')) x++; if (d.has('KeyW') || d.has('ArrowUp')) y++; if (d.has('KeyS') || d.has('ArrowDown')) y--; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (!l && Math.hypot(this.ax[0], this.ax[1]) > 0.18) { x = this.ax[0]; y = -this.ax[1]; } return { x, y }; }
  /** 시점 이동량 (라디안) */
  look(dt: number) { const k = 0.0021 * this.sens, x = this.mx * k + (this.nolock ? this.edge * 2.2 * dt : 0) + dz(this.ax[2]) * 2.9 * dt * this.sens, y = this.my * k * (this.invert ? -1 : 1) + dz(this.ax[3]) * 2.1 * dt * this.sens * (this.invert ? -1 : 1); this.mx = this.my = 0; return { x, y }; }
  poll() { const g = pads().find((p) => p && p.connected && p.mapping === 'standard'); if (!g) return; if (g.id !== this.kid) { this.kid = g.id; this.kind = padKind(g.id); } const now = performance.now(); g.buttons.forEach((b, i) => { const a = PAD[i], on = b.pressed || b.value > 0.4; if (a && on !== !!this.pb[i]) { if (on) { this.at.set(a, now); this.down.add('pad:' + a); this.pad = this.touched = true; } else this.down.delete('pad:' + a); } this.pb[i] = on; }); for (let i = 0; i < 4; i++) this.ax[i] = Math.abs(g.axes[i] ?? 0) > 0.14 ? g.axes[i] : 0; if (this.ax.some((v) => v)) this.pad = true; }
  rumble(s: number, ms: number) { if (this.pad) (pads().find((p) => p) as unknown as { vibrationActuator?: { playEffect: (t: string, o: object) => Promise<unknown> } } | undefined)?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s * 0.6 }).catch(() => {}); }
}
const dz = (v: number) => (Math.abs(v) < 0.14 ? 0 : v * Math.abs(v));
