'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, hint, error, children, className }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label
        htmlFor={htmlFor}
        className="text-[13px] font-semibold text-text-primary leading-snug"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-[12px] font-medium text-danger">{error}</p>
      ) : hint ? (
        <p className="text-[12px] text-text-secondary">{hint}</p>
      ) : null}
    </div>
  );
}

export const TextInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }
>(({ className, hasError, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-10 w-full rounded-[var(--radius-control)] bg-surface-canvas px-3 text-[14px] text-text-primary placeholder:text-text-muted border transition-colors duration-200 disabled:bg-surface-inset disabled:text-text-disabled disabled:cursor-not-allowed',
      hasError
        ? 'border-danger'
        : 'border-border-default hover:border-border-strong focus:border-border-strong',
      className,
    )}
    {...props}
  />
));
TextInput.displayName = 'TextInput';

export const SelectInput = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }
>(({ className, hasError, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'h-10 w-full rounded-[var(--radius-control)] bg-surface-canvas px-3 text-[14px] text-text-primary border transition-colors duration-200 disabled:bg-surface-inset disabled:text-text-disabled disabled:cursor-not-allowed',
      hasError
        ? 'border-danger'
        : 'border-border-default hover:border-border-strong focus:border-border-strong',
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
SelectInput.displayName = 'SelectInput';
