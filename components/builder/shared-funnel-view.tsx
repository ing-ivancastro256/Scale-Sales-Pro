'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, CopyCheck, Download, Layers } from 'lucide-react';
import {
  importSharedFunnel,
  resolveSharedFunnel,
  type ImportSharedFunnelResult,
  type SharedFunnelLoadResult,
} from '@/services/funnel-share';
import { PageRenderer } from '@/renderer/page-renderer';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

interface SharedFunnelViewProps {
  token: string;
}

/**
 * Vista pública `/share/[token]` de un embudo compartido.
 * Muestra vista previa de solo lectura y permite «Importar a mi cuenta»
 * creando una copia independiente (Anexo A §7 y Anexo C §14).
 */
export function SharedFunnelView({ token }: SharedFunnelViewProps) {
  const { session, activeEntitlements, t } = useApp();
  const [state, setState] = useState<SharedFunnelLoadResult | 'loading'>('loading');
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportSharedFunnelResult | null>(null);

  useEffect(() => {
    let active = true;
    resolveSharedFunnel(token).then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, [token]);

  const handleImport = async () => {
    if (!session?.organization.id) return;
    setImportError(null);
    setImporting(true);
    try {
      const res = await importSharedFunnel({
        token,
        targetOrganizationId: session.organization.id,
        entitlements: activeEntitlements,
      });
      if (!res.ok) {
        if (res.error === 'funnel_limit' && res.limitInfo) {
          setImportError(
            formatMessage(t.builder.b3.funnelWizard.funnelLimitError, {
              used: res.limitInfo.used,
              limit: res.limitInfo.limit,
            }),
          );
        } else if (res.error === 'page_limit' && res.limitInfo) {
          setImportError(
            formatMessage(t.builder.b3.funnelWizard.pageLimitError, {
              used: res.limitInfo.used,
              requested: res.limitInfo.requested,
              limit: res.limitInfo.limit,
            }),
          );
        } else {
          setImportError(t.builder.b4.sharedView.notFoundBody);
        }
        return;
      }
      setImportResult(res);
    } finally {
      setImporting(false);
    }
  };

  if (state === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-[#5D5D5D] text-sm">
        {t.common.loading}
      </div>
    );
  }

  if (state.status !== 'ready') {
    const title =
      state.status === 'inactive'
        ? t.builder.b4.sharedView.inactiveTitle
        : state.status === 'expired'
          ? t.builder.b4.sharedView.expiredTitle
          : t.builder.b4.sharedView.notFoundTitle;
    const body =
      state.status === 'inactive'
        ? t.builder.b4.sharedView.inactiveBody
        : state.status === 'expired'
          ? t.builder.b4.sharedView.expiredBody
          : t.builder.b4.sharedView.notFoundBody;
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white text-[#0D0D0D] px-6 text-center">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{title}</h1>
        <p className="text-[14px] text-[#5D5D5D] max-w-md">{body}</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] border border-[#DFDFDF] text-[13px] font-medium text-[#0D0D0D] hover:bg-[#F3F3F3]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          <span>{t.builder.b4.sharedView.backHome}</span>
        </Link>
      </div>
    );
  }

  if (importResult?.ok && importResult.funnel) {
    const checklist = importResult.checklist;
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F3F3] p-6">
        <div className="w-full max-w-lg rounded-[12px] bg-white border border-[#DFDFDF] p-6 flex flex-col gap-4 shadow-sm">
          <div className="flex items-center gap-2.5 text-[#00692A]">
            <CheckCircle2 className="h-6 w-6 shrink-0" strokeWidth={1.75} />
            <h1 className="text-[20px] font-semibold text-[#0D0D0D]">
              {t.builder.b4.sharedView.importedTitle}
            </h1>
          </div>
          <p className="text-[13px] text-[#5D5D5D]">
            {importResult.funnel.name} · {importResult.pages?.length ?? 0} página(s)
          </p>

          <div className="rounded-[8px] bg-[#F3F3F3] p-4 flex flex-col gap-2 text-[13px] text-[#0D0D0D]">
            <span className="font-semibold">{t.builder.b4.sharedView.importedChecklistTitle}</span>
            <ul className="list-disc pl-5 flex flex-col gap-1 text-[#5D5D5D]">
              <li>
                {formatMessage(t.builder.b4.sharedView.checklistForms, {
                  count: checklist?.copiedFormsCount ?? 0,
                })}
              </li>
              <li>
                {formatMessage(t.builder.b4.sharedView.checklistPopups, {
                  count: checklist?.copiedPopupsCount ?? 0,
                })}
              </li>
              {checklist?.needsCalendarConnection && (
                <li>{t.builder.b4.sharedView.checklistCalendar}</li>
              )}
              <li>{t.builder.b4.sharedView.checklistTracking}</li>
            </ul>
          </div>

          <div className="flex justify-end pt-1">
            <Link
              href="/"
              className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] bg-[#181818] text-white text-[13px] font-medium hover:opacity-90"
            >
              <CopyCheck className="h-4 w-4" strokeWidth={1.5} />
              <span>{t.builder.b4.sharedView.openInBuilder}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { funnel, pages, forms, popups } = state.data;
  const activeEntry = pages[activePageIndex] ?? pages[0] ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F3F3]">
      {/* Share Header */}
      <header className="sticky top-0 z-40 border-b border-[#DFDFDF] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="h-8 w-8 rounded-[6px] border border-[#DFDFDF] inline-flex items-center justify-center text-[#0D0D0D] hover:bg-[#F3F3F3] shrink-0"
            aria-label={t.builder.b4.sharedView.backHome}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#F3F3F3] px-1.5 py-0.5 text-[10px] font-semibold text-[#5D5D5D]">
                <Layers className="h-3 w-3" strokeWidth={1.5} />
                {t.builder.b4.sharedView.badge}
              </span>
              <span className="text-[11px] text-[#5D5D5D] hidden sm:inline">
                {t.builder.b4.sharedView.previewNote}
              </span>
            </div>
            <h1 className="text-[15px] font-semibold text-[#0D0D0D] truncate">{funnel.name}</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {session?.organization.id ? (
            <Button
              size="sm"
              loading={importing}
              disabled={importing}
              onClick={() => void handleImport()}
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>
                {importing
                  ? t.builder.b4.sharedView.importing
                  : t.builder.b4.sharedView.importButton}
              </span>
            </Button>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-[#181818] text-white text-[13px] font-medium hover:opacity-90"
            >
              {t.builder.b4.sharedView.goToLogin}
            </Link>
          )}
        </div>
      </header>

      {!session?.organization.id && (
        <div className="bg-white border-b border-[#DFDFDF] px-4 py-2 text-[12px] text-[#5D5D5D] text-center">
          {t.builder.b4.sharedView.loginRequired}
        </div>
      )}

      {importError && (
        <div className="bg-[#FDF2F2] border-b border-[#911E1B]/20 px-4 py-2.5 text-[12px] text-[#911E1B] text-center font-medium">
          {importError}
        </div>
      )}

      {/* Page Tabs */}
      {pages.length > 0 && (
        <div className="bg-white border-b border-[#DFDFDF] px-4 py-2 flex items-center gap-1.5 overflow-x-auto">
          {pages.map((entry, idx) => (
            <button
              key={entry.page.id}
              type="button"
              onClick={() => setActivePageIndex(idx)}
              className={cn(
                'h-8 px-3 rounded-[6px] text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer',
                idx === activePageIndex
                  ? 'bg-[#181818] text-white'
                  : 'text-[#5D5D5D] hover:bg-[#F3F3F3] hover:text-[#0D0D0D]',
              )}
            >
              {idx + 1}. {entry.page.name}
            </button>
          ))}
        </div>
      )}

      {/* Read-only Page Preview */}
      <main className="flex-1 p-4 sm:p-6 overflow-auto">
        {activeEntry ? (
          <div
            className="mx-auto max-w-5xl rounded-[12px] border border-[#DFDFDF] bg-white overflow-hidden shadow-sm"
            style={{ colorScheme: 'light' }}
          >
            <PageRenderer
              document={activeEntry.document}
              settings={activeEntry.settings}
              device="desktop"
              locale={activeEntry.page.locale === 'en' ? 'en' : 'es'}
              refs={{
                forms: forms.map((f) => ({ id: f.id, name: f.name, form_type: f.form_type })),
                appointmentTypes: [],
                popups: popups.map((p) => ({ id: p.id, name: p.name })),
              }}
              labels={t.builder.b21.rendererLabels}
            />
          </div>
        ) : (
          <div className="p-10 text-center text-[13px] text-[#5D5D5D]">
            {t.builder.b21.publicView.notFoundBody}
          </div>
        )}
      </main>
    </div>
  );
}
