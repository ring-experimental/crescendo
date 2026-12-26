import * as THREE from 'three';
import { depthMaterial, TEX, U } from '../gfx/paint.ts';
import { KIT_LAYERS, LEAF_LAYERS } from '../gfx/layers.ts';
import { Kits } from '../gfx/geo.ts';
import { bakeLamps } from '../gfx/lamps.ts';
import { Grass } from '../gfx/grass.ts';
import { Sky } from '../gfx/sky.ts';
import type { Stage } from '../gfx/stage.ts';
import { Nature } from '../gfx/nature.ts';
import { G, GROUND_LAYERS, groundTextures, Terrain, TerrainShadow } from '../gfx/terrain.ts';
import { arrayTexture, layerFiles, texture } from '../gfx/textures.ts';
import { Water } from '../gfx/water.ts';
import { ZipLines } from '../gfx/zips.ts';
import { Build } from './build.ts';
import { Ground } from './ground.ts';
import { buildCastle, castleTrees } from './castle.ts';
import { buildLandmarks, buildZips, ZIPS, sailGeo, SAILS } from './landmarks.ts';
import { buildPerches } from './perch.ts';
import { buildTown, townTrees } from './town.ts';

/** 세계 전체를 묶는다 */
export class World {
  scene = new THREE.Scene(); zips!: ZipLines; ground!: Ground; terrain!: Terrain; sky!: Sky; water!: Water; grass!: Grass; kits!: Kits; nature!: Nature; build!: Build; sails!: THREE.Mesh; private ts!: TerrainShadow; stage: Stage;
  constructor(stage: Stage) { this.stage = stage; this.scene.matrixWorldAutoUpdate = true; }
  /** after: 무거운 일(마을 짓기)보다 먼저 다 받아 둘 것 */
  async load(step: (k: number, s: string) => void, after?: Promise<unknown>) {
    const st = this.stage; let n = 0; const N = 5 + GROUND_LAYERS.length + KIT_LAYERS.length + LEAF_LAYERS.length, tick = (s: string) => step(++n / N, s);
    const strokes = texture('art/tex_strokes.webp', { srgb: false, repeat: true }).then((t) => { U.uStrokes.value = t; tick('붓을 고르는 중'); });
    const ground = Ground.load().then((g) => { this.ground = g; groundTextures(g); tick('산맥을 스케치하는 중'); });
    const kits = Kits.load().then((k) => { this.kits = k; tick('마을을 짓는 중'); });
    const sky = Sky.load().then((s) => { this.sky = s; tick('하늘을 칠하는 중'); });
    const arr = Promise.all([arrayTexture(st.r, GROUND_LAYERS.map((l) => `art/tex_${l}.webp`), 1024, () => tick('물감을 섞는 중')).then((t) => (G.uGround.value = t)), arrayTexture(st.r, layerFiles(KIT_LAYERS), st.q ? 1024 : 512, () => tick('물감을 섞는 중')).then((t) => (TEX.kit.value = t)), arrayTexture(st.r, layerFiles(LEAF_LAYERS), 1024, () => tick('나뭇잎을 그리는 중')).then((t) => (TEX.leaf.value = t))]);
    const DEC = ['dec_rose', 'dec_clock', 'dec_mosaic', 'dec_banners', 'dec_posters', 'ui_logo'], dec: Record<string, THREE.Texture> = {}, decs = Promise.all(DEC.map(async (d) => { dec[d] = await texture(`art/${d}.webp`); }));
    // 여기부터 0.2초 넘게 화면이 멎는다. 그 사이 큰 파일을 받고 있으면 받을 자리가 차서, 내 컴퓨터(localhost)에서 열 때 받기가 0.3초에 한 번씩만 이어지는 느림보가 되곤 했다
    await Promise.all([strokes, ground, kits, sky, arr, decs, after]);
    const extra = [...townTrees(), ...castleTrees()], all = new Float32Array(this.ground.trees.length + extra.length); all.set(this.ground.trees); all.set(extra, this.ground.trees.length); this.ground.trees = all;
    this.build = new Build(this.ground, this.kits, st); buildTown(this.build); buildLandmarks(this.build); buildCastle(this.build); buildPerches(this.build); buildZips(this.build); this.build.finish(dec); bakeLamps(this.build.lamps); this.scene.add(this.build.group);
    this.sails = new THREE.Mesh(sailGeo(this.build), this.build.mat); this.sails.position.set(SAILS.x, SAILS.y, SAILS.z); this.sails.rotation.y = SAILS.yaw; this.sails.layers.enable(1); st.casters.push({ mesh: this.sails, depth: depthMaterial('solid') }); this.scene.add(this.sails);
    this.clearTrees(); this.terrain = new Terrain(this.ground); this.ts = new TerrainShadow(); this.water = new Water(); this.nature = new Nature(this.kits, this.ground, st); this.scene.add(this.sky.mesh, this.terrain.mesh, this.water.mesh, this.nature.group); for (const [x, z, r, a, b] of this.nature.trunks) this.build.sol.cyl(x, z, r, a, b, 0); this.zips = new ZipLines(ZIPS); this.scene.add(this.zips.group); this.applyQuality(); tick('');
  }
  /** 구조물과 겹치는 나무와 바위를 치운다 */
  private clearTrees() { const t = this.ground.trees, o: number[] = [], sol = this.build.sol; for (let i = 0; i < t.length; i += 5) { const x = t[i], z = t[i + 1], k = t[i + 4], y = this.ground.at(x, z), r = k < 4 ? 1.7 * t[i + 3] : 0.7; let bad = false; sol.near(x, z, r + 1, (s) => { if (bad || s.y0 > y + 9 || Math.max(s.y1, s.y2) < y + 0.05) return; const dx = x - s.x, dz = z - s.z; if (s.kind) bad = Math.hypot(dx, dz) < s.w + r; else { const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; bad = Math.abs(lx) < s.w + r && Math.abs(lz) < s.d + r; } }); if (!bad) o.push(t[i], t[i + 1], t[i + 2], t[i + 3], t[i + 4]); } this.ground.trees = new Float32Array(o); }
  applyQuality() { const p = this.stage.preset; if (this.grass) { this.scene.remove(this.grass.mesh); this.grass.dispose(); } this.grass = new Grass(p.grass, p.dens); this.scene.add(this.grass.mesh); this.nature.R1 = p.tree; this.build.near = p.town; this.nature.update(new THREE.Vector3(), true); this.water.size(this.stage.w * p.refl, this.stage.h * p.refl); }
  update(dt: number, cam: THREE.PerspectiveCamera, focus: THREE.Vector3) { U.uTime.value += dt; this.sky.update(dt); this.stage.exposure = this.sky.exposure; this.grass.update(cam); this.terrain.update(cam, cam.position); this.nature.update(cam.position); this.build.update(cam.position); this.sails.rotation.z -= dt * 0.5 * U.uWind.value.z; void focus; }
  render(dt: number, cam: THREE.PerspectiveCamera, focus: THREE.Vector3) {
    this.ts.update(this.stage.r, U.uSun.value);
    this.stage.render(this.scene, cam, dt, focus, () => { this.water.reflect(this.stage.r, this.scene, cam, [this.grass.mesh]); });
  }
}
