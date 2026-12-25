/**
 * ─────────────────────────────────────────────────────────────────────────────
 * THE ONLY FILE THAT TALKS TO THE C2PA LIBRARY.
 *
 * Library: @contentauth/c2pa-web (contentauth/c2pa-js monorepo). NOT the deprecated
 * "c2pa" / "@contentauth/c2pa" packages.
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { createC2pa } from '@contentauth/c2pa-web';
import wasmSrc from '@contentauth/c2pa-web/resources/c2pa.wasm?url';
import { TRUST } from '../config';
import { emptyViewModel, normalizeManifestStore } from './normalize';
import type { ViewModel } from './types';

export class InspectError extends Error {
  readonly kind: 'unsupported' | 'unreadable' | 'engine';
  readonly detail?: string;
  constructor(kind: 'unsupported' | 'unreadable' | 'engine', message: string, detail?: string) {
    super(message);
    this.name = 'InspectError';
    this.kind = kind;
    this.detail = detail;
  }
}

/* Loose structural types for the bits of the library we use. */
interface LooseReader {
  manifestStore(): Promise<unknown>;
  free?: () => Promise<void> | void;
  resourceToBytes?: (uri: string) => Promise<Uint8Array | ArrayBuffer>;
  resourceToBuffer?: (uri: string) => Promise<ArrayBuffer | Uint8Array>;
}
interface LooseC2pa {
  reader: { fromBlob(format: string, blob: Blob): Promise<LooseReader | null | undefined> };
}

interface Engine {
  c2pa: LooseC2pa;
  trustListLoaded: boolean;
}

/* ---------------------------------------------------------------- engine setup */

