'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export function InspectorSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5 pb-4 border-b border-border-subtle last:border-b-0 last:pb-0">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
        {title}
      </span>
      {children}
    </div>
  );
}

export function FieldRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[12px] font-medium text-text-secondary">{label}</label>
      {children}
      {hint && <span className="text-[11px] text-text-muted leading-snug">{hint}</span>}
    </div>
  );
}

export function CompactInput(
  props: React.InputHTMLAttributes<HTMLInputElement>,
) {
  return (
    <input
      {...props}
      className={cn(
        'h-8 w-full rounded-[6px] border border-border-subtle bg-surface-card px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong',
        props.className,
      )}
    />
  );
}

export function CompactTextarea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  return (
    <textarea
      {...props}
      className={cn(
        'w-full rounded-[6px] border border-border-subtle bg-surface-card px-2.5 py-1.5 text-[12px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong resize-y min-h-[64px]',
        props.className,
      )}
    />
  );
}

export function CompactSelect(
  props: React.SelectHTMLAttributes<HTMLSelectElement>,
) {
  return (
    <select
      {...props}
      className={cn(
        'h-8 w-full rounded-[6px] border border-border-subtle bg-surface-card px-2 text-[12px] text-text-primary focus:outline-none focus:border-border-strong',
        props.className,
      )}
    />
  );
}

export function ColorField({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value: string;
  fallback: string;
  onChange: (next: string) => void;
}) {
  const swatch = value && value.trim() ? value : fallback;
  return (
    <FieldRow label={label}>
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(swatch) ? swatch : fallback}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-9 rounded-[6px] border border-border-subtle bg-surface-card p-0.5 cursor-pointer shrink-0"
          aria-label={label}
        />
        <CompactInput
          type="text"
          value={value}
          placeholder={fallback}
          onChange={(e) => onChange(e.target.value)}
          className="font-mono"
        />
      </div>
    </FieldRow>
  );
}

export function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 text-[12px] text-text-primary cursor-pointer py-0.5">
      <span className="truncate">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[#181818] cursor-pointer shrink-0"
      />
    </label>
  );
}

export function SpacingInputs({
  label,
  value,
  labels,
  onChange,
}: {
  label: string;
  value: { top?: number; right?: number; bottom?: number; left?: number } | undefined;
  labels: { top: string; right: string; bottom: string; left: string };
  onChange: (next: { top: number; right: number; bottom: number; left: number }) => void;
}) {
  const v = {
    top: typeof value?.top === 'number' ? value.top : 0,
    right: typeof value?.right === 'number' ? value.right : 0,
    bottom: typeof value?.bottom === 'number' ? value.bottom : 0,
    left: typeof value?.left === 'number' ? value.left : 0,
  };
  return (
    <FieldRow label={label}>
      <div className="grid grid-cols-4 gap-1">
        {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
          <div key={side} className="flex flex-col gap-0.5">
            <span className="text-[10px] text-text-muted text-center">{labels[side]}</span>
            <CompactInput
              type="number"
              value={v[side]}
              onChange={(e) =>
                onChange({ ...v, [side]: Number(e.target.value) || 0 })
              }
              className="px-1.5 text-center tabular-nums"
            />
          </div>
        ))}
      </div>
    </FieldRow>
  );
}
