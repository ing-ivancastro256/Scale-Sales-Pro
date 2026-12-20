'use client';

import { useApp } from '@/components/providers/app-providers';
import { cn } from '@/lib/utils';

export function BrandMark({
  className,
  showName = true,
  size = 'md',
}: {
  className?: string;
  showName?: boolean;
  size?: 'sm' | 'md';
}) {
  const { t } = useApp();

  return (
    <div className={cn('inline-flex items-center gap-2.5 shrink-0', className)}>
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-[var(--radius-control)] bg-accent text-text-inverse font-bold tracking-tight select-none shrink-0',
          size === 'sm' ? 'h-7 w-7 text-[11px]' : 'h-8 w-8 text-[12px]',
        )}
        aria-hidden="true"
      >
        {t.common.appMonogram}
      </span>
      {showName && (
        <span
          className={cn(
            'font-semibold tracking-tight text-text-primary whitespace-nowrap',
            size === 'sm' ? 'text-[14px]' : 'text-[15px]',
          )}
        >
          {t.common.appName}
        </span>
      )}
    </div>
  );
}
