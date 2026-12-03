import React from 'react';
import { Button as AriaButton } from 'react-aria-components';
import type { ButtonProps as AriaButtonProps } from 'react-aria-components';
import { RefreshCw01 } from '@untitledui/icons';
import { cx } from './cx';

export type UntitledButtonColor =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'destructive'
  | 'secondary-destructive';

export type UntitledButtonSize = 'sm' | 'md' | 'lg';

export interface UntitledButtonProps extends Omit<AriaButtonProps, 'className' | 'children'> {
  color?: UntitledButtonColor;
  size?: UntitledButtonSize;
  isLoading?: boolean;
  iconLeading?: React.ReactNode;
  iconTrailing?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
  title?: string;
  'data-agent-action'?: string;
}

const SIZE_CLASSES: Record<UntitledButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-xs gap-2 rounded-lg',
  lg: 'h-11 px-4.5 text-sm gap-2 rounded-lg',
};

const COLOR_CLASSES: Record<UntitledButtonColor, string> = {
  primary:
    'bg-amber-500 text-slate-950 font-semibold shadow-xs ring-1 ring-inset ring-amber-400/40 data-[hovered]:bg-amber-400 data-[pressed]:bg-amber-500/90',
  secondary:
    'bg-[#151c2c] text-slate-100 font-medium shadow-xs ring-1 ring-inset ring-[#27334d] data-[hovered]:bg-[#1c263b] data-[hovered]:text-white',
  tertiary:
    'bg-transparent text-slate-300 font-medium data-[hovered]:bg-[#182133] data-[hovered]:text-white',
  destructive:
    'bg-rose-600 text-white font-semibold shadow-xs ring-1 ring-inset ring-rose-500/50 data-[hovered]:bg-rose-500',
  'secondary-destructive':
    'bg-rose-950/40 text-rose-300 font-medium ring-1 ring-inset ring-rose-800/60 data-[hovered]:bg-rose-950/70 data-[hovered]:text-rose-200',
};

export const UntitledButton: React.FC<UntitledButtonProps> = ({
  color = 'primary',
  size = 'md',
  isLoading = false,
  isDisabled = false,
  iconLeading,
  iconTrailing,
  className,
  children,
  title,
  'data-agent-action': dataAgentAction,
  ...props
}) => {
  return (
    <AriaButton
      {...props}
      isDisabled={isDisabled || isLoading}
      data-agent-action={dataAgentAction}
      className={cx(
        'inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-colors cursor-pointer select-none',
        'outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-amber-400 data-[focus-visible]:ring-offset-2 data-[focus-visible]:ring-offset-[#0b0f17]',
        'data-[disabled]:opacity-45 data-[disabled]:cursor-not-allowed',
        SIZE_CLASSES[size],
        COLOR_CLASSES[color],
        className
      )}
    >
      {isLoading ? (
        <RefreshCw01 className="size-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        iconLeading && <span className="inline-flex shrink-0" aria-hidden="true">{iconLeading}</span>
      )}
      {children}
      {!isLoading && iconTrailing && (
        <span className="inline-flex shrink-0" aria-hidden="true">{iconTrailing}</span>
      )}
    </AriaButton>
  );
};
