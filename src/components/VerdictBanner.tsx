import { describeVerdict, VERDICT_NOTE } from '../lib/explain';
import type { CautionReason, VerdictState } from '../lib/types';
import { Icon, type IconName } from './Icons';

export interface VerdictBannerProps {
  verdict: {
    state: VerdictState;
    reasons: CautionReason[];
  };
}

export function VerdictBanner({ verdict }: VerdictBannerProps) {
  const copy = describeVerdict(verdict.state, verdict.reasons);

  const configs: Record<
    VerdictState,
    {
      containerStyle: string;
      iconBg: string;
      iconColor: string;
      iconName: IconName;
      badgeText: string;
      badgeStyle: string;
    }
  > = {
    verified: {
      containerStyle: 'border-ok/40 bg-ok-soft/30 dark:bg-ok-soft/10 text-ink',
      iconBg: 'bg-ok text-white',
      iconColor: 'text-ok',
      iconName: 'shieldCheck',
      badgeText: 'Verified Signatures',
      badgeStyle: 'border-ok/30 bg-ok-soft/80 text-ok',
    },
    caution: {
      containerStyle: 'border-warn/40 bg-warn-soft/30 dark:bg-warn-soft/10 text-ink',
      iconBg: 'bg-warn text-white',
      iconColor: 'text-warn',
      iconName: 'alert',
      badgeText: 'Needs Attention',
      badgeStyle: 'border-warn/30 bg-warn-soft/80 text-warn',
    },
    none: {
      containerStyle: 'border-line bg-surface/70 text-ink',
      iconBg: 'bg-muted text-white',
      iconColor: 'text-muted',
      iconName: 'help',
      badgeText: 'No Credentials',
      badgeStyle: 'border-line bg-sunken text-muted',
    },
  };

  const cfg = configs[verdict.state];

  return (
    <div className={`card overflow-hidden border-2 p-6 sm:p-8 ${cfg.containerStyle}`}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-sm ${cfg.iconBg}`}
        >
          <Icon name={cfg.iconName} size={28} />
        </div>

        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={`chip text-xs uppercase tracking-wider ${cfg.badgeStyle}`}>
              {cfg.badgeText}
            </span>
          </div>

          <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {copy.title}
          </h2>

          <p className="text-sm leading-relaxed text-muted sm:text-base">{copy.body}</p>

          {copy.points.length > 0 && (
            <div className="mt-4 space-y-2.5 rounded-xl border border-warn/25 bg-surface/80 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-warn">
                Identified Concerns:
              </h4>
              <ul className="space-y-2">
                {copy.points.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-ink leading-normal">
                    <Icon name="alert" size={16} className="mt-0.5 shrink-0 text-warn" />
                    <span>{pt.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-2">
            <p className="text-xs text-muted italic">
              <span className="font-semibold not-italic">Note: </span>
              {VERDICT_NOTE}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
