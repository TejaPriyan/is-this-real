// Generates public/samples/unsigned-gradient.png: a plain, UNSIGNED PNG (no C2PA data).
// Pure Node, no dependencies. Runs automatically before `dev` and `build`.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 640;
const H = 420;

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

const stride = 1 + W * 3;
const raw = Buffer.alloc(stride * H);
const circles = [
  { x: 210, y: 190, r: 120, c: [255, 214, 120] },
  { x: 400, y: 230, r: 150, c: [96, 120, 255] },
  { x: 500, y: 120, r: 70, c: [255, 120, 150] },
];
for (let y = 0; y < H; y++) {
  raw[y * stride] = 0; // filter: none
  for (let x = 0; x < W; x++) {
    const t = x / W;
    const u = y / H;
    let r = 24 + 60 * t + 20 * u;
    let g = 28 + 40 * u;
    let b = 70 + 130 * (1 - u) * (0.5 + 0.5 * t);
    for (const k of circles) {
      const d = Math.hypot(x - k.x, y - k.y);
      if (d < k.r) {
        const a = 0.55 * (1 - d / k.r) + 0.15;
        r = r * (1 - a) + k.c[0] * a;
        g = g * (1 - a) + k.c[1] * a;
        b = b * (1 - a) + k.c[2] * a;
      }
    }
    const i = y * stride + 1 + x * 3;
    raw[i] = Math.min(255, r);
    raw[i + 1] = Math.min(255, g);
    raw[i + 2] = Math.min(255, b);
  }
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // RGB
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../public/samples');
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'unsigned-gradient.png'), png);
console.log(`[samples] wrote public/samples/unsigned-gradient.png (${png.length} bytes)`);
