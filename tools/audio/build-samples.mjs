/**
 * 받은 악기 샘플(CC0, VSCO 2 CE)을 게임용으로 가공한다:
 * 한 채널로 섞기 → 앞뒤 다듬기 → 음정 재서 보정값 구하기 → 크기 맞추기 → 긴 음의 반복 구간 만들기 → Opus로 압축
 *   node tools/audio/build-samples.mjs
 * 결과: public/audio/orchestra.bin, public/audio/orchestra.json
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
const run = promisify(execFile), OUT = 'assets-src/vsco2ce', SR = 48000;
const plan = JSON.parse(readFileSync(join(OUT, 'plan.json'), 'utf8'));
const TMP = join(tmpdir(), 'crescendo-samples-' + process.pid); mkdirSync(TMP, { recursive: true });

function readWav(f) {
  const b = readFileSync(f); let o = 12, fmt = null, data = null;
  while (o + 8 <= b.length) { const id = b.toString('latin1', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { t: b.readUInt16LE(o + 8), ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) }; else if (id === 'data') { data = [o + 8, Math.min(n, b.length - o - 8)]; } o += 8 + n + (n & 1); }
  const { ch, bits, sr, t } = fmt, S = bits / 8, N = Math.floor(data[1] / (S * ch)), x = new Float32Array(N);
  for (let i = 0; i < N; i++) { let s = 0; for (let c = 0; c < ch; c++) { const q = data[0] + (i * ch + c) * S; s += bits === 16 ? b.readInt16LE(q) / 32768 : bits === 24 ? b.readIntLE(q, 3) / 8388608 : t === 3 ? b.readFloatLE(q) : b.readInt32LE(q) / 2147483648; } x[i] = s / ch; }
  return { x, sr };
}
const rmsAt = (x, a, n) => { a = Math.round(a); n = Math.round(n); let s = 0; const e = Math.min(x.length, a + n); for (let i = Math.max(0, a); i < e; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, e - a)); };
/** 기대 음높이 근처에서 실제 음높이를 찾는다 (정규화 자기상관). 돌려주는 값: 센트 차이, 확실함 */
function pitch(x, sr, key, from) {
  const f0 = 440 * 2 ** ((key - 69) / 12), P = sr / f0, W = Math.min(Math.floor(Math.max(2600, P * 14)), x.length - from - Math.ceil(P * 1.2) - 2); if (W < P * 4) return [0, 0];
  // 여러 주기를 건너뛴 자리에서 재면 훨씬 정밀하다
  const test = (per, k) => { const L = per * k, i0 = Math.floor(L), u = L - i0; let a = 0, b = 0, c = 0; const st = W > 9000 ? 2 : 1; for (let i = from; i < from + W - 1; i += st) { const p = x[i], q = x[i + i0] * (1 - u) + (x[i + i0 + 1] ?? 0) * u; a += p * q; b += p * p; c += q * q; } return a / Math.sqrt(b * c + 1e-12); };
  let best = -1, bc = 0; for (let c = -160; c <= 160; c += 8) { const v = test(P * 2 ** (-c / 1200), 1); if (v > best) { best = v; bc = c; } }
  const k = Math.max(1, Math.min(6, Math.floor((x.length - from - W) / P) - 1)); let b2 = -1, c2 = bc; for (let c = bc - 24; c <= bc + 24; c += 1.5) { const v = test(P * 2 ** (-c / 1200), Math.min(k, 4)); if (v > b2) { b2 = v; c2 = c; } }
  return [c2, best];
}
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]];[im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const a = (-2 * Math.PI) / l, H = l / 2, C = new Float64Array(H), S = new Float64Array(H); for (let k = 0; k < H; k++) { C[k] = Math.cos(a * k); S[k] = Math.sin(a * k); } for (let i = 0; i < n; i += l) for (let k = 0; k < H; k++) { const u = i + k, v = u + H, r = re[v] * C[k] - im[v] * S[k], m = re[v] * S[k] + im[v] * C[k]; re[v] = re[u] - r; im[v] = im[u] - m; re[u] += r; im[u] += m; } } }
/** 스펙트럼 봉우리로 잰 음정. 기음과 배음 가운데 기대 음에 가장 가까운 큰 봉우리를 쓴다 */
function spec(x, sr, key, from, tol = 70) {
  const n = 65536, re = new Float64Array(n), im = new Float64Array(n), len = Math.min(n, x.length - from); if (len < 4000) return null;
  for (let i = 0; i < len; i++) re[i] = x[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / len)); fft(re, im);
  let best = 0, c = null; const m = (i) => Math.hypot(re[i], im[i]);
  for (const [h, w] of [[1, 1], [2, 0.7], [3, 0.45], [4, 0.35]]) { const f = 440 * 2 ** ((key - 69) / 12) * h, a = Math.floor((f * 2 ** (-tol / 1200) * n) / sr), b = Math.ceil((f * 2 ** (tol / 1200) * n) / sr); for (let i = Math.max(2, a); i <= b; i++) { const v = m(i); if (v * w > best && v >= m(i - 1) && v >= m(i + 1)) { const p = Math.log(m(i - 1)), q = Math.log(v), r = Math.log(m(i + 1)), d = (p - r) / (2 * (p - 2 * q + r)); best = v * w; c = 1200 * Math.log2((((i + d) * sr) / n) / f); } } }
  return c;
}
/** 실제로 울리는 높이가 표기와 다른 악기 */
const SHIFT = { glock: 12, xylo: 12 };
/** 북은 배음이 어긋나 자동으로 재기 어려워 스펙트럼을 보고 적었다 */
const DRUM = { 42: 46, 46: 80, 49: 50, 52: 43, 54: 56 };
const LOOP = /_(sus|sus_p|trem)$|^organ$|^solo_vln$|^timp_roll$|^sn_roll$/;
const meta = [], notes = []; let k = 0;
await Promise.all(Array.from({ length: 14 }, async () => {
  while (k < plan.length) {
    const p0 = plan[k++], p = { ...p0, key: p0.key == null ? null : p0.key + (SHIFT[p0.id] ?? 0) }, { x: X, sr } = readWav(join(OUT, 'wav', p.file));
    let peak = 0; for (const v of X) peak = Math.max(peak, Math.abs(v));
    const win = Math.round(sr * 0.004); let a = 0; while (a < X.length - win && rmsAt(X, a, win) < peak * 0.012) a += win >> 1; a = Math.max(0, a - Math.round(sr * 0.004));
    const loop = LOOP.test(p.id); let n = Math.min(X.length - a, Math.round(sr * p.sec));
    // 연주가 끝나 소리가 꺼지는 부분은 버린다
    if (loop) { const ref = rmsAt(X, a + sr * 0.6, sr * 0.8); while (n > sr * 1.4 && rmsAt(X, a + n - sr * 0.15, sr * 0.15) < ref * 0.42) n -= Math.round(sr * 0.1); }
    let x = X.slice(a, a + n);
    let q = 0; const lvl = loop ? rmsAt(x, sr * 0.7, sr * 1.2) : (() => { let m = 0; for (let i = 0; i < Math.min(x.length, sr * 0.6); i += win) m = Math.max(m, rmsAt(x, i, sr * 0.05)); return m; })();
    while (q < x.length - win && rmsAt(x, q, win * 4) < lvl * 0.55) q += win >> 1; const att = q / sr;
    let cents = 0, conf = 0; if (p.key != null) {
      [cents, conf] = pitch(x, sr, p.key, Math.floor(sr * (loop ? 0.8 : Math.min(0.12, att + 0.03))));
      const f = spec(x, sr, p.key, Math.floor(sr * (loop ? 0.6 : att)));
      if (/^timp/.test(p.id)) { cents = DRUM[p.key] ?? 0; conf = 1; }
      else if (/^bells/.test(p.id)) { cents = 5; conf = 1; }
      else if (SHIFT[p.id] && f != null) { cents = f; conf = 1; }
      else if (f != null) { if (conf < 0.82 || Math.abs(cents) > 60) { cents = f; conf = 0.9; } else if (Math.abs(f - cents) < 25) cents = (cents + f) / 2; else cents = Math.abs(f) < Math.abs(cents) ? f : cents; }
    }
    let L = null;
    if (loop && n > sr * 2.2) {
      // 반복 구간의 끝을 시작 직전과 섞어 이음매를 없앤다. 파형이 잘 맞는 자리를 고른다
      const xf = Math.round(sr * 0.35), e = n - Math.round(sr * 0.03), s0 = Math.round(Math.max(sr * 0.9, e - sr * 3.2)); let bs = s0, bv = -2;
      for (let s = s0; s < Math.min(s0 + sr * 0.25, e - sr * 0.9); s += 3) { let u = 0, v = 0, w = 0; for (let i = 0; i < xf; i += 9) { const m = x[e - xf + i], o = x[s - xf + i]; u += m * o; v += m * m; w += o * o; } const c = u / Math.sqrt(v * w + 1e-12); if (c > bv) { bv = c; bs = s; } }
      const lin = Math.max(0, Math.min(1, bv)); for (let i = 0; i < xf; i++) { const t = (i + 1) / xf, g = (1 - t) * lin + Math.cos((t * Math.PI) / 2) * (1 - lin), h = t * lin + Math.sin((t * Math.PI) / 2) * (1 - lin); x[e - xf + i] = x[e - xf + i] * g + x[bs - xf + i] * h; }
      L = [bs / sr, e / sr];
    }
    const fo = Math.round(sr * (loop ? 0.02 : Math.min(0.35, (n / sr) * 0.3))); for (let i = 0; i < fo; i++) x[n - 1 - i] *= i / fo;
    const g = 0.7 / Math.max(1e-4, x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)); for (let i = 0; i < n; i++) x[i] *= g;
    const f = join(TMP, p.file), wav = Buffer.alloc(44 + n * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(sr, 24); wav.writeUInt32LE(sr * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) wav.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2); writeFileSync(f, wav);
    const ogg = f.replace(/\.wav$/, '.ogg'); await run('ffmpeg', ['-v', 'error', '-y', '-i', f, '-ar', String(SR), '-c:a', 'libopus', '-b:a', loop ? '56k' : '64k', '-vbr', 'on', '-frame_duration', '20', ogg]);
    notes.push({ id: p.id, key: p.key, att, cents, conf, tune: p.tune, lvl: lvl * g, L, n: n / sr, buf: readFileSync(ogg) });
  }
}));
notes.sort((a, b) => a.id.localeCompare(b.id) || (a.key ?? 0) - (b.key ?? 0));
let off = 0; const inst = {}, bad = [];
for (const s of notes) {
  const I = (inst[s.id] ??= []);
  // 확실하게 잰 음정만 믿는다
  const c = s.key != null && s.conf > 0.82 && Math.abs(s.cents) < 90 ? s.cents : 0; if (s.key != null && (s.conf < 0.6 || Math.abs(s.cents) > 35)) bad.push(`${s.id}_${s.key}:${s.cents.toFixed(0)}c/${s.conf.toFixed(2)}`);
  I.push([s.key ?? 60, off, s.buf.length, +s.att.toFixed(3), +c.toFixed(1), +s.lvl.toFixed(4), ...(s.L ? s.L.map((v) => +v.toFixed(4)) : [])]); off += s.buf.length;
}
mkdirSync('public/audio', { recursive: true }); writeFileSync('public/audio/orchestra.bin', Buffer.concat(notes.map((s) => s.buf))); writeFileSync('public/audio/orchestra.json', JSON.stringify(inst));
rmSync(TMP, { recursive: true, force: true });
console.log('샘플', notes.length, (off / 1e6).toFixed(1) + 'MB', '전체 길이', (notes.reduce((s, n) => s + n.n, 0) / 60).toFixed(1) + '분');
console.log('의심스러운 음정', bad.length, bad.join(' '));
if (process.argv[2] !== '-v') process.exit();
for (const [id, l] of Object.entries(inst)) console.log(id.padEnd(11), '시작까지', l.map((n) => (n[3] * 1000).toFixed(0)).join(','), '| 센트', l.map((n) => n[4].toFixed(0)).join(','));
