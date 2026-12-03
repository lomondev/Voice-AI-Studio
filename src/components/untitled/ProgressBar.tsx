import React from 'react';
import { ProgressBar as AriaProgressBar, Label } from 'react-aria-components';
import { cx } from './cx';

export interface UntitledProgressBarProps {
  label: string;
  value: number;
  helperText?: string;
  className?: string;
}

export const UntitledProgressBar: React.FC<UntitledProgressBarProps> = ({
  label,
  value,
  helperText,
  className,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <AriaProgressBar
      value={clamped}
      minValue={0}
      maxValue={100}
      className={cx('w-full space-y-2', className)}
    >
      {({ percentage }) => (
        <>
          <div className="flex items-center justify-between gap-2 text-xs">
            <Label className="font-medium text-slate-200">{label}</Label>
            <span className="font-mono tabular-nums text-amber-300 font-semibold">
              {Math.round(percentage ?? clamped)}%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#1a2235] overflow-hidden ring-1 ring-inset ring-[#243049]">
            <div
              className="h-full rounded-full bg-amber-500 transition-[width] duration-300 ease-out"
              style={{ width: `${percentage ?? clamped}%` }}
            />
          </div>
          {helperText && <p className="text-[11px] text-slate-400">{helperText}</p>}
        </>
      )}
    </AriaProgressBar>
  );
};
