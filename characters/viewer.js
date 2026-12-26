import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Springs } from './springs.js';
import { Wings } from './wings.js';

const $ = (s) => document.querySelector(s), P = new URLSearchParams(location.search);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const load = (u) => loader.loadAsync(u + '?' + Date.now());
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#a9b3b8');
const cam = new THREE.PerspectiveCamera(38, 1, 0.05, 200), orbit = new OrbitControls(cam, renderer.domElement);
scene.add(new THREE.HemisphereLight('#dfe8f2', '#8b8068', 2.1));
const sun = new THREE.DirectionalLight('#ffe9c8', 2.4); sun.position.set(-3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 6, bottom: -2 }); sun.shadow.bias = -5e-4; sun.shadow.normalBias = 0.02; scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: '#8f957f', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const grid = new THREE.GridHelper(20, 20, '#6e745f', '#7f866f'); grid.position.y = 0.002; scene.add(grid);

let list = [], lib = [], cur = null;
/** 라이브러리 동작을 인물에 맞춘다: 회전만 쓰고, root·pelvis의 이동은 골반 높이의 비율로 */
function retarget(clip, src, model) {
  const pel = model.getObjectByName('pelvis'), sp = src.getObjectByName('pelvis'); if (!pel || !sp) return clip;
  const k = pel.position.length() / sp.position.length(), tr = [];
  for (const t of clip.tracks) {
    const [n, p] = [t.name.slice(0, t.name.lastIndexOf('.')), t.name.slice(t.name.lastIndexOf('.') + 1)], b = model.getObjectByName(n); if (!b) continue;
    if (p === 'quaternion') tr.push(t);
    else if (p === 'position' && (n === 'root' || n === 'pelvis')) { const s = src.getObjectByName(n).userData.rest ?? src.getObjectByName(n).position, r = b.position.clone(), c = t.clone(); for (let i = 0; i < c.values.length; i += 3) { c.values[i] = r.x + (c.values[i] - s.x) * k; c.values[i + 1] = r.y + (c.values[i + 1] - s.y) * k; c.values[i + 2] = r.z + (c.values[i + 2] - s.z) * k; } tr.push(c); }
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tr);
}
async function init() {
  const [m, a, x] = await Promise.all([fetch('dist/manifest.json?' + Date.now()).then((r) => r.json()).catch(() => []), load('work/anims.glb'), load('dist/anims_extra.glb').catch(() => null)]);
  a.scene.traverse((o) => { if (o.isBone) o.userData.rest = o.position.clone(); });
  list = m; lib = a.animations.map((c) => [c, a.scene]); if (x) lib.push(...x.animations.map((c) => [c, x.scene]));
  $('#who').append(...list.filter((e) => e.file).map((e) => new Option(`${e.id} (${e.status})`, e.id)));
  if (P.get('id')) $('#who').value = P.get('id');
  await show($('#who').value || 'hero');
}
async function show(id) {
  const e = list.find((x) => x.id === id) ?? { id, file: id + '.glb', weapon: null, height: 1.8 };
  if (cur) { scene.remove(cur.root); cur = null; }
  const [g, w] = await Promise.all([load((window.DIR ?? 'dist/') + e.file), e.weapon ? load('dist/' + e.weapon).catch(() => null) : null]);
  const root = new THREE.Group(), model = g.scene; root.add(model); scene.add(root);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material; m.userData.std = m; } });
  const own = g.animations.length ? g.animations.map((c) => c) : null, clips = own ?? lib.map(([c, s]) => retarget(c, s, model));
  const mixer = new THREE.AnimationMixer(model), springs = new Springs(model, g.scene.userData.springs), wings = new Wings(model, springs);
  if (w) { const grip = model.getObjectByName('x_grip_r'); if (grip) { grip.add(w.scene); w.scene.traverse((o) => { if (o.isMesh) o.castShadow = true; }); } }
  const H = e.height ?? 1.8; cur = { e, root, model, clips, mixer, springs, wings, weapon: w?.scene, H };
  const s = $('#clip'), old = P.get('clip') || s.value; s.replaceChildren(...clips.map((c) => new Option(c.name, c.name))); s.value = clips.some((c) => c.name === old) ? old : clips.find((c) => /Idle_Loop|idle|fly/.test(c.name))?.name ?? clips[0].name;
  let tri = 0, far = 0; model.traverse((o) => { if (o.isMesh && !(w && isIn(o, w.scene))) { const n = (o.geometry.index?.count ?? 0) / 3; if (/_lod1$/.test(o.name)) far += n; else tri += n; } });
  $('#info').textContent = `키 ${H}m · 면 ${tri} / ${far}\n뼈 ${model.getObjectsByProperty('isBone', true).length} · 흔들림 ${springs.chains.length}줄\n${e.notes ?? ''}`;
  play(s.value); apply(); view(P.get('view') || 'front');
}
const isIn = (o, p) => { while (o) { if (o === p) return true; o = o.parent; } return false; };
function play(name) { const c = cur.clips.find((x) => x.name === name); cur.mixer.stopAllAction(); cur.springs.rest(); cur.act = cur.mixer.clipAction(c); cur.act.play(); cur.springs.reset(); }
function apply() {
  const lod = $('#lod').checked, flat = $('#flat').checked;
  cur.root.traverse((o) => {
    if (!o.isMesh) return;
    const has = o.parent?.children.some((x) => x.name === o.name.replace(/_lod1$/, '') + '_lod1');
    o.visible = /_lod1$/.test(o.name) ? lod : !(lod && has);
    const m = o.userData.std ?? (o.userData.std = o.material);
    if (window.TINT?.[m.name]) m.color.set(window.TINT[m.name]);   // 갈아입힐 색 시험: TINT = { tint_a: '#a8483c' }
    o.material = flat ? (o.userData.flat ??= new THREE.MeshBasicMaterial({ map: m.map, side: m.side })) : m;
    for (const el of document.querySelectorAll('[data-m]')) { const i = o.morphTargetDictionary?.[el.dataset.m]; if (i !== undefined) o.morphTargetInfluences[i] = +el.value; }
  });
  if (cur.weapon) cur.weapon.visible = $('#weapon').checked;
  if (cur.helper) scene.remove(cur.helper);
  if ($('#bones').checked) scene.add((cur.helper = new THREE.SkeletonHelper(cur.model)));
}
/** 보는 자리. H: 키. 'h:각:거리:높이:머리에서 본 과녁의 높이'는 머리 뼈 둘레 (각은 앞에서 왼쪽으로 라디안, 나머지는 m) */
function place(c, v, H, at = new THREE.Vector3()) {
  if (v.startsWith('h:')) { const [a, d, y = 0, t = 0] = v.slice(2).split(':').map(Number), g = cur.model.getObjectByName('Head').getWorldPosition(new THREE.Vector3()); g.y += t; c.position.set(g.x + Math.sin(a) * d, g.y - t + y, g.z + Math.cos(a) * d); c.lookAt(g); return g; }
  const f = { back: [[1.2, H * 0.55 + 1.1, -6 * Math.max(1, H / 1.8)], [0, H * 0.52, 0]], near: [[0.5 * H, H * 0.85, -1.75 * H], [0, H * 0.5, 0]], front: [[0.0, H * 0.62, 2.35 * H], [0, H * 0.5, 0]], side: [[2.35 * H, H * 0.6, 0], [0, H * 0.5, 0]], q: [[1.5 * H, H * 0.8, 1.7 * H], [0, H * 0.48, 0]], qb: [[-1.3 * H, H * 0.95, -1.9 * H], [0, H * 0.48, 0]], face: [[0.12 * H, H * 0.93, 0.46 * H], [0, H * 0.905, 0]], top: [[0, H * 2.6, -1.4 * H], [0, H * 0.5, 0]], crown: [[0.1 * H, H * 1.36, 0.22 * H], [0, H * 0.93, 0]], nape: [[-0.2 * H, H * 1.06, -0.44 * H], [0, H * 0.9, 0]], neckl: [[0.36 * H, H * 0.93, -0.24 * H], [0, H * 0.875, 0]], neckr: [[-0.36 * H, H * 0.93, -0.24 * H], [0, H * 0.875, 0]] }[v] ?? [[0, H * 0.6, 2.4 * H], [0, H * 0.5, 0]];
  c.position.set(...f[0]).add(at); c.lookAt(at.clone().add(new THREE.Vector3(...f[1]))); return new THREE.Vector3(...f[1]).add(at);
}
function view(v) { orbit.target.copy(place(cam, v, cur.H)); orbit.update(); }
const step = (dt) => { cur.mixer.update(dt); cur.model.updateMatrixWorld(true); const wg = window.WING ?? [+($('#open')?.value ?? 0), +($('#lift')?.value ?? 0)]; cur.wings.pose(...(typeof wg === 'function' ? wg(cur.act.time) : wg)); if ($('#spring').checked) cur.springs.update(dt, +$('#wind').value); };
/** 여러 동작·순간·방향을 한 장으로 찍어 work/shots/<name>.png에 둔다.  cells: [[동작, 보는 자리, 순간 0..1]…], cols: 한 줄의 칸 수 */
window.sheet = async (name, id, cells, cols = 6, w = 320, h = 420) => {
  await show(id); busy = true; const cv = document.createElement('canvas'); cv.width = w * Math.min(cols, cells.length); cv.height = h * Math.ceil(cells.length / cols); const g = cv.getContext('2d'), size = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); const c = new THREE.PerspectiveCamera(38, w / h, 0.05, 200), at = new THREE.Vector3();
  for (const [n, [clip, v, f]] of cells.entries()) {
    play(clip); const a = cur.act, d = a.getClip().duration, goal = f * d; let now = goal - 0.7;   // 0.7초 앞에서부터 흔들림을 돌린다
    a.time = ((now % d) + d) % d; cur.mixer.update(0); cur.springs.reset();
    while (now < goal - 1e-6) { const dt = Math.min(1 / 60, goal - now); if (now < 0 && now + dt >= 0) { a.time = 0; cur.mixer.update(0); } else step(dt); now += dt; }
    cur.model.updateMatrixWorld(true); at.set(0, 0, 0); const o = cur.model.getObjectByName(v === 'face' ? 'Head' : 'pelvis'); if (o) { o.getWorldPosition(at); at.y = v === 'face' ? at.y - 0.888 * cur.H : 0; }
    place(c, v, cur.H, at); sun.position.set(-3, 6, 4).multiplyScalar(Math.max(1, cur.H / 1.8)).add(at); sun.target.position.copy(at); sun.target.updateMatrixWorld(); renderer.render(scene, c); const x = (n % cols) * w, y = Math.floor(n / cols) * h; g.drawImage(renderer.domElement, x, y); g.fillStyle = '#1d2230'; g.font = '13px sans-serif'; g.fillText(`${clip} ${goal.toFixed(2)}s ${v}`, x + 6, y + 16);
  }
  renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y); busy = false;
  await fetch('/__shot?name=' + name, { method: 'POST', body: cv.toDataURL('image/png') }); return name + ' ' + cv.width + 'x' + cv.height;
};
let busy = false; const clock = new THREE.Timer();
const fit = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
addEventListener('resize', fit); fit();
$('#who').onchange = () => { P.delete('clip'); show($('#who').value); }; $('#clip').onchange = () => play($('#clip').value);
for (const el of document.querySelectorAll('#lod,#flat,#weapon,#bones,[data-m]')) el.oninput = apply;
$('#spring').oninput = () => cur.springs.rest();
for (const b of document.querySelectorAll('[data-v]')) b.onclick = () => view(b.dataset.v);
renderer.setAnimationLoop(() => { clock.update(); if (busy || !cur) return; step(Math.min(clock.getDelta(), 0.05) * +$('#speed').value); orbit.update(); renderer.render(scene, cam); });
window.V = { show, play, view, apply, get cur() { return cur; }, THREE };
init().then(() => { window.ready = true; });
