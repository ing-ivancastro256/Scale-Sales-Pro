'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  Info,
  Monitor,
  Smartphone,
  Tablet,
  XCircle,
} from 'lucide-react';
import type { Funnel, FunnelPage } from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  FULL_CATALOG_ELEMENT_TYPES,
  isInnerColumnsNode,
  validatePageDocument,
  type ButtonAction,
  type DeviceMode,
  type PageDocument,
} from '@/domain/builder/schema';
import { migratePageDocument } from '@/domain/builder/migrations';
import { createSampleB21Document } from '@/domain/builder/sample-document';
import { PageRenderer } from '@/renderer/page-renderer';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

interface B21PreviewWorkbenchProps {
  funnels: Funnel[];
  funnelPages: FunnelPage[];
}

const SAMPLE_KEY = '__sample_b21__';

function countElements(doc: PageDocument | null): number {
  if (!doc) return 0;
  let total = 0;
  for (const section of doc.sections) {
    for (const col of section.columns) {
      for (const child of col.children) {
        if (isInnerColumnsNode(child)) {
          for (const innerCol of child.columns) {
            total += innerCol.children.length;
          }
        } else {
          total += 1;
        }
      }
    }
  }
  return total;
}

export function B21PreviewWorkbench({
  funnels,
  funnelPages,
}: B21PreviewWorkbenchProps) {
  const { t, locale, pushToast } = useApp();
  const [selectedKey, setSelectedKey] = useState<string>(SAMPLE_KEY);
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [tab, setTab] = useState<'preview' | 'json'>('preview');
  const [copied, setCopied] = useState(false);

  const funnelById = useMemo(() => {
    const map = new Map<string, Funnel>();
    for (const f of funnels) map.set(f.id, f);
    return map;
  }, [funnels]);

  const sortedPages = useMemo(
    () =>
      [...funnelPages].sort((a, b) => {
        const fa = funnelById.get(a.funnel_id)?.name ?? '';
        const fb = funnelById.get(b.funnel_id)?.name ?? '';
        if (fa !== fb) return fa.localeCompare(fb);
        return a.position - b.position;
      }),
    [funnelPages, funnelById],
  );

  const activeSource = useMemo(() => {
    if (selectedKey === SAMPLE_KEY) {
      const sample = createSampleB21Document(locale);
      const migrated = migratePageDocument(sample, sample.settings, sample.settings?.seo.title ?? '');
      return {
        publicHref: '/preview/demo/sample-b21',
        locale,
        migratedFrom: migrated.migratedFrom,
        document: migrated.document,
        settings: migrated.settings,
      };
    }

    const page = sortedPages.find((p) => p.id === selectedKey);
    if (!page) {
      const sample = createSampleB21Document(locale);
      const migrated = migratePageDocument(sample, sample.settings, sample.settings?.seo.title ?? '');
      return {
        publicHref: '/preview/demo/sample-b21',
        locale,
        migratedFrom: migrated.migratedFrom,
        document: migrated.document,
        settings: migrated.settings,
      };
    }

    const funnel = funnelById.get(page.funnel_id);
    const migrated = migratePageDocument(page.draft_content, page.settings, page.name);
    return {
      publicHref: funnel ? `/preview/${funnel.slug}/${page.slug}` : '/preview/demo/sample-b21',
      locale: page.locale === 'en' ? ('en' as const) : ('es' as const),
      migratedFrom: migrated.migratedFrom,
      document: migrated.document,
      settings: migrated.settings,
    };
  }, [selectedKey, sortedPages, funnelById, locale]);

  const validation = useMemo(
    () => validatePageDocument(activeSource.document, FULL_CATALOG_ELEMENT_TYPES),
    [activeSource.document],
  );

  const errorCount = validation.issues.filter((i) => i.severity === 'error').length;
  const warningCount = validation.issues.filter((i) => i.severity === 'warning').length;
  const sectionsCount = validation.document?.sections.length ?? 0;
  const elementsCount = countElements(validation.document);
  const formattedJson = useMemo(
    () => JSON.stringify(activeSource.document ?? {}, null, 2),
    [activeSource.document],
  );

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      pushToast(t.builder.b21.copiedJson, 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast(t.common.error, 'danger');
    }
  };

  const handlePreviewButtonClick = (_elementId: string, action: ButtonAction | undefined) => {
    if (!action) return;
    if (action.type === 'anchor') {
      pushToast(
        formatMessage(t.builder.b21.actionToastAnchor, { section: action.section_id }),
        'neutral',
      );
      return;
    }
    if (action.type === 'next_page') {
      pushToast(t.builder.b21.actionToastNextPage, 'neutral');
      return;
    }
    if (action.type === 'specific_page') {
      pushToast(
        formatMessage(t.builder.b21.actionToastSpecificPage, { pageId: action.page_id }),
        'neutral',
      );
      return;
    }
    if (action.type === 'external_url') {
      pushToast(
        formatMessage(t.builder.b21.actionToastExternal, { url: action.url }),
        'neutral',
      );
    }
  };

  const deviceWidthClass =
    device === 'mobile'
      ? 'max-w-[390px]'
      : device === 'tablet'
        ? 'max-w-[768px]'
        : 'max-w-full';

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[12px] font-medium text-text-secondary">
              {t.builder.b21.badge}
            </span>
            <span className="text-[12px] text-text-muted tabular-nums">
              {t.builder.b21.schemaVersionLabel}: v{CURRENT_SCHEMA_VERSION}
            </span>
          </div>
          <h1 className="text-[28px] leading-[1.18] tracking-[-0.02em] font-semibold text-text-primary">
            {t.builder.b21.title}
          </h1>
          <p className="text-[14px] text-text-secondary max-w-2xl">
            {t.builder.b21.subtitle}
          </p>
        </div>

        <Link
          href={activeSource.publicHref}
          className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[var(--radius-control)] bg-accent text-text-inverse text-[13px] font-semibold hover:opacity-90 transition-opacity shrink-0"
        >
          <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
          <span>{t.builder.b21.openPublicView}</span>
        </Link>
      </div>

      {/* Controls Bar */}
      <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
          <label
            htmlFor="b21-source-select"
            className="text-[12px] font-medium text-text-secondary shrink-0"
          >
            {t.builder.b21.sourceLabel}
          </label>
          <select
            id="b21-source-select"
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary min-w-0 flex-1 max-w-md focus:outline-none focus:border-border-strong"
          >
            <option value={SAMPLE_KEY}>{t.builder.b21.sourceSample}</option>
            {sortedPages.map((page) => {
              const funnel = funnelById.get(page.funnel_id);
              const prefix = funnel ? `${t.builder.b21.sourceFunnelPrefix}: ${funnel.name} / ` : '';
              return (
                <option key={page.id} value={page.id}>
                  {prefix}
                  {page.name} ({page.slug})
                </option>
              );
            })}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset p-0.5">
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={cn(
                'inline-flex items-center gap-1.5 h-8 px-3 rounded-[6px] text-[13px] font-medium transition-colors cursor-pointer',
                tab === 'preview'
                  ? 'bg-surface-elevated text-text-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.builder.b21.tabs.preview}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('json')}
              className={cn(
                'inline-flex items-center gap-1.5 h-8 px-3 rounded-[6px] text-[13px] font-medium transition-colors cursor-pointer',
                tab === 'json'
                  ? 'bg-surface-elevated text-text-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              <Code2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.builder.b21.tabs.json}</span>
            </button>
          </div>

          {tab === 'preview' && (
            <div
              className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset p-0.5"
              aria-label={t.builder.b21.deviceLabel}
            >
              {(
                [
                  { id: 'desktop', icon: Monitor, label: t.builder.b21.devices.desktop },
                  { id: 'tablet', icon: Tablet, label: t.builder.b21.devices.tablet },
                  { id: 'mobile', icon: Smartphone, label: t.builder.b21.devices.mobile },
                ] as const
              ).map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDevice(id)}
                  title={label}
                  aria-label={label}
                  className={cn(
                    'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer',
                    device === id
                      ? 'bg-surface-elevated text-text-primary shadow-sm'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          )}

          {tab === 'json' && (
            <Button variant="secondary" size="sm" onClick={() => void handleCopyJson()}>
              {copied ? (
                <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span>{t.builder.b21.copyJson}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Compact Stats & Validation Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3">
        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring px-4 py-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {errorCount > 0 ? (
                <XCircle className="h-4 w-4 text-danger shrink-0" strokeWidth={1.5} />
              ) : warningCount > 0 ? (
                <AlertTriangle className="h-4 w-4 text-warning shrink-0" strokeWidth={1.5} />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-success shrink-0" strokeWidth={1.5} />
              )}
              <span className="text-[13px] font-semibold text-text-primary">
                {t.builder.b21.validationTitle}
              </span>
            </div>
            <span className="text-[12px] text-text-secondary tabular-nums">
              {validation.issues.length === 0
                ? t.builder.b21.validationValid
                : formatMessage(t.builder.b21.validationErrors, {
                    errors: errorCount,
                    warnings: warningCount,
                  })}
            </span>
          </div>

          {activeSource.migratedFrom !== null && (
            <p className="text-[12px] text-text-secondary">
              {formatMessage(t.builder.b21.migratedNotice, {
                from: activeSource.migratedFrom,
                to: CURRENT_SCHEMA_VERSION,
              })}
            </p>
          )}

          {validation.issues.length > 0 && (
            <ul className="flex flex-col gap-1.5 pt-1 border-t border-border-subtle">
              {validation.issues.map((issue, idx) => (
                <li
                  key={`${issue.code}-${issue.nodeId ?? idx}`}
                  className="flex flex-wrap items-center gap-2 text-[12px]"
                >
                  <span
                    className={cn(
                      'font-semibold',
                      issue.severity === 'error' ? 'text-danger' : 'warning-readable',
                    )}
                  >
                    {issue.severity === 'error'
                      ? t.builder.b21.issueSeverityError
                      : t.builder.b21.issueSeverityWarning}
                  </span>
                  <span className="text-text-primary">{t.builder.b21.issues[issue.code]}</span>
                  {issue.detail && (
                    <code className="rounded bg-surface-inset px-1.5 py-0.5 font-mono text-[11px] text-text-secondary">
                      {issue.detail}
                    </code>
                  )}
                  {issue.nodeId && (
                    <code className="font-mono text-[11px] text-text-muted">#{issue.nodeId}</code>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring px-4 py-3 flex items-center gap-6 shrink-0">
          <div className="flex flex-col">
            <span className="text-[12px] text-text-secondary">
              {t.builder.b21.sectionsCountLabel}
            </span>
            <span className="text-[20px] font-semibold text-text-primary tabular-nums">
              {sectionsCount}
            </span>
          </div>
          <div className="h-8 w-px bg-border-subtle" />
          <div className="flex flex-col">
            <span className="text-[12px] text-text-secondary">
              {t.builder.b21.elementsCountLabel}
            </span>
            <span className="text-[20px] font-semibold text-text-primary tabular-nums">
              {elementsCount}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {tab === 'preview' ? (
        <div className="rounded-[var(--radius-card)] bg-surface-inset border border-border-subtle p-4 sm:p-6 overflow-x-auto">
          <div
            className={cn(
              'mx-auto w-full rounded-[var(--radius-card)] overflow-hidden border border-border-subtle shadow-[var(--shadow-card)] transition-all duration-200',
              deviceWidthClass,
            )}
          >
            <PageRenderer
              document={activeSource.document}
              settings={activeSource.settings}
              device={device}
              locale={activeSource.locale}
              labels={t.builder.b21.rendererLabels}
              onButtonClick={handlePreviewButtonClick}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring overflow-hidden">
          <pre className="p-4 text-[12px] leading-relaxed font-mono text-text-primary overflow-x-auto max-h-[560px]">
            {formattedJson}
          </pre>
        </div>
      )}

      {/* Quiet contextual notes */}
      <div className="flex flex-col sm:flex-row gap-3 text-[12px] text-text-secondary">
        <div className="flex items-start gap-2 flex-1 rounded-[var(--radius-control)] bg-surface-panel px-3.5 py-2.5">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-text-muted" strokeWidth={1.5} />
          <p>{t.builder.b21.isolationNote}</p>
        </div>
        <div className="flex items-start gap-2 flex-1 rounded-[var(--radius-control)] bg-surface-panel px-3.5 py-2.5">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-text-muted" strokeWidth={1.5} />
          <p>{t.builder.b21.nextSubblockNote}</p>
        </div>
      </div>

      {sortedPages.length === 0 && (
        <p className="text-[12px] text-text-muted">{t.builder.b21.noFunnelsPages}</p>
      )}
    </div>
  );
}
