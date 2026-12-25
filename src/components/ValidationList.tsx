import { useState } from 'react';
import type { ValidationItem } from '../lib/types';
import { Icon } from './Icons';
import { SectionHeader } from './ui';

export interface ValidationListProps {
  validation: ValidationItem[];
}

export function ValidationList({ validation }: ValidationListProps) {
  const [filter, setFilter] = useState<'all' | 'failure' | 'success'>('all');

  if (validation.length === 0) return null;

  const failures = validation.filter((v) => v.level === 'failure');
  const successes = validation.filter((v) => v.level === 'success');

  const displayed =
    filter === 'failure' ? failures : filter === 'success' ? successes : validation;

  return (
    <div className="card p-6">
      <SectionHeader
        icon="shieldCheck"
        title="Technical Validation Checks"
        count={validation.length}
        description="Low-level cryptographic, signature, and manifest hash validations"
        action={
          <div className="flex rounded-lg border border-line bg-sunken p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                filter === 'all' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              All ({validation.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('failure')}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                filter === 'failure'
                  ? 'bg-warn-soft text-warn shadow-sm'
                  : 'text-muted hover:text-warn'
              }`}
            >
              Issues ({failures.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('success')}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                filter === 'success'
                  ? 'bg-ok-soft text-ok shadow-sm'
                  : 'text-muted hover:text-ok'
              }`}
            >
              Passed ({successes.length})
            </button>
          </div>
        }
      />

      <div className="mt-5 space-y-2.5">
        {displayed.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">No validation items match the current filter.</p>
        ) : (
          displayed.map((item, index) => {
            const isSuccess = item.level === 'success';
            const isFailure = item.level === 'failure';

            return (
              <div
                key={index}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs transition ${
                  isFailure
                    ? 'border-warn/40 bg-warn-soft/20 text-ink'
                    : isSuccess
                    ? 'border-line/70 bg-surface text-ink'
                    : 'border-line/50 bg-sunken/40 text-muted'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    isFailure
                      ? 'bg-warn text-white'
                      : isSuccess
                      ? 'bg-ok/20 text-ok'
                      : 'bg-muted/20 text-muted'
                  }`}
                >
                  <Icon
                    name={isFailure ? 'alert' : isSuccess ? 'check' : 'info'}
                    size={12}
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-ink text-sm">{item.title}</span>
                    <span className="font-mono text-[11px] text-muted">{item.code}</span>
                  </div>

                  <p className="text-muted leading-relaxed">{item.explanation}</p>

                  {item.where && (
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted/80">
                      <span className="font-semibold uppercase tracking-wider text-[10px]">Location:</span>
                      <span className="font-mono truncate">{item.where}</span>
                    </div>
                  )}

                  {item.rawExplanation && item.rawExplanation !== item.explanation && (
                    <p className="mt-1 font-mono text-[11px] text-muted italic">
                      "{item.rawExplanation}"
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