async function fetchText(url: string, ms = 8000): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    // Only a public trust list is fetched; no file data is ever sent.
    const res = await fetch(url, { signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function loadTrustMaterial() {
  const out: { trustAnchors?: string; allowedList?: string; trustConfig?: string } = {};
  if (!TRUST.anchorsUrl) return out;
  try {
    const pem = await fetchText(TRUST.anchorsUrl);
    if (pem.includes('BEGIN CERTIFICATE')) out.trustAnchors = pem;
    else console.warn('[c2pa] trust list did not look like a PEM bundle; ignoring');
  } catch (e) {
    console.warn('[c2pa] could not load trust list; signers will be reported as unchecked', e);
    return out;
  }
  if (TRUST.allowedListUrl) out.allowedList = await fetchText(TRUST.allowedListUrl).catch(() => undefined);
  if (TRUST.configUrl) out.trustConfig = await fetchText(TRUST.configUrl).catch(() => undefined);
  return out;
}

let enginePromise: Promise<Engine> | null = null;

export function getEngine(): Promise<Engine> {
  if (!enginePromise) {
    enginePromise = initEngine().catch((e) => {
      enginePromise = null; // allow retry
      throw e;
    });
  }
  return enginePromise;
}

async function initEngine(): Promise<Engine> {
  const trust = await loadTrustMaterial();
  // Absolute URL: the WASM is fetched from inside a worker, where relative URLs resolve differently.
  const wasmUrl = new URL(wasmSrc, window.location.href).href;

  const trustSettings: Record<string, string> = {};
  if (trust.trustAnchors) trustSettings.trustAnchors = trust.trustAnchors;
  if (trust.allowedList) trustSettings.allowedList = trust.allowedList;
  if (trust.trustConfig) trustSettings.trustConfig = trust.trustConfig;

  // Privacy hardening: NEVER omit `remoteManifestFetch: false` or `ocspFetch: false`
  // on any attempt or fallback, so the SDK never phones home with file hashes or URLs.
  const privateVerifyBase = { remoteManifestFetch: false, ocspFetch: false };
  const attempts: { settings: unknown; trustListLoaded: boolean }[] = [];
  if (trust.trustAnchors) {
    attempts.push({
      trustListLoaded: true,
      settings: {
        trust: trustSettings,
        verify: { ...privateVerifyBase, verifyTrust: true },
      },
    });
  }
  attempts.push({
    trustListLoaded: false,
    settings: {
      verify: { ...privateVerifyBase, verifyTrust: false },
    },
  });

  let lastError: unknown;
  for (const a of attempts) {
    try {
      const config = { wasmSrc: wasmUrl, settings: a.settings } as unknown as Parameters<typeof createC2pa>[0];
      const c2pa = (await createC2pa(config)) as unknown as LooseC2pa;
      return { c2pa, trustListLoaded: a.trustListLoaded };
    } catch (e) {
      lastError = e;
      console.warn('[c2pa] createC2pa attempt failed, trying simpler settings', e);
    }
  }
  throw new InspectError(
    'engine',
    "The verification engine couldn't start in this browser.",
    lastError instanceof Error ? lastError.message : String(lastError),
  );
}

/* ---------------------------------------------------------------- public API */

function classifyReadError(e: unknown): 'none' | 'unsupported' | 'unreadable' {
  const msg = e instanceof Error ? e.message : String(e);
  if (/jumbf.*not.*found|no.*jumbf|no manifest|manifest.*not.*found|provenance.*not.*found|no claim/i.test(msg)) return 'none';
  if (/unsupported|not supported|unknown (format|type)/i.test(msg)) return 'unsupported';
  return 'unreadable';
}

/** Read and verify a file's Content Credentials. Resolves with a normalized ViewModel. */
export async function inspectBlob(blob: Blob, mime: string): Promise<ViewModel> {
  const engine = await getEngine();
  const opts = { trustListLoaded: engine.trustListLoaded };

  let reader: LooseReader | null | undefined;
  try {
    reader = await engine.c2pa.reader.fromBlob(mime, blob);
  } catch (e) {
    const kind = classifyReadError(e);
    if (kind === 'none') return emptyViewModel(opts);
    const detail = e instanceof Error ? e.message : String(e);
    if (kind === 'unsupported') {
      throw new InspectError('unsupported', "The verifier doesn't support this kind of file.", detail);
    }
    throw new InspectError(
      'unreadable',
      "We couldn't read this file's credentials. The file or its embedded data may be corrupted.",
      detail,
    );
  }
  if (!reader) return emptyViewModel(opts); // no manifest present

  try {
    const store = await reader.manifestStore();
    const vm = normalizeManifestStore(store, opts);
    return await attachThumbnails(vm, reader);
  } catch (e) {
    if (e instanceof InspectError) throw e;
    throw new InspectError(
      'unreadable',
      "We found embedded credentials but couldn't interpret them. They may be corrupted.",
      e instanceof Error ? e.message : String(e),
    );
  } finally {
    try {
      await reader.free?.();
    } catch {
      /* ignore */
    }
  }
}

async function attachThumbnails(vm: ViewModel, reader: LooseReader): Promise<ViewModel> {
  const getResource = reader.resourceToBytes ?? reader.resourceToBuffer;
  if (!getResource || vm.ingredients.every((i) => !i.thumbnailUri)) return vm;
  const urls: string[] = [];
  const ingredients = await Promise.all(
    vm.ingredients.map(async (ing) => {
      if (!ing.thumbnailUri) return ing;
      try {
        const buf = await getResource.call(reader, ing.thumbnailUri);
        const blob = new Blob([buf as unknown as BlobPart], { type: ing.thumbnailFormat ?? 'image/jpeg' });
        const url = URL.createObjectURL(blob);
        urls.push(url);
        return { ...ing, thumbnailUrl: url };
      } catch {
        return ing; // thumbnails are optional
      }
    }),
  );
  return { ...vm, ingredients, objectUrls: [...vm.objectUrls, ...urls] };
}

export function releaseViewModel(vm: ViewModel | null | undefined): void {
  vm?.objectUrls.forEach((u) => URL.revokeObjectURL(u));
}
