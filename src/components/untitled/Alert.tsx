import React from 'react';
import { AlertCircle, CheckCircle, InfoCircle, XClose } from '@untitledui/icons';
import { cx } from './cx';

export type UntitledAlertTone = 'error' | 'warning' | 'success' | 'info';

export interface UntitledAlertProps {
  tone: UntitledAlertTone;
  title?: string;
  description: string;
  actions?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const TONE_STYLES: Record<
  UntitledAlertTone,
  { container: string; icon: string; title: string; desc: string }
> = {
  error: {
    container: 'bg-rose-950/35 border-rose-800/60',
    icon: 'text-rose-400',
    title: 'text-rose-200',
    desc: 'text-rose-200/85',
  },
  warning: {
    container: 'bg-amber-950/30 border-amber-700/50',
    icon: 'text-amber-400',
    title: 'text-amber-200',
    desc: 'text-amber-200/85',
  },
  success: {
    container: 'bg-emerald-950/35 border-emerald-800/60',
    icon: 'text-emerald-400',
    title: 'text-emerald-200',
    desc: 'text-emerald-200/85',
  },
  info: {
    container: 'bg-[#121a2a] border-[#253451]',
    icon: 'text-sky-400',
    title: 'text-slate-100',
    desc: 'text-slate-300',
  },
};

export const UntitledAlert: React.FC<UntitledAlertProps> = ({
  tone,
  title,
  description,
  actions,
  onDismiss,
  className,
}) => {
  const styles = TONE_STYLES[tone];
  const Icon =
    tone === 'success' ? CheckCircle : tone === 'info' ? InfoCircle : AlertCircle;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={cx(
        'rounded-xl border p-3.5 flex items-start gap-3 text-xs',
        styles.container,
        className
      )}
    >
      <Icon className={cx('size-4 shrink-0 mt-0.5', styles.icon)} aria-hidden="true" />
      <div className="flex-1 min-w-0 space-y-1.5">
        {title && <div className={cx('font-semibold leading-snug', styles.title)}>{title}</div>}
        <p className={cx('leading-relaxed', styles.desc)}>{description}</p>
        {actions && <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <XClose className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
