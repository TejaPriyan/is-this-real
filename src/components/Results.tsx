import { useState } from 'react';
import { buildReport, downloadJson } from '../lib/report';
import type { TamperInfo } from '../lib/tamper';
import type { ViewModel } from '../lib/types';
import { AiBadge } from './AiBadge';
import { Icon } from './Icons';
import { IngredientList } from './IngredientList';
import { RawJson } from './RawJson';
import { SignerCard } from './SignerCard';
import { TamperDemo } from './TamperDemo';
import { Timeline } from './Timeline';
import { ValidationList } from './ValidationList';
import { VerdictBanner } from './VerdictBanner';

export interface ResultsProps {
  vm: ViewModel;
  file: File;
  mime?: string;
  onFileTampered: (tamperedFile: File, info: TamperInfo) => void;
  onRevertOriginal?: () => void;
  isTampered?: boolean;
  tamperInfo?: TamperInfo | null;
}

export function Results({
  vm,
  file,
  mime,
  onFileTampered,
  onRevertOriginal,
  isTampered = false,
  tamperInfo = null,
}: ResultsProps) {
  const [exporting, setExporting] = useState(false);

  const handleExportReport = async () => {
    setExporting(true);
    try {
      const report = await buildReport(
        vm,
        {
          name: file.name,
          size: file.size,
          mime: mime || file.type || 'image/jpeg',
        },
        file,
      );
      downloadJson(`${file.name.replace(/\.[^/.]+$/, '')}-provenance-report.json`, report);
    } catch (e) {
      console.error('Failed to export report:', e);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar with Export Report */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span>Manifest store:</span>
          <span className="font-semibold text-ink">
            {vm.hasManifest ? `${vm.meta.manifestCount} manifest(s)` : 'None'}
          </span>
          {vm.meta.trustListLoaded && (
            <span className="rounded bg-ok-soft/50 px-2 py-0.5 text-ok text-[11px] font-medium">
              Trust list active
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportReport}
          disabled={exporting}
          className="btn btn-ghost text-xs font-semibold py-1.5 px-3"
          title="Download full provenance report JSON"
        >
          <Icon name="download" size={14} />
          <span>{exporting ? 'Generating...' : 'Export Provenance Report'}</span>
        </button>
      </div>

      {/* Main Verdict */}
      <VerdictBanner verdict={vm.verdict} />

      {/* Tamper Simulator (shown if format supported and has manifest) */}
      <TamperDemo
        file={file}
        mime={mime}
        hasManifest={vm.hasManifest}
        onFileTampered={onFileTampered}
        onRevertOriginal={onRevertOriginal}
        isTampered={isTampered}
        tamperInfo={tamperInfo}
      />

      {/* AI Involvement */}
      <AiBadge ai={vm.ai} />

      {/* Signer & Tool attribution */}
      <SignerCard signer={vm.signer} tool={vm.tool} />

      {/* Timeline of edits */}
      <Timeline timeline={vm.timeline} />

      {/* Parent Ingredients */}
      <IngredientList ingredients={vm.ingredients} />

      {/* Validation Checks */}
      <ValidationList validation={vm.validation} />

      {/* Raw JSON viewer */}
      <RawJson raw={vm.raw} />
    </div>
  );
}
