/** 입속 색 한 점으로 모아 둔 면이 입 밖(귀 뒤, 목)에서 보이는지 센다. 0이어야 한다. */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
export function exposed(doc) {
  const node = doc.getRoot().listNodes().find((n) => n.getName() === 'face' && n.getMesh()); if (!node) return 0;
  const p = node.getMesh().listPrimitives()[0], P = p.getAttribute('POSITION'), T = p.getAttribute('TEXCOORD_0'), I = p.getIndices().getArray(), tri = [], one = [];
  for (let k = 0; k < I.length; k += 3) {
    const v = [0, 1, 2].map((d) => P.getElement(I[k + d], [])), t = [0, 1, 2].map((d) => T.getElement(I[k + d], [])), a = v[0], e1 = sub(v[1], a), e2 = sub(v[2], a), f = { a, e1, e2, c: [0, 1, 2].map((d) => (v[0][d] + v[1][d] + v[2][d]) / 3), n: unit(cross(e1, e2)) }; tri.push(f);
    if (Math.max(...[1, 2].flatMap((d) => [Math.abs(t[d][0] - t[0][0]), Math.abs(t[d][1] - t[0][1])])) < 1e-4) one.push(f);
  }
  if (one.length < 8) return 0; const z = one.map((f) => f.c[2]).sort((a, b) => a - b)[one.length >> 1] - 0.03; let bad = 0; // 콧구멍은 앞쪽이라 세지 않는다
  for (const f of one) {
    if (f.c[2] > z || Math.hypot(...cross(f.e1, f.e2)) < 1e-8) continue;
    const u = unit(cross(f.n, Math.abs(f.n[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), w = cross(f.n, u); let out = 0;
    for (const [s, t] of [[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6]]) {
      const d = unit([0, 1, 2].map((i) => f.n[i] + u[i] * s + w[i] * t)), o = f.c.map((x, i) => x + f.n[i] * 4e-4); let hit = false;
      for (const g of tri) { const h = cross(d, g.e2), det = dot(g.e1, h); if (Math.abs(det) < 1e-14) continue; const s_ = sub(o, g.a), U = dot(s_, h) / det; if (U < 0 || U > 1) continue; const q = cross(s_, g.e1), V = dot(d, q) / det; if (V < 0 || U + V > 1) continue; const L = dot(g.e2, q) / det; if (L > 1e-6 && L < .4) { hit = true; break; } }
      if (!hit) out++;
    }
    if (out >= 3) bad++;
  }
  return bad;
}
