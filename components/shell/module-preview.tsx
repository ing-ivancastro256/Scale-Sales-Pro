'use client';

import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';

export type PreviewModuleKey =
  | 'virtual_card'
  | 'funnels'
  | 'library'
  | 'forms'
  | 'calendar'
  | 'crm'
  | 'analytics'
  | 'integrations';

export function ModulePreview({
  moduleKey,
  stats,
  onBackDashboard,
}: {
  moduleKey: PreviewModuleKey;
  stats: Array<{ label: string; value: number }>;
  onBackDashboard: () => void;
}) {
  const { t } = useApp();

  const meta: Record<PreviewModuleKey, { title: string; subtitle: string; block: string; extra?: string }> = {
    virtual_card: {
      title: t.modules.virtualCard.title,
      subtitle: t.modules.virtualCard.subtitle,
      block: 'B6',
    },
    funnels: {
      title: t.modules.funnels.title,
      subtitle: t.modules.funnels.subtitle,
      block: 'B2 – B5',
      extra: t.modules.funnels.openBuilderNote,
    },
    library: {
      title: t.modules.library.title,
      subtitle: t.modules.library.subtitle,
      block: 'B3',
    },
    forms: {
      title: t.modules.forms.title,
      subtitle: t.modules.forms.subtitle,
      block: 'B7',
    },
    calendar: {
      title: t.modules.calendar.title,
      subtitle: t.modules.calendar.subtitle,
      block: 'B8',
    },
    crm: {
      title: t.modules.crm.title,
      subtitle: t.modules.crm.subtitle,
      block: 'B10',
    },
    analytics: {
      title: t.modules.analytics.title,
      subtitle: t.modules.analytics.subtitle,
      block: 'B11',
    },
    integrations: {
      title: t.modules.integrations.title,
      subtitle: t.modules.integrations.subtitle,
      block: 'B12',
    },
  };

  const info = meta[moduleKey];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="inline-flex items-center self-start rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[12px] font-semibold text-text-secondary">
            {formatMessage(t.modules.plannedBadge, { block: info.block })}
          </span>
          <h1 className="text-[28px] font-semibold tracking-tight text-text-primary leading-tight">
            {info.title}
          </h1>
          <p className="text-[14px] text-text-secondary max-w-2xl leading-relaxed">
            {info.subtitle}
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={onBackDashboard}>
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          {t.modules.goBackDashboard}
        </Button>
      </div>

      <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-[16px] font-semibold text-text-primary">{t.modules.recordsInDb}</h2>
          <p className="text-[13px] text-text-secondary leading-relaxed">
            {formatMessage(t.modules.plannedNote, { block: info.block })}
          </p>
          {info.extra && (
            <p className="text-[13px] text-text-primary font-medium pt-1">{info.extra}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-[var(--radius-card)] bg-surface-panel px-4 py-3.5 flex flex-col gap-1"
            >
              <span className="text-[12px] text-text-secondary">{s.label}</span>
              <span className="text-[22px] font-semibold text-text-primary tabular-nums">
                {s.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
