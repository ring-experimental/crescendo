/** gzip으로 눌러 둔 묶음 파일을 풀어, 머리말(JSON)과 그 뒤의 이진 자료를 읽는다 */
export const BASE = import.meta.env.BASE_URL;
/** 큰 파일을 끝까지 받는다. 받는 도중 화면이 오래 멎으면 받기가 아주 느려져 영영 불러오는 중으로 보이는 일이 있었다(world.ts의 load에서 막는다). 이것은 그래도 멈췄을 때의 안전망이다.
 *  3초 동안 한 조각도 오지 않으면 받던 것은 둔 채 한 번 더 청하고, 먼저 끝난 쪽을 쓴다 (화면이 멎어 있던 시간은 세지 않는다) */
export const bytes = (url: string) => new Promise<ArrayBuffer>((ok, no) => {
  const on = new Set<AbortController>(); let made = 0, quiet = 0, over = false;
  const end = () => { over = true; clearInterval(tick); for (const a of on) a.abort(); };
  const go = async () => {
    const a = new AbortController(), parts: Uint8Array[] = []; let n = 0; on.add(a); quiet = 0;
    try {
      const r = await fetch(BASE + url, { signal: a.signal, cache: made++ ? 'no-store' : 'default' }); if (!r.ok || !r.body) throw new Error(`${url} 파일을 읽지 못했습니다 (${r.status})`);
      for (const d = r.body.getReader(); ;) { const { done, value } = await d.read(); if (done) break; parts.push(value); n += value.length; quiet = 0; }
      if (over) return; on.delete(a); end(); const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } ok(out.buffer);
    } catch (e) { on.delete(a); if (!over && !on.size) { end(); no(e); } }
  };
  const tick = setInterval(() => { if (++quiet >= 12 && made < 4) { console.info(url, '받기가 멈춰 다시 청합니다'); void go(); } }, 250); void go();
});
export async function gunzip(url: string): Promise<ArrayBuffer> {
  const b = await bytes(url), u = new Uint8Array(b);
  // 서버가 이미 풀어서 준 경우
  if (u[0] !== 0x1f || u[1] !== 0x8b) return b;
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export class Pack {
  head: any; private o: number; private b: ArrayBuffer;
  constructor(b: ArrayBuffer) { this.b = b; const n = new DataView(b).getUint32(0, true); this.head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); this.o = 4 + n; }
  private take(bytes: number) { const s = this.b.slice(this.o, this.o + bytes); this.o += bytes; return s; }
  i16(n: number) { return new Int16Array(this.take(n * 2)); }
  i8(n: number) { return new Int8Array(this.take(n)); }
  u8(n: number) { return new Uint8Array(this.take(n)); }
  f32(n: number) { return new Float32Array(this.take(n * 4)); }
  u32(n: number) { return new Uint32Array(this.take(n * 4)); }
  text(n: number) { return new TextDecoder().decode(this.take(n)); }
  align() { this.o += (4 - (this.o % 4)) % 4; }
}
export const loadPack = async (url: string) => new Pack(await gunzip(url));
export async function loadBitmap(url: string, size?: [number, number]) {
  const r = await fetch(BASE + url); if (!r.ok) throw new Error(`${url} 그림을 읽지 못했습니다 (${r.status})`);
  return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(size ? { resizeWidth: size[0], resizeHeight: size[1], resizeQuality: 'high' as const } : {}) });
}
