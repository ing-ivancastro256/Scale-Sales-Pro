'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { resolvePreviewPage, type ResolvedPreviewPage } from '@/services/preview';
import { PageRenderer } from '@/renderer/page-renderer';
import type { ButtonAction } from '@/domain/builder/schema';
import { getDictionary } from '@/i18n';

interface PublicPageViewProps {
  funnelSlug: string;
  pageSlug: string;
}

export function PublicPageView({ funnelSlug, pageSlug }: PublicPageViewProps) {
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'ready' | 'not_found'>('loading');
  const [resolved, setResolved] = useState<ResolvedPreviewPage | null>(null);

  useEffect(() => {
    let active = true;
    void resolvePreviewPage(funnelSlug, pageSlug).then((data) => {
      if (!active) return;
      if (!data) {
        setStatus('not_found');
        return;
      }
      setResolved(data);
      setStatus('ready');
    });
    return () => {
      active = false;
    };
  }, [funnelSlug, pageSlug]);

  const locale = resolved?.locale ?? 'es';
  const t = getDictionary(locale);

  const handleButtonClick = (_elementId: string, action: ButtonAction | undefined) => {
    if (!resolved || !action) return;
    if (action.type === 'next_page' && resolved.siblingPages.length > 0 && resolved.currentPageId) {
      const idx = resolved.siblingPages.findIndex((p) => p.id === resolved.currentPageId);
      const next = idx >= 0 && idx + 1 < resolved.siblingPages.length ? resolved.siblingPages[idx + 1] : resolved.siblingPages[0];
      if (next) {
        router.push(`/preview/${resolved.funnelSlug}/${next.slug}`);
      }
    } else if (action.type === 'specific_page' && action.page_id) {
      const target = resolved.siblingPages.find((p) => p.id === action.page_id);
      if (target) {
        router.push(`/preview/${resolved.funnelSlug}/${target.slug}`);
      }
    }
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-[#5D5D5D] text-sm">
        {t.common.loading}
      </div>
    );
  }

  if (status === 'not_found' || !resolved) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white text-[#0D0D0D] px-6 text-center">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
          {t.builder.b21.publicView.notFoundTitle}
        </h1>
        <p className="text-[14px] text-[#5D5D5D] max-w-md">
          {t.builder.b21.publicView.notFoundBody}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] border border-[#DFDFDF] text-[13px] font-medium text-[#0D0D0D] hover:bg-[#F3F3F3] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            <span>{t.builder.b21.publicView.backToPanel}</span>
          </Link>
          <Link
            href="/preview/demo/sample-b21"
            className="inline-flex items-center h-9 px-4 rounded-[8px] bg-[#181818] text-white text-[13px] font-medium hover:opacity-90 transition-opacity"
          >
            {t.builder.b21.publicView.openSampleLink}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white relative" style={{ colorScheme: 'light' }}>
      <PageRenderer
        document={resolved.document}
        settings={resolved.settings}
        device="desktop"
        locale={resolved.locale}
        funnelId={resolved.funnel?.id}
        refs={resolved.refs}
        labels={t.builder.b21.rendererLabels}
        onButtonClick={handleButtonClick}
      />

      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full bg-[#181818]/90 text-white px-3 py-1.5 text-[12px] shadow-md backdrop-blur">
        <span className="hidden sm:inline opacity-80">
          {t.builder.b21.publicView.previewBadge}
        </span>
        <Link
          href="/"
          className="inline-flex items-center gap-1 font-medium underline underline-offset-2 hover:opacity-80"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>{t.builder.b21.publicView.backToPanel}</span>
        </Link>
      </div>
    </div>
  );
}
