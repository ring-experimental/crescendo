/**
 * Gemini가 그린 원본(art-src/*.png)을 게임용으로 가공한다: 표시 자리 메우기, 배경 빼기, 오려내기.
 *   node tools/art/process-art.mjs [id ...]
 */
import { existsSync, mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';
mkdirSync('public/art', { recursive: true });
const only = process.argv.slice(2);
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
async function load(id) { const { data, info } = await sharp(`art-src/${id}.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height }; }

/** 오른쪽 아래 표시 자리를 그림의 다른 곳에서 가장 잘 맞는 조각으로 메운다 */
function heal(im, black) {
  const { d, w, h } = im, cx = w - 120, cy = h - 120, R = 32, Q = R + 14;
  if (black) { for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const o = ((cy + y) * w + cx + x) * 3; if (Math.max(d[o], d[o + 1], d[o + 2]) < 130) d[o] = d[o + 1] = d[o + 2] = 0; } return; }
  const ring = []; for (let y = -Q; y <= Q; y += 2) for (let x = -Q; x <= Q; x += 2) if (Math.max(Math.abs(x), Math.abs(y)) > R - 2) ring.push([x, y]);
  const cost = (px, py, lim) => { let s = 0; for (const [x, y] of ring) { const a = ((cy + y) * w + cx + x) * 3, b = ((py + y) * w + px + x) * 3; for (let k = 0; k < 3; k++) { const e = d[a + k] - d[b + k]; s += e * e; } if (s > lim) return s; } return s; };
  let best = 1e18, bx = 0, by = 0, seed = 7; const R1 = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ok = (x, y) => x > Q && y > Q && x < w - Q && y < h - Q && (Math.abs(x - cx) > Q + R || Math.abs(y - cy) > Q + R);
  for (let i = 0; i < 9000; i++) { const near = i % 3 === 0, x = Math.round(near ? cx + (R1() - 0.5) * 700 : Q + R1() * (w - 2 * Q)), y = Math.round(near ? cy + (R1() - 0.5) * 400 : Q + R1() * (h - 2 * Q)); if (!ok(x, y)) continue; const c = cost(x, y, best); if (c < best) { best = c; bx = x; by = y; } }
  for (const st of [6, 3, 1]) for (let it = 0; it < 12; it++) { let mv = false; for (const [ax, ay] of [[st, 0], [-st, 0], [0, st], [0, -st]]) if (ok(bx + ax, by + ay)) { const c = cost(bx + ax, by + ay, best); if (c < best) { best = c; bx += ax; by += ay; mv = true; } } if (!mv) break; }
  for (let y = -Q; y <= Q; y++) for (let x = -Q; x <= Q; x++) { const k = 1 - smooth(R - 4, Q, Math.hypot(x, y) * 1.02), a = ((cy + y) * w + cx + x) * 3, b = ((by + y) * w + bx + x) * 3; for (let c = 0; c < 3; c++) d[a + c] = d[a + c] * (1 - k) + d[b + c] * k; }
}
const out = async (img, file, opt = {}) => { await img.webp({ quality: opt.q ?? 84, alphaQuality: 92, smartSubsample: true }).toFile(`public/art/${file}.webp`); console.log(file, (statSync(`public/art/${file}.webp`).size / 1024).toFixed(0) + 'KB'); };
const raw = (im, ch = 3) => sharp(im.d, { raw: { width: im.w, height: im.h, channels: ch } });
/** 가장자리에서 이어진 검은 바탕만 투명하게 */
function keyBlack(im, thr = 26) {
  const { d, w, h } = im, bg = new Uint8Array(w * h), st = [];
  const dark = (i) => Math.max(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]) < thr;
  for (let x = 0; x < w; x++) { st.push(x, (h - 1) * w + x); } for (let y = 0; y < h; y++) { st.push(y * w, y * w + w - 1); }
  while (st.length) { const i = st.pop(); if (bg[i] || !dark(i)) continue; bg[i] = 1; const x = i % w, y = (i / w) | 0; if (x) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (y) st.push(i - w); if (y < h - 1) st.push(i + w); }
  const o = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let a = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) a += bg[Math.min(h - 1, Math.max(0, y + v)) * w + Math.min(w - 1, Math.max(0, x + u))] ? 0 : 1; o[i * 4] = d[i * 3]; o[i * 4 + 1] = d[i * 3 + 1]; o[i * 4 + 2] = d[i * 3 + 2]; o[i * 4 + 3] = sat((a / 9 - 0.45) * 2.2) * 255; }
  return { d: o, w, h };
}
/** 검은 바탕 위 금박 글자: 밝기를 투명도로 바꾼다 */
function keyGlow(im, lo = 10, hi = 70) { const { d, w, h } = im, o = Buffer.alloc(w * h * 4); for (let i = 0; i < w * h; i++) { const m = Math.max(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]), a = smooth(lo, hi, m), k = a > 0.02 ? Math.min(1.6, 1 / Math.max(a, 0.4)) : 1; for (let c = 0; c < 3; c++) o[i * 4 + c] = Math.min(255, d[i * 3 + c] * k); o[i * 4 + 3] = a * 255; } return { d: o, w, h }; }
const box = (im, x0, x1, y0 = 0, y1 = im.h) => { let a = 1e9, b = -1, c = 1e9, e = -1; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (im.d[(y * im.w + x) * 4 + 3] > 120) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > e) e = y; } return { left: a, top: c, width: b - a + 1, height: e - c + 1 }; };
/** 가로로 늘어선 그림들을 한 줄 아틀라스로 */
async function row(im, n, W, H, file, fit = 'fill') {
  const comp = [];
  for (let i = 0; i < n; i++) { const b = box(im, Math.floor((im.w * i) / n), Math.floor((im.w * (i + 1)) / n)); comp.push({ input: await raw(im, 4).extract(b).resize(W, H, { fit, background: '#0000' }).png().toBuffer(), left: i * W, top: 0 }); }
  await out(sharp({ create: { width: W * n, height: H, channels: 4, background: '#0000' } }).composite(comp), file, { q: 88 });
}

const JOBS = {
  async sky(id) { const im = await load(id); heal(im); await out(raw(im).resize(2048, 1024, { fit: 'fill' }), id, { q: 86 }); },
  async tile(id) { const im = await load(id); heal(im); await out(raw(im).resize(1024, 1024), id, { q: 84 }); },
  async peaks(id) {
    const im = await load(id); heal(im); const { d, w, h } = im, o = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) { const r = d[i * 3], g = d[i * 3 + 1], b = d[i * 3 + 2], m = Math.min(r, b) - g; const a = 1 - smooth(40, 150, m); const f = Math.max(0, m) * (a > 0.02 ? 1 : 0); o[i * 4] = Math.max(0, r - f * 0.92); o[i * 4 + 1] = g; o[i * 4 + 2] = Math.max(0, b - f * 0.86); o[i * 4 + 3] = a * 255; }
    await out(raw({ d: o, w, h }, 4).extract({ left: 0, top: Math.floor(h * 0.24), width: w, height: Math.floor(h * 0.7) }).resize(2048, 800, { fit: 'fill' }), id, { q: 86 });
  },
  async disc(id) { const im = await load(id); heal(im, true); const k = keyBlack(im, 30), b = box(k, 0, k.w); await out(raw(k, 4).extract(b).resize(1024, 1024, { fit: 'fill' }), id, { q: 88 }); },
  async banners(id) { const im = await load(id); heal(im, true); await row(keyBlack(im, 24), 4, 320, 712, id); },
  async posters(id) { const im = await load(id); heal(im, true); await row(keyBlack(im, 30), 4, 400, 600, id); },
  async logo(id) { const im = await load(id); heal(im, true); const k = keyGlow(im), b = box(k, 0, k.w); await out(raw(k, 4).extract(b).resize({ width: 1400 }), id, { q: 90 }); },
  async icons(id) { const im = await load(id); heal(im, true); const k = keyGlow(im, 14, 60); await out(raw(k, 4).resize({ width: 2048 }), id, { q: 90 }); },
  /** 이야기 그림과 표지 */
  async still(id) { const im = await load(id); heal(im); await out(raw(im).resize({ width: 1920 }), id, { q: 82 }); },
  /** 3×2 칸 그림 */
  async works(id) { const im = await load(id); heal(im); await out(raw(im).resize({ width: 1800 }), id, { q: 82 }); },
  async paper(id) { const im = await load(id); heal(im); await out(raw(im).resize({ width: 1600 }), id, { q: 80 }); },
  /** 인물 원화(characters/art-src)에서 앞모습 하나만 오려 낸다 */
  async cast(id) {
    const [src, nth, lim, cut] = CAST[id], { data: d, info } = await sharp(`characters/art-src/${src}.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true }), w = info.width, h = info.height, B = [0, 0, 0]; let n = 0;
    for (let y = 8; y < 60; y += 3) for (let x = 8; x < w - 8; x += 7) { const o = (y * w + x) * 3; for (let c = 0; c < 3; c++) B[c] += d[o + c]; n++; } for (let c = 0; c < 3; c++) B[c] /= n;
    const far = (i) => Math.hypot(d[i * 3] - B[0], d[i * 3 + 1] - B[1], d[i * 3 + 2] - B[2]), bg = new Uint8Array(w * h), st = []; for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
    while (st.length) { const i = st.pop(); if (bg[i] || far(i) > 26) continue; bg[i] = 1; const x = i % w, y = (i / w) | 0; if (x) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (y) st.push(i - w); if (y < h - 1) st.push(i + w); }
    if (cut) for (let y = Math.floor(cut[2] * h); y < cut[3] * h; y++) for (let x = Math.floor(cut[0] * w); x < cut[1] * w; x++) bg[y * w + x] = 1;
    const [x0, x1, y0, y1] = (lim ?? [0, 1, 0, 0.965]).map((v, i) => Math.floor(v * (i < 2 ? w : h))), seg = []; let a = -1, gap = 0; for (let x = x0; x < x1; x++) { let m = 0; for (let y = y0; y < y1; y++) if (!bg[y * w + x]) m++; if (m > 3) { if (a < 0) a = x; gap = 0; } else if (a >= 0 && ++gap > 9) { if (x - gap - a > 60) seg.push([a, x - gap + 1]); a = -1; } } if (a >= 0) seg.push([a, x1]);
    const o = Buffer.alloc(w * h * 4), [sa, sb] = seg[nth]; for (let y = y0; y < y1; y++) for (let x = Math.max(1, sa - 2); x < Math.min(w - 1, sb + 2); x++) { const i = y * w + x; let k = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) k += bg[i + v * w + u] ? 0 : 1; o[i * 4] = d[i * 3]; o[i * 4 + 1] = d[i * 3 + 1]; o[i * 4 + 2] = d[i * 3 + 2]; o[i * 4 + 3] = sat((k / 9 - 0.4) * 2) * 255; }
    const im = { d: o, w, h }, b = box(im, sa, sb, y0, y1); console.log(id, seg.length + '덩이', b.width + 'x' + b.height); await out(raw(im, 4).extract(b).resize({ height: 760, width: 900, fit: 'inside' }), id, { q: 86 });
  },
};
const PLAN = { sky_day: 'sky', sky_golden: 'sky', sky_night: 'sky', sky_silence: 'sky', peaks_a: 'peaks', peaks_b: 'peaks', tex_grass: 'tile', tex_forest: 'tile', tex_dirt: 'tile', tex_rock: 'tile', tex_snow: 'tile', tex_shore: 'tile', tex_cobble: 'tile', tex_slate: 'tile', tex_ashlar: 'tile', tex_strokes: 'tile', dec_rose: 'disc', dec_clock: 'disc', dec_mosaic: 'disc', dec_banners: 'banners', dec_posters: 'posters', ui_logo: 'logo', ui_paper: 'paper', ui_icons_a: 'icons', ui_icons_b: 'icons', tex_cliff: 'tile', ui_map: 'paper', key_title: 'still', still_premiere: 'still', still_silence: 'still', still_wake: 'still', still_fate: 'still', still_joy: 'still', still_earth: 'still', still_water: 'still', still_sky: 'still', ui_works_a: 'works', ui_works_b: 'works', ui_views: 'works' };
/** 도감에 오를 인물: [원화, 왼쪽에서 몇 번째 덩이, 볼 범위, 지울 자리] */
const CAST = { cast_hero: ['hero_body', 1], cast_rosa: ['npc_bell_turn', 0], cast_anton: ['npc_luthier_turn', 0], cast_folk_a: ['npc_folk_a_turn', 0], cast_folk_b: ['npc_folk_b_turn', 0], cast_husk: ['husk_turn', 0], cast_lancer: ['lancer_turn', 0], cast_brute: ['brute_turn', 0], cast_metronome: ['metronome_turn', 0], cast_crow: ['crow_turn', 0, [0, 0.57, 0, 0.53], [0.44, 0.6, 0.36, 0.6]], cast_troll: ['boss_troll_turn', 0], cast_odile: ['boss_odile_turn', 0], cast_valkyrie: ['boss_valkyrie_turn', 0], cast_silence: ['boss_silence_turn', 0] };
for (const id of Object.keys(CAST)) if ((!only.length || only.includes(id) || only.includes('cast')) && existsSync(`characters/art-src/${CAST[id][0]}.png`)) await JOBS.cast(id).catch((e) => console.log('실패', id, e.message));
await Promise.all(Object.entries(PLAN).filter(([id]) => (!only.length || only.includes(id)) && existsSync(`art-src/${id}.png`)).map(([id, k]) => JOBS[k](id).catch((e) => console.log('실패', id, e.message))));
