'use client';

import { Globe, Monitor, Moon, Sun } from 'lucide-react';
import { useApp } from '@/components/providers/app-providers';
import type { ThemePreference } from '@/lib/db/local-storage';
import type { LocaleCode } from '@/i18n';
import { cn } from '@/lib/utils';

export function ThemeSwitcher({ className }: { className?: string }) {
  const { theme, setTheme, t } = useApp();
  const options: Array<{ value: ThemePreference; label: string; icon: typeof Sun }> = [
    { value: 'light', label: t.theme.light, icon: Sun },
    { value: 'dark', label: t.theme.dark, icon: Moon },
    { value: 'system', label: t.theme.system, icon: Monitor },
  ];

  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 rounded-[var(--radius-control)] bg-surface-inset p-0.5',
        className,
      )}
      role="group"
      aria-label={t.theme.label}
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = theme === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setTheme(opt.value)}
            title={opt.label}
            aria-label={opt.label}
            aria-pressed={active}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 h-7 px-2.5 rounded-[6px] text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer',
              active
                ? 'bg-surface-elevated text-text-primary surface-ring'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function LocaleSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useApp();
  const options: Array<{ value: LocaleCode; short: string; label: string }> = [
    { value: 'es', short: 'ES', label: t.locale.es },
    { value: 'en', short: 'EN', label: t.locale.en },
  ];

  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 rounded-[var(--radius-control)] bg-surface-inset p-0.5',
        className,
      )}
      role="group"
      aria-label={t.locale.label}
    >
      <Globe className="h-3.5 w-3.5 text-text-secondary ml-1.5 mr-0.5 shrink-0" strokeWidth={1.5} />
      {options.map((opt) => {
        const active = locale === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => void setLocale(opt.value)}
            title={opt.label}
            aria-pressed={active}
            className={cn(
              'inline-flex items-center justify-center h-7 px-2 rounded-[6px] text-[12px] font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer',
              active
                ? 'bg-surface-elevated text-text-primary surface-ring'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            {opt.short}
          </button>
        );
      })}
    </div>
  );
}
