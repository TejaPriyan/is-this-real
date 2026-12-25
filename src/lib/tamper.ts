/**
 * Byte-flip tamper simulation. Pure functions on Uint8Array: no C2PA library involved.
 *
 * Goal: change the IMAGE DATA, never the manifest or headers, so the file still opens but
 * the signed hash no longer matches.
 *  - JPEG: flip one byte inside the entropy-coded scan data (after SOS). The manifest lives in APP11 segments.
 *  - PNG : inflate IDAT, flip one pixel byte, re-deflate, fix the chunk CRC. (A raw flip would break
 *          the zlib stream / CRC and the file might not open.) The manifest lives in a caBX chunk.
 *  - WebP: flip one byte in the middle of the VP8/VP8L payload. The manifest lives in a C2PA chunk.
 */

export interface TamperInfo {
  format: 'jpeg' | 'png' | 'webp';
  region: string;
  offset: number;
  offsetKind: 'file' | 'pixel-data';
  before: number;
  after: number;
  contextStart: number;
  contextBefore: number[];
  contextAfter: number[];
  originalSize: number;
  newSize: number;
}

export class TamperError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TamperError';
  }
}

export const TAMPER_FORMATS = ['JPEG', 'PNG', 'WebP'];
export function canTamper(mime: string): boolean {
  return mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp';
}

export async function tamperBytes(
  bytes: Uint8Array,
  mime: string,
): Promise<{ bytes: Uint8Array; info: TamperInfo }> {
  switch (mime) {
    case 'image/jpeg':
      return tamperJpeg(bytes);
    case 'image/png':
      return tamperPng(bytes);
    case 'image/webp':
      return tamperWebp(bytes);
    default:
      throw new TamperError(`The tamper demo supports ${TAMPER_FORMATS.join(', ')} files.`);
  }
}

/* ---------------------------------------------------------------- helpers */

const u32be = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const u32le = (b: Uint8Array, o: number) => ((b[o + 3] << 24) | (b[o + 2] << 16) | (b[o + 1] << 8) | b[o]) >>> 0;
const tag = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

