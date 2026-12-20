'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      children,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const sizeClasses = {
      xs: 'h-8 px-3 text-[13px]',
      sm: 'h-9 px-3.5 text-[13px]',
      md: 'h-10 px-4 text-[14px]',
      lg: 'h-11 px-5 text-[15px]',
    }[size];

    const variantClasses = {
      primary:
        'bg-accent text-text-inverse hover:opacity-90 active:opacity-80 disabled:bg-surface-inset disabled:text-text-disabled disabled:opacity-100',
      secondary:
        'bg-transparent text-text-primary surface-ring hover:bg-state-hover active:bg-state-pressed disabled:bg-surface-inset disabled:text-text-disabled',
      ghost:
        'bg-transparent text-text-primary hover:bg-state-hover active:bg-state-pressed disabled:text-text-disabled disabled:hover:bg-transparent',
      danger:
        'bg-danger text-white hover:opacity-90 active:opacity-80 disabled:bg-surface-inset disabled:text-text-disabled',
    }[variant];

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-semibold whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer disabled:cursor-not-allowed',
          sizeClasses,
          variantClasses,
          className,
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={1.75} />}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';
