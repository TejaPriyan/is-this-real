import { Icon } from './Icons';

export function PrivacyNote() {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line/60 bg-surface/60 px-3.5 py-2 text-xs text-muted backdrop-blur-sm">
      <Icon name="lock" size={15} className="shrink-0 text-accent" />
      <span>
        <strong className="font-semibold text-ink">Client-side only:</strong> Nothing is uploaded. Your images never leave your browser.
      </span>
    </div>
  );
}
