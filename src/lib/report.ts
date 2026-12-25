import { describeVerdict, VERDICT_NOTE } from './explain';
import type { ViewModel } from './types';

export interface ReportFileMeta {
  name: string;
  size: number;
  mime: string;
}

async function sha256Hex(blob: Blob): Promise<string | undefined> {
  try {
    if (!globalThis.crypto?.subtle) return undefined;
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return undefined;
  }
}

export async function buildReport(vm: ViewModel, meta: ReportFileMeta, blob: Blob) {
  const copy = describeVerdict(vm.verdict.state, vm.verdict.reasons);
  return {
    generatedBy: 'Is This Real? (client-side Content Credentials checker)',
    generatedAt: new Date().toISOString(),
    file: { ...meta, sha256: await sha256Hex(blob) },
    verdict: {
      state: vm.verdict.state,
      reasons: vm.verdict.reasons,
      headline: copy.title,
      summary: copy.body,
      details: copy.points.map((p) => p.text),
      note: VERDICT_NOTE,
    },
    signer: vm.signer,
    tool: vm.tool,
    aiInvolvement: vm.ai,
    editHistory: vm.timeline,
    ingredients: vm.ingredients.map(({ thumbnailUrl: _t, ...rest }) => rest),
    validation: vm.validation,
    meta: vm.meta,
    rawManifestStore: vm.raw,
  };
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
