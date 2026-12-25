import { describe, expect, it } from 'vitest';
import { sniffMime } from './files';
import { formatBytes, shortUrl } from './format';

const bytes = (...n: number[]) => new Uint8Array(n);
const text = (s: string) => new TextEncoder().encode(s);

describe('sniffMime', () => {
  it('detects common formats', () => {
    expect(sniffMime(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0))).toBe('image/jpeg');
    expect(sniffMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('image/png');
    expect(sniffMime(text('GIF89a....'))).toBe('image/gif');
    expect(sniffMime(text('RIFF\0\0\0\0WEBPVP8 '))).toBe('image/webp');
    expect(sniffMime(bytes(0x49, 0x49, 0x2a, 0x00))).toBe('image/tiff');
    expect(sniffMime(bytes(0x4d, 0x4d, 0x00, 0x2a))).toBe('image/tiff');
  });
  it('detects AVIF / HEIC by ftyp brand and rejects video', () => {
    const ftyp = (brand: string, compat: string[]) => {
      const body = text(brand + '\0\0\0\0' + compat.join(''));
      const out = new Uint8Array(8 + body.length);
      out[3] = out.length;
      out.set(text('ftyp'), 4);
      out.set(body, 8);
      return out;
    };
    expect(sniffMime(ftyp('avif', ['mif1']))).toBe('image/avif');
    expect(sniffMime(ftyp('heic', ['mif1']))).toBe('image/heic');
    expect(sniffMime(ftyp('mif1', ['heic']))).toBe('image/heic');
    expect(sniffMime(ftyp('mif1', ['miaf']))).toBe('image/heif');
    expect(sniffMime(ftyp('isom', ['mp41']))).toBeNull();
  });
  it('detects SVG text and rejects junk', () => {
    expect(sniffMime(text('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe('image/svg+xml');
    expect(sniffMime(text('<?xml version="1.0"?>\n<svg width="1"></svg>'))).toBe('image/svg+xml');
    expect(sniffMime(text('hello world, not an image'))).toBeNull();
    expect(sniffMime(new Uint8Array(0))).toBeNull();
  });
});

describe('format helpers', () => {
  it('formats bytes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
  it('shortens JUMBF urls', () => {
    expect(shortUrl('self#jumbf=/c2pa/urn:x/c2pa.assertions/c2pa.hash.data')).toBe('c2pa.assertions/c2pa.hash.data');
    expect(shortUrl(undefined)).toBeUndefined();
  });
});
