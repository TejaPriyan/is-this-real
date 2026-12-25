import { detectMime } from './files';

export interface SampleEntry {
  id: string;
  label: string;
  file: string;
  description?: string;
}

const base = () => import.meta.env.BASE_URL;

const BUILT_IN: SampleEntry = {
  id: 'unsigned-gradient',
  label: 'Unsigned image',
  file: 'unsigned-gradient.png',
  description: 'No Content Credentials, so you get the “not found” result.',
};

export async function loadSampleList(): Promise<SampleEntry[]> {
  const list: SampleEntry[] = [BUILT_IN];
  try {
    const res = await fetch(`${base()}samples/manifest.json`, { cache: 'no-cache' });
    if (res.ok) {
      const json = (await res.json()) as { samples?: SampleEntry[] };
      for (const s of json.samples ?? []) {
        if (s && typeof s.id === 'string' && typeof s.file === 'string' && !list.some((x) => x.id === s.id)) {
          list.push({ id: s.id, label: s.label ?? s.id, file: s.file, description: s.description });
        }
      }
    }
  } catch {
    /* built-in sample is still available */
  }
  return list;
}

export async function fetchSampleFile(s: SampleEntry): Promise<File> {
  const res = await fetch(`${base()}samples/${encodeURIComponent(s.file)}`);
  if (!res.ok) throw new Error(`Sample not found (${res.status})`);
  const blob = await res.blob();
  // Dev servers return index.html for missing files, so make sure it's really an image.
  const mime = await detectMime(blob, s.file);
  if (!mime) throw new Error('Sample file is missing or not an image');
  return new File([blob], s.file, { type: mime });
}

/** Programmatic fallback if public/samples/unsigned-gradient.png wasn't generated. */
export async function makeCanvasSample(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser');
  const g = ctx.createLinearGradient(0, 0, 640, 420);
  g.addColorStop(0, '#1c2350');
  g.addColorStop(1, '#6a7bff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 640, 420);
  const dots: [number, number, number, string][] = [
    [210, 190, 120, 'rgba(255,214,120,.6)'],
    [400, 230, 150, 'rgba(96,120,255,.5)'],
    [500, 120, 70, 'rgba(255,120,150,.6)'],
  ];
  for (const [x, y, r, c] of dots) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  }
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Could not create the sample image');
  return new File([blob], 'unsigned-gradient.png', { type: 'image/png' });
}
