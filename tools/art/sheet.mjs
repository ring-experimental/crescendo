/** 그림 여러 장을 한 장에 모은다: node tools/art/sheet.mjs 결과.jpg 칸너비 열수 파일... */
import sharp from 'sharp';
const [out, w, cols, ...files] = process.argv.slice(2);
const W = +w, K = +cols, H = Math.round(W * 0.62);
const comp = [];
for (let i = 0; i < files.length; i++) {
  const b = await sharp(files[i]).resize(W - 6, H - 26, { fit: 'contain', background: '#404040' }).flatten({ background: '#808080' }).toBuffer();
  const x = (i % K) * W, y = Math.floor(i / K) * H;
  comp.push({ input: b, left: x + 3, top: y + 22 });
  comp.push({ input: Buffer.from(`<svg width="${W}" height="22"><text x="5" y="16" font-size="14" font-family="Arial" fill="#fff">${files[i].split(/[\\/]/).pop()}</text></svg>`), left: x, top: y });
}
await sharp({ create: { width: W * K, height: H * Math.ceil(files.length / K), channels: 3, background: '#202020' } }).composite(comp).jpeg({ quality: 84 }).toFile(out);