function context(src: Uint8Array, out: Uint8Array, idx: number) {
  const start = Math.max(0, idx - 7);
  const end = Math.min(src.length, start + 16);
  return { contextStart: start, contextBefore: Array.from(src.slice(start, end)), contextAfter: Array.from(out.slice(start, end)) };
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/* ---------------------------------------------------------------- JPEG */

function tamperJpeg(src: Uint8Array) {
  if (src[0] !== 0xff || src[1] !== 0xd8) throw new TamperError("This doesn't look like a valid JPEG.");
  const scans: [number, number][] = [];
  let i = 2;
  while (i + 1 < src.length) {
    if (src[i] !== 0xff) throw new TamperError('Unexpected data while walking JPEG segments.');
    while (src[i + 1] === 0xff) i++; // fill bytes
    const marker = src[i + 1];
    if (marker === 0xd9) break; // EOI
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = (src[i + 2] << 8) | src[i + 3];
    if (marker === 0xda) {
      const start = i + 2 + len;
      let end = start;
      while (end + 1 < src.length) {
        if (src[end] === 0xff && src[end + 1] !== 0x00 && !(src[end + 1] >= 0xd0 && src[end + 1] <= 0xd7)) break;
        end++;
      }
      scans.push([start, end]);
      i = end;
      continue;
    }
    i += 2 + len;
  }
  if (scans.length === 0) throw new TamperError('No image scan data found in this JPEG.');
  const [start, end] = scans.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
  if (end - start < 8) throw new TamperError('The image data in this JPEG is too small to modify safely.');

  // Find a byte that is not 0xFF and not preceded by 0xFF (avoid creating/destroying markers or stuffing).
  const mid = start + Math.floor((end - start) / 2);
  let idx = -1;
  for (let k = mid; k < end - 1; k++) {
    if (src[k] !== 0xff && src[k - 1] !== 0xff) {
      idx = k;
      break;
    }
  }
  if (idx < 0) throw new TamperError('Could not find a safe byte to flip in this JPEG.');

  const out = src.slice();
  const before = src[idx];
  let after = before ^ 0x04;
  if (after === 0xff) after = before ^ 0x02;
  out[idx] = after;
  return {
    bytes: out,
    info: {
      format: 'jpeg' as const,
      region: 'Entropy-coded image data (after the JPEG “start of scan” marker). The credentials in the APP11 segment and all headers are untouched.',
      offset: idx,
      offsetKind: 'file' as const,
      before,
      after,
      originalSize: src.length,
      newSize: out.length,
      ...context(src, out, idx),
    },
  };
}

/* ---------------------------------------------------------------- PNG */

async function transform(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  writer.write(data as unknown as BufferSource).catch(() => undefined);
  writer.close().catch(() => undefined);
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

async function tamperPng(src: Uint8Array) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (src.length < 33 || sig.some((b, k) => src[k] !== b)) throw new TamperError("This doesn't look like a valid PNG.");

  const chunks: { type: string; start: number; end: number; dataStart: number; len: number }[] = [];
  let p = 8;
  while (p + 12 <= src.length) {
    const len = u32be(src, p);
    const end = p + 12 + len;
    if (end > src.length) throw new TamperError('PNG chunk runs past the end of the file.');
    const type = tag(src, p + 4);
    chunks.push({ type, start: p, end, dataStart: p + 8, len });
    p = end;
    if (type === 'IEND') break;
  }
  const ihdr = chunks.find((c) => c.type === 'IHDR');
  const idats = chunks.filter((c) => c.type === 'IDAT');
  if (!ihdr || idats.length === 0) throw new TamperError('PNG is missing its header or image data.');

  const width = u32be(src, ihdr.dataStart);
  const height = u32be(src, ihdr.dataStart + 4);
  const bitDepth = src[ihdr.dataStart + 8];
  const colorType = src[ihdr.dataStart + 9];
  const interlace = src[ihdr.dataStart + 12];
  if (interlace !== 0) throw new TamperError("Interlaced PNGs aren't supported by the tamper demo. Try a JPEG or a non-interlaced PNG.");
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[colorType];
  if (!channels) throw new TamperError('Unknown PNG color type.');

  const total = idats.reduce((n, c) => n + c.len, 0);
  const joined = new Uint8Array(total);
  let o = 0;
  for (const c of idats) {
    joined.set(src.subarray(c.dataStart, c.dataStart + c.len), o);
    o += c.len;
  }

  let raw: Uint8Array;
  try {
    raw = await transform(joined, new DecompressionStream('deflate'));
  } catch {
    throw new TamperError("Couldn't decompress this PNG's image data.");
  }
  const stride = 1 + Math.ceil((width * channels * bitDepth) / 8);
  if (raw.length !== stride * height) throw new TamperError('PNG image data has an unexpected size.');

  // A byte in the middle row, never the per-row filter byte (offset 0), so decoders stay happy.
  const pos = Math.floor(height / 2) * stride + 1 + Math.floor((stride - 1) / 2);
  const modified = raw.slice();
  const before = raw[pos];
  const after = before ^ (colorType === 3 || bitDepth < 8 ? 0x01 : 0x10);
  modified[pos] = after;

  const deflated = await transform(modified, new CompressionStream('deflate'));
  const newIdat = pngChunk('IDAT', deflated);

  const parts: Uint8Array[] = [src.subarray(0, 8)];
  let wrote = false;
  for (const c of chunks) {
    if (c.type === 'IDAT') {
      if (!wrote) {
        parts.push(newIdat);
        wrote = true;
      }
      continue;
    }
    parts.push(src.subarray(c.start, c.end));
  }
  const size = parts.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(size);
  let w = 0;
  for (const a of parts) {
    out.set(a, w);
    w += a.length;
  }

  return {
    bytes: out,
    info: {
      format: 'png' as const,
      region:
        'Pixel data inside the PNG image chunk (IDAT). One pixel byte was changed and the chunk re-compressed with a valid checksum. The credentials chunk (caBX) and headers are untouched, so the file size changes slightly.',
      offset: pos,
      offsetKind: 'pixel-data' as const,
      before,
      after,
      originalSize: src.length,
      newSize: out.length,
      ...context(raw, modified, pos),
    },
  };
}

/* ---------------------------------------------------------------- WebP */

function tamperWebp(src: Uint8Array) {
  if (src.length < 20 || tag(src, 0) !== 'RIFF' || tag(src, 8) !== 'WEBP') {
    throw new TamperError("This doesn't look like a valid WebP.");
  }
  let p = 12;
  let target: { type: string; dataStart: number; size: number } | null = null;
  while (p + 8 <= src.length) {
    const type = tag(src, p);
    const size = u32le(src, p + 4);
    const dataStart = p + 8;
    if (dataStart + size > src.length) break;
    if (type === 'VP8 ' || (type === 'VP8L' && (!target || target.type !== 'VP8 '))) target = { type, dataStart, size };
    p = dataStart + size + (size & 1);
  }
  if (!target || target.size < 32) throw new TamperError('Could not find editable image data in this WebP (animated WebP is not supported).');

  const skip = target.type === 'VP8 ' ? 10 : 5; // keep the frame header intact
  const idx = target.dataStart + skip + Math.floor((target.size - skip) / 2);
  const out = src.slice();
  const before = src[idx];
  const after = before ^ 0x04;
  out[idx] = after;
  return {
    bytes: out,
    info: {
      format: 'webp' as const,
      region: `Image bitstream (${target.type.trim()} chunk). The credentials chunk (C2PA) and all headers are untouched.`,
      offset: idx,
      offsetKind: 'file' as const,
      before,
      after,
      originalSize: src.length,
      newSize: out.length,
      ...context(src, out, idx),
    },
  };
}
