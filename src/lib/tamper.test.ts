import { deflateSync, inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { canTamper, crc32, tamperBytes, TamperError } from './tamper';

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const concat = (...parts: number[][]) => Uint8Array.from(parts.flat());

describe('tamperBytes: JPEG', () => {
  const app11 = [0xff, 0xeb, 0x00, 0x08, 0x4a, 0x50, 0x00, 0x00, 0xaa, 0xbb]; // pretend JUMBF
  const dqt = [0xff, 0xdb, 0x00, 0x04, 0x01, 0x02];
  const sos = [0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00];
  const scan = Array.from({ length: 64 }, (_, i) => (i % 7 === 3 ? 0x00 : 0x10 + (i % 40)));
  scan.splice(10, 0, 0xff, 0x00); // stuffed 0xFF
  const eoi = [0xff, 0xd9];
  const file = concat([0xff, 0xd8], app11, dqt, sos, scan, eoi);
  const scanStart = 2 + app11.length + dqt.length + sos.length;
  const scanEnd = scanStart + scan.length;

  it('flips exactly one byte, inside the scan data only', async () => {
    const { bytes, info } = await tamperBytes(file, 'image/jpeg');
    expect(bytes.length).toBe(file.length);
    const diffs = [...file].map((b, i) => (b !== bytes[i] ? i : -1)).filter((i) => i >= 0);
    expect(diffs).toHaveLength(1);
    expect(diffs[0]).toBeGreaterThanOrEqual(scanStart);
    expect(diffs[0]).toBeLessThan(scanEnd);
    expect(info.offset).toBe(diffs[0]);
    expect(info.offsetKind).toBe('file');
    expect(bytes[diffs[0]]).not.toBe(0xff);
    // headers + manifest segment untouched
    expect([...bytes.slice(0, scanStart)]).toEqual([...file.slice(0, scanStart)]);
    // EOI untouched
    expect([...bytes.slice(-2)]).toEqual([0xff, 0xd9]);
  });

  it('does not mutate its input', async () => {
    const copy = file.slice();
    await tamperBytes(file, 'image/jpeg');
    expect([...file]).toEqual([...copy]);
  });

  it('rejects non-JPEG data', async () => {
    await expect(tamperBytes(new Uint8Array([1, 2, 3, 4]), 'image/jpeg')).rejects.toBeInstanceOf(TamperError);
  });
});

function pngChunk(type: string, data: number[]): number[] {
  const body = Uint8Array.from([...ascii(type), ...data]);
  const crc = crc32(body);
  const len = data.length;
  return [
    (len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255,
    ...body,
    (crc >>> 24) & 255, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255,
  ];
}

describe('tamperBytes: PNG', () => {
  const W = 4;
  const H = 6;
  const stride = 1 + W * 3;
  const raw = Uint8Array.from({ length: stride * H }, (_, i) => (i % stride === 0 ? 0 : (i * 7) % 251));
  const z = Array.from(deflateSync(raw));
  const ihdr = [0, 0, 0, W, 0, 0, 0, H, 8, 2, 0, 0, 0];
  const caBX = Array.from({ length: 20 }, (_, i) => 200 - i);
  const file = concat(
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    pngChunk('IHDR', ihdr),
    pngChunk('caBX', caBX),
    pngChunk('IDAT', z.slice(0, 10)),
    pngChunk('IDAT', z.slice(10)),
    pngChunk('IEND', []),
  );

  function parse(b: Uint8Array) {
    const out: { type: string; data: Uint8Array; crcOk: boolean }[] = [];
    let p = 8;
    while (p < b.length) {
      const len = ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
      const type = String.fromCharCode(...b.slice(p + 4, p + 8));
      const data = b.slice(p + 8, p + 8 + len);
      const stored = ((b[p + 8 + len] << 24) | (b[p + 9 + len] << 16) | (b[p + 10 + len] << 8) | b[p + 11 + len]) >>> 0;
      out.push({ type, data, crcOk: crc32(b.slice(p + 4, p + 8 + len)) === stored });
      p += 12 + len;
    }
    return out;
  }

  it('changes exactly one pixel byte, keeps caBX identical, and keeps the PNG valid', async () => {
    const { bytes, info } = await tamperBytes(file, 'image/png');
    const chunks = parse(bytes);
    expect(chunks.every((c) => c.crcOk)).toBe(true);
    expect(chunks.map((c) => c.type)).toEqual(['IHDR', 'caBX', 'IDAT', 'IEND']);
    expect([...chunks[1].data]).toEqual(caBX);

    const newRaw = inflateSync(Buffer.from(chunks[2].data));
    expect(newRaw.length).toBe(raw.length);
    const diffs = [...raw].map((b, i) => (b !== newRaw[i] ? i : -1)).filter((i) => i >= 0);
    expect(diffs).toHaveLength(1);
    expect(diffs[0] % stride).not.toBe(0); // never a filter byte
    expect(info.offsetKind).toBe('pixel-data');
    expect(info.offset).toBe(diffs[0]);
  });

  it('refuses interlaced PNGs', async () => {
    const bad = concat(
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      pngChunk('IHDR', [0, 0, 0, W, 0, 0, 0, H, 8, 2, 0, 0, 1]),
      pngChunk('IDAT', z),
      pngChunk('IEND', []),
    );
    await expect(tamperBytes(bad, 'image/png')).rejects.toBeInstanceOf(TamperError);
  });
});

describe('tamperBytes: WebP', () => {
  it('flips one byte inside the VP8 payload past its frame header', async () => {
    const vp8 = Array.from({ length: 64 }, (_, i) => (i * 3) % 200);
    const c2pa = [1, 2, 3, 4, 5, 6, 7, 8];
    const chunk = (t: string, d: number[]) => [...ascii(t), d.length & 255, (d.length >> 8) & 255, 0, 0, ...d];
    const body = [...ascii('WEBP'), ...chunk('VP8 ', vp8), ...chunk('C2PA', c2pa)];
    const file = concat(ascii('RIFF'), [body.length & 255, (body.length >> 8) & 255, 0, 0], body);
    const { bytes, info } = await tamperBytes(file, 'image/webp');
    const diffs = [...file].map((b, i) => (b !== bytes[i] ? i : -1)).filter((i) => i >= 0);
    expect(diffs).toHaveLength(1);
    const vp8Start = 12 + 8;
    expect(diffs[0]).toBeGreaterThanOrEqual(vp8Start + 10);
    expect(diffs[0]).toBeLessThan(vp8Start + vp8.length);
    expect(info.format).toBe('webp');
  });
});

describe('canTamper', () => {
  it('only allows formats we can safely modify', () => {
    expect(canTamper('image/jpeg')).toBe(true);
    expect(canTamper('image/png')).toBe(true);
    expect(canTamper('image/webp')).toBe(true);
    expect(canTamper('image/heic')).toBe(false);
    expect(canTamper('image/svg+xml')).toBe(false);
  });
});
