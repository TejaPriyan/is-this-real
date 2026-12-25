import { aiBadgeCopy } from '../lib/explain';
import type { AiInvolvement } from '../lib/types';
import { Icon } from './Icons';
import { SectionHeader } from './ui';

export interface AiBadgeProps {
  ai: AiInvolvement;
}

export function AiBadge({ ai }: AiBadgeProps) {
  const info = aiBadgeCopy(ai.level);

  const levelStyles: Record<string, { badge: string; icon: string }> = {
    generated: {
      badge: 'border-accent/40 bg-accent/15 text-accent',
      icon: 'text-accent',
    },
    composite: {
      badge: 'border-accent/30 bg-accent/10 text-accent',
      icon: 'text-accent',
    },
    algorithmic: {
      badge: 'border-warn/30 bg-warn-soft/50 text-warn',
      icon: 'text-warn',
    },
    'not-ai': {
      badge: 'border-ok/30 bg-ok-soft/50 text-ok',
      icon: 'text-ok',
    },
    unspecified: {
      badge: 'border-line bg-sunken text-muted',
      icon: 'text-muted',
    },
  };

  const style = levelStyles[ai.level] ?? levelStyles.unspecified;

  return (
    <div className="card p-6">
      <SectionHeader
        icon="sparkle"
        title="Generative AI Involvement"
        description="Declared use of AI or synthetic generation in creation or editing"
      />

      <div className="mt-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`chip text-sm px-3.5 py-1.5 font-bold ${style.badge}`}>
            <Icon name="sparkle" size={16} />
            <span>{info.label}</span>
          </span>
        </div>

        <p className="text-sm leading-relaxed text-ink/90">{info.detail}</p>

        {ai.evidence.length > 0 && (
          <div className="mt-4 rounded-xl border border-line bg-sunken/40 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Metadata Evidence ({ai.evidence.length})
            </h4>
            <div className="mt-3 space-y-2">
              {ai.evidence.map((ev, i) => (
                <div
                  key={i}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/60 bg-surface px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">{ev.label}</span>
                    <span className="rounded bg-sunken px-1.5 py-0.5 text-[10px] text-muted">
                      {ev.origin === 'this-file' ? 'Current file' : 'Source ingredient'}
                    </span>
                  </div>
                  {ev.where && (
                    <span className="font-mono text-[11px] text-muted truncate max-w-xs" title={ev.where}>
                      {ev.where}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
