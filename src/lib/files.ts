import { LARGE_FILE_WARN_BYTES, MAX_FILE_BYTES } from '../config';
import { formatBytes } from './format';

export interface FormatInfo {
  label: string;
  mime: string;
  exts: string[];
}

/**
 * Formats this UI offers. c2pa-rs (which c2pa-web wraps) supports these image types.
 * TODO(verify): confirm the exact list/MIME strings against the current c2pa-web docs.
 */
export const SUPPORTED_FORMATS: FormatInfo[] = [
  { label: 'JPEG', mime: 'image/jpeg', exts: ['.jpg', '.jpeg'] },
  { label: 'PNG', mime: 'image/png', exts: ['.png'] },
  { label: 'WebP', mime: 'image/webp', exts: ['.webp'] },
  { label: 'AVIF', mime: 'image/avif', exts: ['.avif'] },
  { label: 'HEIC', mime: 'image/heic', exts: ['.heic'] },
  { label: 'HEIF', mime: 'image/heif', exts: ['.heif'] },
  { label: 'TIFF', mime: 'image/tiff', exts: ['.tif', '.tiff'] },
  { label: 'DNG', mime: 'image/x-adobe-dng', exts: ['.dng'] },
  { label: 'GIF', mime: 'image/gif', exts: ['.gif'] },
  { label: 'SVG', mime: 'image/svg+xml', exts: ['.svg'] },
];

export const ACCEPT_ATTR = SUPPORTED_FORMATS.flatMap((f) => [f.mime, ...f.exts]).join(',');
const SUPPORTED_MIMES = new Set(SUPPORTED_FORMATS.map((f) => f.mime));

const ascii = (b: Uint8Array, start: number, len: number) =>
  String.fromCharCode(...b.subarray(start, start + len));

/** Detect the real format from magic bytes (never trust the extension). Pure + testable. */
export function sniffMime(head: Uint8Array): string | null {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'image/jpeg';
  if (head.length >= 8 && head[0] === 0x89 && ascii(head, 1, 3) === 'PNG') return 'image/png';
  if (head.length >= 6 && ascii(head, 0, 4) === 'GIF8') return 'image/gif';
  if (head.length >= 12 && ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WEBP') return 'image/webp';
  if (
    head.length >= 4 &&
    ((head[0] === 0x49 && head[1] === 0x49 && head[2] === 0x2a && head[3] === 0x00) ||
      (head[0] === 0x4d && head[1] === 0x4d && head[2] === 0x00 && head[3] === 0x2a))
  ) {
    return 'image/tiff';
  }
  if (head.length >= 16 && ascii(head, 4, 4) === 'ftyp') {
    const size = ((head[0] << 24) | (head[1] << 16) | (head[2] << 8) | head[3]) >>> 0;
    const end = Math.min(size || 32, head.length);
    const brands = [ascii(head, 8, 4)];
    for (let o = 16; o + 4 <= end; o += 4) brands.push(ascii(head, o, 4));
    if (brands.some((b) => b === 'avif' || b === 'avis')) return 'image/avif';
    if (brands.some((b) => ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx'].includes(b))) return 'image/heic';
    if (brands.some((b) => b === 'mif1' || b === 'msf1')) return 'image/heif';
    return null; // some other ISO-BMFF file (mp4, mov, ...)
  }
  // SVG: text; look for <svg near the start
  const text = new TextDecoder('utf-8', { fatal: false }).decode(head.subarray(0, 512)).replace(/^\uFEFF/, '');
  if (/^\s*(<\?xml[\s\S]*?\?>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(text)) {
    return 'image/svg+xml';
  }
  return null;
}

export async function detectMime(file: Blob, name = ''): Promise<string | null> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const mime = sniffMime(head);
  if (mime === 'image/tiff' && /\.dng$/i.test(name)) return 'image/x-adobe-dng';
  return mime;
}

export type FileCheck =
  | { ok: true; mime: string; warning?: string }
  | { ok: false; title: string; message: string };

export async function checkFile(file: File): Promise<FileCheck> {
  if (file.size === 0) {
    return { ok: false, title: 'That file is empty', message: 'The file has no content. Try a different image.' };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      title: 'That file is too large',
      message: `This file is ${formatBytes(file.size)}. To keep your browser responsive, the limit is ${formatBytes(MAX_FILE_BYTES)}. Everything runs locally, so large files use your device's memory.`,
    };
  }

  const mime = await detectMime(file, file.name);
  if (!mime) {
    const declared = file.type || 'unknown type';
    if (file.type.startsWith('video/') || file.type.startsWith('audio/') || file.type === 'application/pdf') {
      return {
        ok: false,
        title: "This app only checks images",
        message: `“${file.name}” looks like ${declared}. Content Credentials exist for other media, but this checker is limited to images for now.`,
      };
    }
    if (SUPPORTED_MIMES.has(file.type)) {
      return {
        ok: false,
        title: "This file looks damaged",
        message: `“${file.name}” says it's ${file.type}, but its contents don't look like one. It may be corrupted or renamed from another format.`,
      };
    }
    return {
      ok: false,
      title: "That file type isn't supported",
      message: `We couldn't recognise “${file.name}” as a supported image. Supported: ${SUPPORTED_FORMATS.map((f) => f.label).join(', ')}.`,
    };
  }
  if (!SUPPORTED_MIMES.has(mime)) {
    return { ok: false, title: "That file type isn't supported", message: `Detected ${mime}, which isn't supported.` };
  }
  return {
    ok: true,
    mime,
    warning:
      file.size > LARGE_FILE_WARN_BYTES
        ? `This is a large file (${formatBytes(file.size)}). Verification may take a few seconds.`
        : undefined,
  };
}
