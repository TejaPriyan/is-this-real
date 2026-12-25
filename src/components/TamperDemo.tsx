import { useState } from 'react';
import { canTamper, tamperBytes, type TamperInfo } from '../lib/tamper';
import { Icon } from './Icons';
import { SectionHeader } from './ui';

export interface TamperDemoProps {
  file: File;
  mime?: string;
  hasManifest: boolean;
  onFileTampered: (tamperedFile: File, info: TamperInfo) => void;
  onRevertOriginal?: () => void;
  isTampered?: boolean;
  tamperInfo?: TamperInfo | null;
}

export function TamperDemo({
  file,
  mime,
  hasManifest,
  onFileTampered,
  onRevertOriginal,
  isTampered = false,
  tamperInfo = null,
}: TamperDemoProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveMime = mime || file.type;
  const supported = canTamper(effectiveMime);

  if (!supported || !hasManifest) {
    return null;
  }

  const handleTamper = async () => {
    setLoading(true);
    setError(null);
    try {
      const buffer = await file.arrayBuffer();
      const { bytes, info } = await tamperBytes(new Uint8Array(buffer), effectiveMime);
      const tamperedFile = new File([bytes], `tampered-${file.name}`, { type: effectiveMime });
      onFileTampered(tamperedFile, info);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tamper simulation failed');
    } finally {
      setLoading(false);
    }
  };

  const toHex = (n: number) => `0x${n.toString(16).padStart(2, '0').toUpperCase()}`;

  return (
    <div className="card overflow-hidden border-2 border-warn/30 p-6 bg-gradient-to-br from-surface to-warn-soft/10">
      <SectionHeader
        icon="bolt"
        title="Tamper Detection Simulator"
        description="Safely test how C2PA detects modified pixels without breaking image display"
      />

      <div className="mt-5 space-y-4">
        <p className="text-xs sm:text-sm text-ink/90 leading-relaxed">
          How do Content Credentials prove an image hasn't been altered? This demo flips{' '}
          <strong className="text-ink font-semibold">exactly one byte</strong> deep inside the image bitstream
          (scan data or pixel payload) while leaving the C2PA manifest container completely untouched.
        </p>

        {error && (
          <div className="rounded-xl border border-warn/50 bg-warn-soft/40 p-3 text-xs text-warn">
            {error}
          </div>
        )}

        {isTampered && tamperInfo && (
          <div className="rounded-xl border border-warn/40 bg-surface p-4 text-xs space-y-3">
            <div className="flex items-center gap-2 font-semibold text-warn">
              <Icon name="alert" size={16} />
              <span>Byte Modified Successfully</span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono text-[11px]">
              <div>
                <span className="text-muted block text-[10px]">FORMAT</span>
                <span className="font-semibold text-ink uppercase">{tamperInfo.format}</span>
              </div>
              <div>
                <span className="text-muted block text-[10px]">OFFSET</span>
                <span className="text-ink">#{tamperInfo.offset}</span>
              </div>
              <div>
                <span className="text-muted block text-[10px]">ORIGINAL BYTE</span>
                <span className="text-ink">{toHex(tamperInfo.before)}</span>
              </div>
              <div>
                <span className="text-muted block text-[10px]">FLIPPED BYTE</span>
                <span className="text-warn font-bold">{toHex(tamperInfo.after)}</span>
              </div>
            </div>

            <p className="text-[11px] text-muted italic">
              Region: {tamperInfo.region}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {!isTampered ? (
            <button
              type="button"
              disabled={loading}
              onClick={handleTamper}
              className="btn bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300 active:scale-95 text-xs font-semibold"
            >
              {loading ? (
                <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
              ) : (
                <Icon name="bolt" size={14} />
              )}
              <span>Flip 1 Byte &amp; Re-verify Image</span>
            </button>
          ) : (
            onRevertOriginal && (
              <button
                type="button"
                onClick={onRevertOriginal}
                className="btn btn-ghost text-xs font-semibold"
              >
                <Icon name="undo" size={14} />
                <span>Revert to Original File</span>
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
