import { useMemo, useState } from 'react';
import { downloadJson } from '../lib/report';
import { Icon } from './Icons';
import { CopyButton, SectionHeader } from './ui';

export interface RawJsonProps {
  raw: unknown;
}

export function RawJson({ raw }: RawJsonProps) {
  const [isOpen, setIsOpen] = useState(false);

  const jsonString = useMemo(() => (raw ? JSON.stringify(raw, null, 2) : ''), [raw]);

  if (!raw) return null;

  const handleDownload = () => {
    downloadJson('c2pa-manifest-store.json', raw);
  };

  return (
    <div className="card p-6">
      <SectionHeader
        icon="code"
        title="Raw Manifest Store"
        description="Underlying C2PA JUMBF JSON data exactly as extracted by the verifier"
        action={
          <div className="flex items-center gap-2">
            <CopyButton text={jsonString} label="Copy JSON" />
            <button
              type="button"
              onClick={handleDownload}
              className="btn-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium"
            >
              <Icon name="download" size={13} />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={() => setIsOpen((o) => !o)}
              className="btn-ghost inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium"
            >
              <span>{isOpen ? 'Collapse' : 'Expand'}</span>
              <Icon
                name="chevron"
                size={14}
                className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        }
      />

      {isOpen && (
        <div className="mt-5">
          <pre className="max-h-[500px] overflow-auto rounded-xl border border-line bg-sunken p-4 font-mono text-xs leading-relaxed text-ink selection:bg-accent/30">
            <code>{jsonString}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
