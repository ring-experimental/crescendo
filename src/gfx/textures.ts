import * as THREE from 'three';
import { loadBitmap } from '../core/pack.ts';
import type { Layer } from './layers.ts';

/** 여러 그림을 한 배열 질감으로 그래픽 메모리에 바로 올린다 */
export async function arrayTexture(r: THREE.WebGLRenderer, files: string[], size: number, onStep?: () => void) {
  const t = new THREE.DataArrayTexture(null, size, size, files.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.source.dataReady = false; t.needsUpdate = true;
  r.initTexture(t); const gl = r.getContext() as WebGL2RenderingContext, h = (r.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture;
  const imgs = await Promise.all(files.map(async (f) => { const b = await loadBitmap(f, [size, size]); onStep?.(); return b; }));
  r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, h);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  imgs.forEach((b, i) => { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); });
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); r.state.unbindTexture();
  return t;
}
export const layerFiles = (l: Layer[]) => l.map((x) => `models/tex/${x.id}.webp`);
export async function texture(url: string, opt: { srgb?: boolean; repeat?: boolean; mirror?: boolean; mips?: boolean; flip?: boolean } = {}) {
  const t = new THREE.Texture(await loadBitmap(url)); t.colorSpace = opt.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.flipY = false;
  t.wrapS = opt.mirror ? THREE.MirroredRepeatWrapping : opt.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = opt.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.generateMipmaps = opt.mips !== false; t.minFilter = opt.mips !== false ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
