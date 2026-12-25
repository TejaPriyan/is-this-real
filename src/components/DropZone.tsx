import { useCallback, useEffect, useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import { ACCEPT_ATTR, checkFile } from '../lib/files';
import { Icon } from './Icons';

export interface DropZoneProps {
  onFileSelected: (file: File, detectedMime: string, warning?: string) => void;
  disabled?: boolean;
  onError?: (title: string, message: string) => void;
}

export function DropZone({ onFileSelected, disabled = false, onError }: DropZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    async (file: File) => {
      if (disabled) return;
      const res = await checkFile(file);
      if (!res.ok) {
        if (onError) onError(res.title, res.message);
        else alert(`${res.title}\n\n${res.message}`);
        return;
      }
      onFileSelected(file, res.mime, res.warning);
    },
    [disabled, onFileSelected, onError],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
      if (disabled) return;

      const file = e.dataTransfer.files?.[0];
      if (file) {
        processFile(file);
      }
    },
    [disabled, processFile],
  );

  const handleDragOver = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!disabled) setIsDragOver(true);
    },
    [disabled],
  );

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        processFile(file);
      }
      // Reset input value so re-selecting same file triggers change
      e.target.value = '';
    },
    [processFile],
  );

  // Global paste handler (Ctrl+V / Cmd+V)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (disabled) return;
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            processFile(file);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [disabled, processFile]);

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onClick={() => !disabled && inputRef.current?.click()}
      className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-10 text-center transition-all duration-200 ${
        isDragOver
          ? 'border-accent bg-accent/5 ring-4 ring-accent/20 scale-[1.01]'
          : 'border-line/80 bg-surface/40 hover:border-accent/60 hover:bg-surface'
      } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
      role="button"
      tabIndex={0}
      aria-label="Upload image to check Content Credentials"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        onChange={handleInputChange}
        className="hidden"
        disabled={disabled}
      />

      <div
        className={`mb-4 flex h-16 w-16 items-center justify-center rounded-2xl transition-all duration-300 ${
          isDragOver
            ? 'bg-accent text-accent-fg scale-110'
            : 'bg-sunken text-accent group-hover:scale-105 group-hover:bg-accent/10'
        }`}
      >
        <Icon name="upload" size={28} />
      </div>

      <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
        Drag an image here, or <span className="text-accent underline decoration-accent/40 underline-offset-4">browse</span>
      </h2>

      <p className="mt-2 text-sm text-muted">
        or paste from your clipboard with <kbd className="rounded border border-line bg-sunken px-1.5 py-0.5 font-mono text-xs font-semibold">Ctrl+V</kbd>
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5 text-xs text-muted/80">
        <span className="font-medium text-muted">Supports:</span>
        <span className="rounded bg-sunken/80 px-2 py-0.5 font-mono">JPEG</span>
        <span className="rounded bg-sunken/80 px-2 py-0.5 font-mono">PNG</span>
        <span className="rounded bg-sunken/80 px-2 py-0.5 font-mono">WebP</span>
        <span className="rounded bg-sunken/80 px-2 py-0.5 font-mono">AVIF</span>
        <span className="rounded bg-sunken/80 px-2 py-0.5 font-mono">HEIC</span>
        <span className="rounded bg-sunken/80 px-2 py-0.5 font-mono">TIFF</span>
        <span className="rounded bg-sunken/80 px-2 py-0.5 font-mono">DNG</span>
      </div>
    </div>
  );
}
