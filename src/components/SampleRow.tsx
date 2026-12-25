import { useEffect, useState } from 'react';
import { fetchSampleFile, loadSampleList, makeCanvasSample, type SampleEntry } from '../lib/samples';
import { Icon } from './Icons';

export interface SampleRowProps {
  onSelectSample: (file: File, detectedMime?: string) => void;
  onError?: (title: string, message: string) => void;
  disabled?: boolean;
}

export function SampleRow({ onSelectSample, onError, disabled = false }: SampleRowProps) {
  const [samples, setSamples] = useState<SampleEntry[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadSampleList().then((list) => {
      if (!cancelled) setSamples(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleClick = async (sample: SampleEntry) => {
    if (disabled || loadingId) return;
    setLoadingId(sample.id);
    try {
      let file: File;
      try {
        file = await fetchSampleFile(sample);
      } catch (err) {
        // If the sample file is missing, fallback to procedural canvas generation
        if (sample.id === 'unsigned-gradient') {
          file = await makeCanvasSample();
        } else {
          throw err;
        }
      }
      onSelectSample(file, file.type || undefined);
    } catch (e) {
      console.error('Failed to load sample:', e);
      onError?.(
        'Could not load sample image',
        e instanceof Error ? e.message : 'The sample image could not be fetched.',
      );
    } finally {
      setLoadingId(null);
    }
  };

  if (samples.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="font-medium text-muted">Try a sample:</span>
      <div className="flex flex-wrap gap-2">
        {samples.map((s) => (
          <button
            key={s.id}
            type="button"
            disabled={disabled || loadingId !== null}
            onClick={() => handleClick(s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink transition hover:border-accent hover:text-accent disabled:opacity-50 active:scale-95"
            title={s.description ?? s.label}
          >
            {loadingId === s.id ? (
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-accent border-r-transparent" />
            ) : (
              <Icon name="image" size={13} className="text-muted" />
            )}
            <span>{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
