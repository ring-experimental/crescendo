import { BASE, bytes } from '../core/pack.ts';
import { INST } from './inst.ts';
export { INST };

type Entry = [number, number, number, number, number, number, number?, number?];
type Smp = { key: number; buf: AudioBuffer | null; at: number; cents: number; rms: number; a?: number; b?: number; off: number; n: number; /** 소리가 또렷해지는 시점 (초) */ on: number };
/** 소리의 뿌리: 녹음을 풀고, 홀의 울림과 악기 자리를 만든다 */
export class Engine {
  ctx: BaseAudioContext; out: GainNode; /** 음악 전체 */ music: GainNode; sfx: GainNode; amb: GainNode; verb: ConvolverNode; private wet: GainNode; muffle: BiquadFilterNode; private bin!: ArrayBuffer; bank: Record<string, Smp[]> = {}; private busy = new Map<string, Promise<void>>(); noise: AudioBuffer; voices = 0; live: boolean; /** 음악만 잠깐 끊는 문 (쉼표) */ hush: GainNode; vol = { all: 0.9, music: 1, sfx: 1, amb: 1 };
  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx; this.live = 'baseLatency' in ctx; const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; }; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = 0.003; lim.release.value = 0.16;
    this.out = g(0.9); this.music = g(1); this.sfx = g(1); this.amb = g(1); this.wet = g(1); this.muffle = ctx.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000; this.muffle.Q.value = 0.3; this.verb = ctx.createConvolver(); this.verb.normalize = false; this.verb.buffer = hall(ctx, 2.7);
    this.hush = g(1); this.music.connect(this.muffle); this.muffle.connect(this.hush); this.hush.connect(this.out); this.sfx.connect(this.out); this.amb.connect(this.out); this.verb.connect(this.wet); this.wet.connect(this.out); this.out.connect(lim); lim.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = this.noise.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  }
  /** 볼륨 (0..1) */
  volume(v: Partial<Engine['vol']>) { Object.assign(this.vol, v); const t = this.ctx.currentTime; this.out.gain.setTargetAtTime(this.vol.all, t, 0.05); this.music.gain.setTargetAtTime(this.vol.music, t, 0.05); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05); this.amb.gain.setTargetAtTime(this.vol.amb, t, 0.05); }
  async open() { const [j, b] = await Promise.all([fetch(BASE + 'audio/orchestra.json').then((r) => r.json()), bytes('audio/orchestra.bin')]); this.bin = b; for (const id in j) this.bank[id] = (j[id] as Entry[]).map((e) => ({ key: e[0], off: e[1], n: e[2], at: e[3], cents: e[4], rms: e[5], a: e[6], b: e[7], buf: null, on: 0 })).sort((x, y) => x.key - y.key); }
  /** 악기 이름 → 필요한 녹음을 미리 푼다 */
  load(insts: Iterable<string>) { const ids = new Set<string>(); for (const i of insts) { const d = INST[i]; if (!d) { if (this.bank[i]) ids.add(i); continue; } for (const k of [d.sus, d.p, d.stac, d.spic, d.spicb, d.pizz, d.trem, d.roll]) if (k) ids.add(k); } return Promise.all([...ids].map((id) => this.one(id))); }
  private one(id: string) { let p = this.busy.get(id); if (!p) this.busy.set(id, (p = Promise.all((this.bank[id] ?? []).map(async (s) => { s.buf = await this.ctx.decodeAudioData(this.bin.slice(s.off, s.off + s.n)); s.on = onset(s.buf); })).then(() => {}))); return p; }
  private pick(id: string, k: number) { const L = this.bank[id]; if (!L?.length) return null; let b = L[0]; for (const s of L) if (Math.abs(s.key - k) < Math.abs(b.key - k)) b = s; return b.buf ? b : null; }
  /** 한 음을 울린다. v 0..1 */
  play(inst: string, k: number, t: number, d: number, v: number, to: AudioNode, mode = 'sus', acc = false, perc = false) {
    const I = INST[inst]; if (!I) return; let id = I.sus, long = true; if (mode === 'nor') { if (d < 0.27 && (I.spic || I.stac)) mode = I.spic ? 'spic' : 'stac'; else if (I.spic && d < 1.2) this.play(inst, k, t, 0.12, v * 0.62, to, 'spic', acc); } if (mode === 'stac') { id = I.stac ?? I.sus; long = !I.stac; } else if (mode === 'spic') { id = (acc ? I.spicb : null) ?? I.spic ?? I.stac ?? I.sus; long = !(I.spic ?? I.stac); } else if (mode === 'pizz' && I.pizz) { id = I.pizz; long = false; } else if (mode === 'trem' && I.trem) id = I.trem; else if (mode === 'roll' && I.roll) id = I.roll; else if (I.p && v < 0.42) id = I.p;
    if (perc) k = 60; const s = this.pick(id, k); if (!s) return; const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), now = this.live ? c.currentTime : 0; src.buffer = s.buf; const rate = perc ? 1 : Math.pow(2, (k - s.key) / 12 - s.cents / 1200), L = s.buf!.duration / rate; src.playbackRate.value = rate; const vol = Math.pow(v, 1.08) * 0.56 * I.g * Math.min(3, 0.24 / Math.max(0.05, s.rms)), roll = mode === 'roll' || mode === 'trem', on = s.on / rate; src.connect(g); g.connect(to); this.count(src);
    // 짧거나 저절로 울리는 소리: 또렷해지는 순간이 박에 오도록 앞당긴다
    if ((I.ring && !roll) || !long) { const t0 = t - (on > 0.16 ? 0 : Math.max(0, on - 0.006)), late = Math.max(0, now - t0), at = t0 + late; g.gain.setValueAtTime(vol * (I.ring ? 1.5 : 1.25), at); src.start(at, late * rate); if (I.ring) { if (inst === 'harp' || inst === 'timp') { const e = t + Math.max(d, 0.5) + 1.6; if (e < t + L) { g.gain.setTargetAtTime(0, e, 0.4); src.stop(e + 2); } } } else if (mode !== 'pizz' && d + 0.35 < L) { const e = t + d * 0.9 + 0.05; g.gain.setTargetAtTime(0, e, 0.09); src.stop(e + 0.6); } return; }
    // 길게 이어지는 소리: 느린 시작을 건너뛰고 부드럽게 겹친다
    const key = inst === 'piano', leg = mode === 'leg', off = key ? 0 : Math.max(0, s.on - (leg ? 0.05 : 0.035) * rate), at = key ? 0.002 : leg ? 0.07 : acc ? 0.02 : Math.min(0.05, 0.022 + d * 0.04), pre = key ? Math.max(0, on - 0.006) : Math.min(on, leg ? 0.036 : 0.026), rel = key ? 0.16 : leg ? 0.11 : roll ? 0.2 : 0.14, st = Math.max(now, t - pre), e = t + Math.max(0.05, leg ? d + 0.02 : d * (d < 0.4 ? 0.88 : 0.96)); if (s.a !== undefined && s.b !== undefined) { src.loop = true; src.loopStart = s.a; src.loopEnd = s.b; }
    const pk = vol * (acc ? 1.25 : 1); g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(pk, st + at); if (acc) g.gain.setTargetAtTime(vol * 0.78, st + at + 0.06, 0.14); g.gain.setTargetAtTime(0, Math.max(e, st + at + 0.01), rel); src.start(st, off); src.stop(Math.max(e, st + at) + rel * 5.5);
  }
  private count(s: AudioBufferSourceNode) { this.voices++; s.onended = () => { this.voices--; s.disconnect(); }; }
  /** 악기 자리: 좌우와 홀의 울림 */
  seat(inst: string, to: AudioNode, gain = 1) { const c = this.ctx, I = INST[inst] ?? { pan: 0, wet: 0.3 }, bus = c.createGain(), p = c.createStereoPanner(), w = c.createGain(); bus.gain.value = gain; p.pan.value = I.pan * 0.8; w.gain.value = I.wet; bus.connect(p); p.connect(to); p.connect(w); return { bus, wet: w, end: () => { bus.disconnect(); p.disconnect(); w.disconnect(); } }; }
}
/** 소리가 또렷해지는 시점: 처음 1초의 최대치의 45%를 넘는 순간 */
function onset(b: AudioBuffer) { const d = b.getChannelData(0), w = Math.round(b.sampleRate * 0.005), h = Math.round(b.sampleRate * 0.001), n = Math.min(d.length - w, Math.round(b.sampleRate * 0.9)); let mx = 0; const E: number[] = []; for (let i = 0; i < n; i += h) { let q = 0; for (let j = i; j < i + w; j += 2) q += d[j] * d[j]; E.push(q); if (q > mx) mx = q; } const k = E.findIndex((x) => x > mx * 0.2); return Math.max(0, (k * h + w / 2) / b.sampleRate); }
/** 연주회장의 울림을 만들어 낸다: 이른 반사 몇 개와 부드럽게 사라지는 꼬리 */
function hall(ctx: BaseAudioContext, sec: number) {
  const sr = ctx.sampleRate, n = Math.floor(sr * sec), b = ctx.createBuffer(2, n, sr); let s = 7; const R = () => ((s = (s * 48271) % 2147483647) / 1073741823.5) - 1;
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0, l2 = 0; for (let i = Math.floor(sr * 0.022); i < n; i++) { const t = i / sr, k = 0.12 + 0.8 * Math.exp(-t * 1.9); l += (R() - l) * k; l2 += (l - l2) * 0.012; d[i] = (l - l2) * Math.exp(-t * 2.55) * (1 - Math.exp(-(t - 0.02) * 50)) * 0.05; } for (const [t, g] of [[0.013, 0.42], [0.021, 0.34], [0.034, 0.3], [0.047, 0.22], [0.061, 0.18], [0.083, 0.13]]) { const i = Math.floor((t + c * 0.0031 * (1 + t * 9)) * sr); for (let j = 0; j < 24; j++) d[i + j] += g * 0.5 * Math.exp(-j / 5) * (c ? 1 : 0.94); } } return b;
}
