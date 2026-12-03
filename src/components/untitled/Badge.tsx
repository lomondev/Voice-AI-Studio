import React from 'react';
import { cx } from './cx';

export type UntitledBadgeColor = 'brand' | 'success' | 'warning' | 'error' | 'gray';

export interface UntitledBadgeProps {
  color?: UntitledBadgeColor;
  children: React.ReactNode;
  className?: string;
}

const BADGE_CLASSES: Record<UntitledBadgeColor, string> = {
  brand: 'bg-amber-500/12 text-amber-300 ring-amber-500/25',
  success: 'bg-emerald-500/12 text-emerald-300 ring-emerald-500/25',
  warning: 'bg-amber-500/15 text-amber-200 ring-amber-400/30',
  error: 'bg-rose-500/12 text-rose-300 ring-rose-500/25',
  gray: 'bg-[#171f31] text-slate-300 ring-[#283552]',
};

export const UntitledBadge: React.FC<UntitledBadgeProps> = ({
  color = 'gray',
  children,
  className,
}) => {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset whitespace-nowrap',
        BADGE_CLASSES[color],
        className
      )}
    >
      {children}
    </span>
  );
};
