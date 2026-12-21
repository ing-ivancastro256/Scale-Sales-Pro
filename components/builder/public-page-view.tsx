'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye } from 'lucide-react';
import { resolvePreviewPage, type ResolvedPreviewPage } from '@/services/preview';
import { trackEvent } from '@/services/tracking';
import { ConsentBanner } from '@/components/tracking/consent-banner';
import { PageRenderer } from '@/renderer/page-renderer';
import { PopupRuntimeModal } from './popup-runtime-modal';
import type { ButtonAction } from '@/domain/builder/schema';
import { getDictionary } from '@/i18n';

interface PublicPageViewProps {
  funnelSlug: string;
  pageSlug: string;
  allowDraftPreview?: boolean;
}

export function PublicPageView({
  funnelSlug,
  pageSlug,
  allowDraftPreview = false,
}: PublicPageViewProps) {
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'ready' | 'not_found'>('loading');
  const [resolved, setResolved] = useState<ResolvedPreviewPage | null>(null);
  const [activePopupId, setActivePopupId] = useState<string | null>(null);
  const trackedPageRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    void resolvePreviewPage(funnelSlug, pageSlug, { allowDraftPreview }).then((data) => {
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
  }, [funnelSlug, pageSlug, allowDraftPreview]);

  // Capture live page_viewed & funnel_started (never on draft preview)
  useEffect(() => {
    if (
      status !== 'ready' ||
      allowDraftPreview ||
      !resolved ||
      resolved.source !== 'published_snapshot' ||
      !resolved.funnel ||
      !resolved.currentPageId
    ) {
      return;
    }
    const trackingKey = `${resolved.funnel.id}:${resolved.currentPageId}`;
    if (trackedPageRef.current === trackingKey) return;
    trackedPageRef.current = trackingKey;

    const orgId = resolved.funnel.organization_id;
    const funnelId = resolved.funnel.id;
    const pageId = resolved.currentPageId;

    void trackEvent({
      organizationId: orgId,
      eventName: 'page_viewed',
      funnelId,
      pageId,
      properties: { funnel_slug: resolved.funnelSlug, page_slug: resolved.pageSlug },
      source: 'client',
    });

    const isFirstPage =
      resolved.siblingPages.length > 0 && resolved.siblingPages[0]?.id === pageId;
    if (isFirstPage) {
      void trackEvent({
        organizationId: orgId,
        eventName: 'funnel_started',
        funnelId,
        pageId,
        properties: { funnel_slug: resolved.funnelSlug },
        source: 'client',
      });
    }
  }, [status, allowDraftPreview, resolved]);

  const locale = resolved?.locale ?? 'es';
  const t = getDictionary(locale);

  const handleButtonClick = (elementId: string, action: ButtonAction | undefined) => {
    if (!resolved) return;

    if (
      !allowDraftPreview &&
      resolved.source === 'published_snapshot' &&
      resolved.funnel &&
      elementId !== 'form'
    ) {
      void trackEvent({
        organizationId: resolved.funnel.organization_id,
        eventName: 'button_clicked',
        funnelId: resolved.funnel.id,
        pageId: resolved.currentPageId,
        elementId,
        properties: { action_type: action?.type ?? 'none' },
        source: 'client',
      });
    }

    if (!action) return;
    const modeQuery = allowDraftPreview ? '?mode=draft' : '';
    if (action.type === 'next_page' && resolved.siblingPages.length > 0 && resolved.currentPageId) {
      const idx = resolved.siblingPages.findIndex((p) => p.id === resolved.currentPageId);
      const next =
        idx >= 0 && idx + 1 < resolved.siblingPages.length
          ? resolved.siblingPages[idx + 1]
          : null;
      if (next) {
        router.push(`/preview/${resolved.funnelSlug}/${next.slug}${modeQuery}`);
      }
    } else if (action.type === 'specific_page' && action.page_id) {
      const target = resolved.siblingPages.find((p) => p.id === action.page_id);
      if (target) {
        router.push(`/preview/${resolved.funnelSlug}/${target.slug}${modeQuery}`);
      }
    }
  };

  const handlePopupOpen = (elementId: string, popupId: string) => {
    setActivePopupId(popupId);
    if (!allowDraftPreview && resolved?.source === 'published_snapshot' && resolved.funnel) {
      void trackEvent({
        organizationId: resolved.funnel.organization_id,
        eventName: 'popup_opened',
        funnelId: resolved.funnel.id,
        pageId: resolved.currentPageId,
        elementId,
        properties: { popup_id: popupId },
        source: 'client',
      });
    }
  };

  const handleCountdownExpire = (elementId: string, action: string, target: string) => {
    if (!allowDraftPreview && resolved?.source === 'published_snapshot' && resolved.funnel) {
      void trackEvent({
        organizationId: resolved.funnel.organization_id,
        eventName: 'countdown_expired',
        funnelId: resolved.funnel.id,
        pageId: resolved.currentPageId,
        elementId,
        properties: { action, target },
        source: 'client',
      });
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

  // Public route strictly refuses to leak unpublished drafts
  if (resolved.source === 'not_published' || !resolved.document) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white text-[#0D0D0D] px-6 text-center">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
          {t.builder.b4.publicView.notPublishedTitle}
        </h1>
        <p className="text-[14px] text-[#5D5D5D] max-w-md">
          {t.builder.b4.publicView.notPublishedBody}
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
            href={`/preview/${resolved.funnelSlug}/${resolved.pageSlug}?mode=draft`}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] bg-[#181818] text-white text-[13px] font-medium hover:opacity-90 transition-opacity"
          >
            <Eye className="h-4 w-4" strokeWidth={1.5} />
            <span>{t.builder.b4.publicView.openDraftAction}</span>
          </Link>
        </div>
      </div>
    );
  }

  const activePopup = activePopupId
    ? resolved.popupResources.find((p) => p.id === activePopupId) ?? null
    : null;

  const badgeText =
    resolved.source === 'draft_preview'
      ? t.builder.b4.publicView.draftPreviewBadge
      : resolved.source === 'published_snapshot'
        ? t.builder.b4.publicView.publishedBadge
        : t.builder.b21.publicView.previewBadge;

  return (
    <div className="min-h-screen bg-white relative" style={{ colorScheme: 'light' }}>
      <PageRenderer
        document={resolved.document}
        settings={resolved.settings}
        device="desktop"
        locale={resolved.locale}
        funnelId={resolved.funnel?.id}
        pageId={resolved.currentPageId}
        formMode={allowDraftPreview ? 'preview' : 'live'}
        refs={resolved.refs}
        labels={t.builder.b21.rendererLabels}
        onButtonClick={handleButtonClick}
        onPopupOpen={handlePopupOpen}
        onCountdownExpire={handleCountdownExpire}
        onRequestNextPage={() => handleButtonClick('form', { type: 'next_page' })}
      />

      <PopupRuntimeModal
        open={activePopupId !== null}
        locale={resolved.locale}
        resource={activePopup}
        refs={resolved.refs}
        funnelId={resolved.funnel?.id}
        onButtonClick={(elId, action) => {
          setActivePopupId(null);
          handleButtonClick(elId, action);
        }}
        onClose={() => setActivePopupId(null)}
      />

      {!allowDraftPreview && resolved.source === 'published_snapshot' && resolved.funnel && (
        <ConsentBanner
          organizationId={resolved.funnel.organization_id}
          locale={resolved.locale}
        />
      )}

      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full bg-[#181818]/90 text-white px-3 py-1.5 text-[12px] shadow-md backdrop-blur">
        <span className="hidden sm:inline opacity-85">{badgeText}</span>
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
