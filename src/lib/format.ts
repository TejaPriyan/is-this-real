export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 10 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`;
}

export function formatDateTime(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' }).format(d);
}

export function hex(n: number): string {
  return n.toString(16).padStart(2, '0').toUpperCase();
}

/** "self#jumbf=/c2pa/urn:uuid:x/c2pa.assertions/c2pa.hash.data" → "c2pa.assertions/c2pa.hash.data" */
export function shortUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const afterJumbf = url.includes('jumbf=') ? url.split('jumbf=')[1] : url;
  const parts = afterJumbf.split('/').filter(Boolean);
  if (parts.length <= 2) return parts.join('/') || undefined;
  return parts.slice(-2).join('/');
}
