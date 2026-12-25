import { formatDateTime } from '../lib/format';
import type { TimelineEntry } from '../lib/types';
import { Icon } from './Icons';
import { Badge, SectionHeader } from './ui';

export interface TimelineProps {
  timeline: TimelineEntry[];
}

export function Timeline({ timeline }: TimelineProps) {
  if (timeline.length === 0) return null;

  return (
    <div className="card p-6">
      <SectionHeader
        icon="list"
        title="Edit & Activity History"
        count={timeline.length}
        description="Recorded provenance actions and edits since creation"
      />

      <div className="relative mt-6 pl-6 before:absolute before:bottom-3 before:left-2.5 before:top-3 before:w-0.5 before:bg-line">
        <div className="space-y-6">
          {timeline.map((item, index) => (
            <div key={item.id || index} className="relative group">
              {/* Timeline marker */}
              <div className="absolute -left-6 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface bg-accent text-accent-fg shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-surface" />
              </div>

              <div className="rounded-xl border border-line bg-sunken/40 p-4 transition hover:border-line/80 hover:bg-sunken/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-semibold text-ink text-sm sm:text-base">
                      {item.label}
                    </span>
                    {item.aiLevel && item.aiLevel !== 'not-ai' && item.aiLevel !== 'unspecified' && (
                      <Badge variant="accent" icon="sparkle">
                        AI
                      </Badge>
                    )}
                  </div>
                  {item.when && (
                    <span className="text-xs text-muted">
                      {formatDateTime(item.when)}
                    </span>
                  )}
                </div>

                {item.description && (
                  <p className="mt-1.5 text-xs text-ink/80 leading-relaxed">{item.description}</p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
                  {item.software && (
                    <div className="flex items-center gap-1">
                      <Icon name="bolt" size={13} className="text-muted" />
                      <span>{item.software}</span>
                    </div>
                  )}
                  {item.sourceTypeLabel && (
                    <span className="rounded bg-surface px-2 py-0.5 border border-line/60">
                      {item.sourceTypeLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
