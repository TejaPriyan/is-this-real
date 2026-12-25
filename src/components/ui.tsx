import { useState, type ReactNode } from 'react';
import { Icon, type IconName } from './Icons';

export interface BadgeProps {
  variant?: 'ok' | 'warn' | 'neutral' | 'accent';
  icon?: IconName;
  children: ReactNode;
  className?: string;
}

export function Badge({ variant = 'neutral', icon, children, className = '' }: BadgeProps) {
  const variantStyles = {
    ok: 'border-ok/30 bg-ok-soft/60 text-ok',
    warn: 'border-warn/30 bg-warn-soft/60 text-warn',
    neutral: 'border-neutral/30 bg-neutral-soft/60 text-neutral',
    accent: 'border-accent/30 bg-accent/10 text-accent',
  };

  return (
    <span className={`chip ${variantStyles[variant]} ${className}`}>
      {icon && <Icon name={icon} size={14} className="shrink-0" />}
      <span>{children}</span>
    </span>
  );
}

export interface SectionHeaderProps {
  icon?: IconName;
  title: string;
  count?: number | string;
  description?: string;
  action?: ReactNode;
}

export function SectionHeader({ icon, title, count, description, action }: SectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
      <div className="flex items-center gap-2.5">
        {icon && (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sunken text-accent">
            <Icon name={icon} size={18} />
          </div>
        )}
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg font-semibold tracking-tight text-ink">{title}</h3>
            {count !== undefined && (
              <span className="rounded-md bg-sunken px-2 py-0.5 text-xs font-semibold text-muted">
                {count}
              </span>
            )}
          </div>
          {description && <p className="text-xs text-muted mt-0.5">{description}</p>}
        </div>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export interface CopyButtonProps {
  text: string;
  label?: string;
  className?: string;
}

export function CopyButton({ text, label = 'Copy', className = '' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-sunken active:scale-95 ${className}`}
      title={label}
    >
      <Icon name={copied ? 'check' : 'clipboard'} size={14} className={copied ? 'text-ok' : 'text-muted'} />
      <span>{copied ? 'Copied!' : label}</span>
    </button>
  );
}

export interface CollapsibleProps {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
  icon?: IconName;
  badge?: ReactNode;
  className?: string;
}

export function Collapsible({
  title,
  defaultOpen = false,
  children,
  icon,
  badge,
  className = '',
}: CollapsibleProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={`rounded-xl border border-line bg-surface overflow-hidden transition-all ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-sunken/50"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2.5">
          {icon && <Icon name={icon} size={16} className="text-muted" />}
          <span className="text-sm font-medium text-ink">{title}</span>
          {badge}
        </div>
        <Icon
          name="chevron"
          size={16}
          className={`text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && <div className="border-t border-line px-4 py-3 text-sm">{children}</div>}
    </div>
  );
}
