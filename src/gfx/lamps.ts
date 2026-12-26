import * as THREE from 'three';
import { U } from './paint.ts';

const R = 11.5, N = 1024, HMAX = 200;
/** 가로등이 땅과 벽에 던지는 빛을 위에서 내려다본 그림 한 장에 굽는다. RG 등까지의 방향, B 세기, A 등의 높이 */
export function bakeLamps(lamps: THREE.Vector3[]) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const l of lamps) { x0 = Math.min(x0, l.x - R); x1 = Math.max(x1, l.x + R); z0 = Math.min(z0, l.z - R); z1 = Math.max(z1, l.z + R); }
  const size = Math.max(x1 - x0, z1 - z0) + 2, c = size / N, a = new Float32Array(N * N * 4), px = new Uint8Array(N * N * 4), k = Math.ceil(R / c);
  for (const l of lamps) { const ci = Math.round((l.x - x0) / c - 0.5), cj = Math.round((l.z - z0) / c - 0.5); for (let j = Math.max(0, cj - k); j <= Math.min(N - 1, cj + k); j++) for (let i = Math.max(0, ci - k); i <= Math.min(N - 1, ci + k); i++) { const dx = l.x - (x0 + (i + 0.5) * c), dz = l.z - (z0 + (j + 0.5) * c), d = Math.hypot(dx, dz) / R; if (d >= 1) continue; const w = (1 - d * d) ** 2, o = (j * N + i) * 4; a[o] += (dx / R) * w; a[o + 1] += (dz / R) * w; a[o + 2] += w; a[o + 3] += l.y * w; } }
  for (let o = 0; o < a.length; o += 4) { const w = a[o + 2]; if (!w) { px[o] = px[o + 1] = 128; continue; } px[o] = Math.round((a[o] / w * 0.5 + 0.5) * 255); px[o + 1] = Math.round((a[o + 1] / w * 0.5 + 0.5) * 255); px[o + 2] = Math.round(Math.min(1, w) * 255); px[o + 3] = Math.round(Math.min(1, a[o + 3] / w / HMAX) * 255); }
  const t = new THREE.DataTexture(px, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uLamp.value = t; U.uLampR.value.set(x0, z0, 1 / (c * N), HMAX);
}
export const LAMP_R = R;
