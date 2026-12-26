import { rmSync } from 'node:fs';
import { defineConfig } from 'vite';
/** anims.glb는 characters/에서 인물을 만들 때만 본다. 게임은 anims.bin을 읽으므로 빌드에서는 뺀다 */
const trim = { name: 'trim', apply: 'build' as const, closeBundle() { rmSync('dist/models/anims.glb', { force: true }); } };
export default defineConfig({ base: './', plugins: [trim], server: { port: 5180, strictPort: true, watch: { ignored: ['**/assets-src/**', '**/art-src/**', '**/characters/**', '**/tools/**'] } }, build: { target: 'es2022', chunkSizeWarningLimit: 2000, assetsInlineLimit: 0 } });
