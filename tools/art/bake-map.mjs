/**
 * 게임 세계를 하늘에서 내려다본 지도를 굽는다. 유화판과 스케치판 두 장.
 *   W=1024 H=1024 TAB=9 node tools/test/chrome.mjs run tools/art/bake-map.mjs
 */
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
export default async (p) => {
  await p.goto('http://localhost:5180/?test&q=2'); await p.until('window.READY===true', 90000);
  const T = 5, PX = 2048;
  await p.eval(() => { const g = window.game; g.run = false; g.pl.place(0, -500, 0); g.rig.root.visible = false; g.world.zips.group.visible = false; g.stage.auto = false; g.world.sky.hour = 14.2; });
  const out = {};
  for (const kind of ['oil']) {
    const comps = [];
    for (let j = 0; j < T; j++) {
      const row = await p.eval(async (kind, j, T, PX) => {
        const g = window.game, st = g.stage, w = g.world, U = w.water.mat.uniforms, S = 1638.4, t = S / T, L = [], N = PX / T; st.sil = kind === 'ink' ? 1 : 0; st.vig = 0; st.zones.forEach((z) => z.set(0, 0, 0, 0));
        const cam = g.cam.c.clone(), H = 1500; cam.aspect = 1; cam.fov = (2 * Math.atan((t * 0.5 * 1.12) / H) * 180) / Math.PI; cam.near = 700; cam.far = 1800; cam.up.set(0, 0, -1); cam.updateProjectionMatrix();
        for (let i = 0; i < T; i++) {
          const x = -S / 2 + (i + 0.5) * t, z = -S / 2 + (j + 0.5) * t, y = Math.max(0, w.ground.at(x, z)), c = document.createElement('canvas'); c.width = c.height = Math.ceil(N * 1.12); const q = c.getContext('2d');
          cam.position.set(x, H, z); cam.rotation.set(-Math.PI / 2, 0, 0); cam.updateMatrixWorld(true); const f = cam.position.clone().set(x, y, z);
          for (let k = 0; k < 12; k++) { U.uTime.value += 0.016; w.sky.hour = 14.2; w.sky.update(0); st.exposure = w.sky.exposure * 1.05; w.grass.update(cam); w.terrain.update(cam, f); w.nature.update(f, true); w.build.update(f); U.uFogD.value.set(0, 0, 0, 0); w.water.on = false; w.render(0.016, cam, f); }
          q.drawImage(st.r.domElement, 0, 0, c.width, c.height); L.push(c.toDataURL('image/png').split(',')[1]);
        } return L;
      }, kind, j, T, PX);
      row.forEach((b, i) => comps.push([i, j, Buffer.from(b, 'base64')]));
    }
    // 가장자리를 12% 겹치게 찍어 이음매를 부드럽게 섞는다
    const N = PX / T, M = Math.ceil(N * 1.12), o = Math.round((M - N) / 2), acc = new Float32Array(PX * PX * 4);
    for (const [i, j, b] of comps) { const { data, info } = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true }); for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const X = Math.round(i * N) - o + x, Y = Math.round(j * N) - o + y; if (X < 0 || Y < 0 || X >= PX || Y >= PX) continue; const e = Math.min(x, y, M - 1 - x, M - 1 - y) / (2 * o), w = Math.min(1, Math.max(0.0005, e)), q = (Y * PX + X) * 4, s = (y * info.width + x) * 3; acc[q] += data[s] * w; acc[q + 1] += data[s + 1] * w; acc[q + 2] += data[s + 2] * w; acc[q + 3] += w; } }
    const buf = Buffer.alloc(PX * PX * 3); for (let q = 0; q < PX * PX; q++) for (let c = 0; c < 3; c++) buf[q * 3 + c] = acc[q * 4 + c] / acc[q * 4 + 3];
    const raw = { raw: { width: PX, height: PX, channels: 3 } }, im = await sharp(buf, raw).modulate({ saturation: 1.12 }).linear(1.08, -6).png().toBuffer(); out.oil = (await sharp(im).webp({ quality: 82 }).toFile('public/map/map_oil.webp')).size;
    // 스케치판: 밝기의 경계를 잉크 선으로, 어두운 곳은 빗금으로
    const g = await sharp(im).greyscale().raw().toBuffer(), b1 = await sharp(im).greyscale().blur(1.1).raw().toBuffer(), b2 = await sharp(im).greyscale().blur(3.4).raw().toBuffer(), b3 = await sharp(im).greyscale().blur(14).raw().toBuffer(), k = Buffer.alloc(PX * PX * 3), P = [238, 227, 205], I = [70, 60, 62]; void g;
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) { const q = y * PX + x, d = b2[q] - b1[q], ln = Math.min(1, Math.max(0, (d - 2.2) / 15)), dark = Math.max(0, (118 - b3[q]) / 118), h = Math.sin((x + y) * 0.62 + Math.sin(y * 0.021) * 2.4) > 0.72 ? dark * 0.85 : 0, wash = dark * 0.2 + Math.max(0, (b3[q] - b1[q]) / 255) * 0.35, a = Math.min(1, ln * 0.82 + h * 0.34 + wash); for (let c = 0; c < 3; c++) k[q * 3 + c] = P[c] + (I[c] - P[c]) * a; }
    out.ink = (await sharp(k, raw).webp({ quality: 74 }).toFile('public/map/map_ink.webp')).size;
  }
  console.log(JSON.stringify(out));
};
