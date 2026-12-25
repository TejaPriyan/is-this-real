import { useEffect, useState } from 'react';
import { formatBytes } from '../lib/format';
import { Icon } from './Icons';

export interface FilePreviewProps {
  file: File;
  mime?: string;
  onReset: () => void;
}

export function FilePreview({ file, mime, onReset }: FilePreviewProps) {
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [previewUnavailable, setPreviewUnavailable] = useState(false);

  const displayMime = mime || file.type || 'image/*';

  useEffect(() => {
    setDimensions(null);
    setPreviewUnavailable(false);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    let active = true;
    const img = new Image();
    img.onload = () => {
      if (active) setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      if (active) setPreviewUnavailable(true);
    };
    img.src = url;

    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  return (
    <div className="card overflow-hidden">
      <div className="relative flex aspect-video max-h-80 w-full items-center justify-center bg-sunken/60 p-4">
        {previewUnavailable ? (
          <div className="flex flex-col items-center gap-2 text-center text-xs text-muted px-4">
            <Icon name="image" size={32} className="text-muted/70" />
            <p className="font-medium text-ink">Browser preview unavailable for {displayMime}</p>
            <p>Content Credentials verification still runs normally on the raw file.</p>
          </div>
        ) : previewUrl ? (
          <img
            src={previewUrl}
            alt={file.name}
            onError={() => setPreviewUnavailable(true)}
            className="max-h-full max-w-full rounded-lg object-contain shadow-sm"
          />
        ) : (
          <div className="skeleton h-full w-full rounded-lg" />
        )}

        <button
          type="button"
          onClick={onReset}
          className="btn-ghost absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg bg-surface/90 px-3 py-1.5 text-xs font-semibold backdrop-blur-md shadow-sm"
          title="Inspect another image"
        >
          <Icon name="undo" size={14} />
          <span>New file</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0 max-w-md">
          <h3 className="truncate font-semibold text-ink text-sm" title={file.name}>
            {file.name}
          </h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>{formatBytes(file.size)}</span>
            <span>•</span>
            <span className="font-mono">{displayMime}</span>
            {dimensions && (
              <>
                <span>•</span>
                <span>
                  {dimensions.width} × {dimensions.height} px
                </span>
              </>
            )}
          </div>
        </div>

        {previewUrl && (
          <a
            href={previewUrl}
            download={file.name}
            className="btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
          >
            <Icon name="download" size={14} />
            <span>Save file</span>
          </a>
        )}
      </div>
    </div>
  );
}
