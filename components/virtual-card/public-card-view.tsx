'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye } from 'lucide-react';
import type { CardLink } from '@/types/database';
import {
  recordCardTrackingEvent,
  resolvePublicCardBySlug,
  type ResolvedPublicCard,
} from '@/services/virtual-card';
import { normalizeCardTheme } from '@/domain/virtual-card';
import { getDictionary } from '@/i18n';
import { CardRenderer } from './card-renderer';
import { ConsentBanner } from '@/components/tracking/consent-banner';

interface PublicCardViewProps {
  slug: string;
  allowDraftPreview?: boolean;
}

export function PublicCardView({ slug, allowDraftPreview = false }: PublicCardViewProps) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'not_published' | 'not_found'>(
    'loading',
  );
  const [resolved, setResolved] = useState<ResolvedPublicCard | null>(null);
  const trackedCardRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    resolvePublicCardBySlug(slug, { allowDraftPreview })
      .then((data) => {
        if (!active) return;
        setResolved(data);
        setStatus(data.status);
      })
      .catch(() => {
        if (!active) return;
        setStatus('not_found');
      });
    return () => {
      active = false;
    };
  }, [slug, allowDraftPreview]);

  useEffect(() => {
    if (status !== 'ready' || !resolved?.card) return;
    const card = resolved.card;

    if (typeof document !== 'undefined') {
      document.title = card.seo_title || card.title || 'Scale Sales Pro';
    }

    // Avoid polluting metrics on draft preview or double-counting under React StrictMode
    if (allowDraftPreview || trackedCardRef.current === card.id) return;
    trackedCardRef.current = card.id;

    void recordCardTrackingEvent({
      organizationId: card.organization_id,
      cardId: card.id,
      eventName: 'card_viewed',
      url: typeof window !== 'undefined' ? window.location.href : `/card/${card.slug}`,
    });
  }, [status, resolved, allowDraftPreview]);

  const locale = resolved?.card?.locale ?? 'es';
  const t = getDictionary(locale);

  const handleBlockClick = (block: CardLink) => {
    if (!resolved?.card || allowDraftPreview) return;
    void recordCardTrackingEvent({
      organizationId: resolved.card.organization_id,
      cardId: resolved.card.id,
      eventName: 'card_link_clicked',
      elementId: block.id,
      url: block.url ?? (block.funnel_id ? `/funnel/${block.funnel_id}` : null),
    });
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-[#5D5D5D] text-sm">
        {t.common.loading}
      </div>
    );
  }

  if (status === 'not_found' || !resolved?.card) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white text-[#0D0D0D] px-6 text-center">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
          {t.card.publicView.notFoundTitle}
        </h1>
        <p className="text-[14px] text-[#5D5D5D] max-w-md">
          {t.card.publicView.notFoundBody}
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] border border-[#DFDFDF] text-[13px] font-medium text-[#0D0D0D] hover:bg-[#F3F3F3] transition-colors mt-2"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          <span>{t.card.publicView.backToPanel}</span>
        </Link>
      </div>
    );
  }

  if (status === 'not_published') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white text-[#0D0D0D] px-6 text-center">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
          {t.card.publicView.notPublishedTitle}
        </h1>
        <p className="text-[14px] text-[#5D5D5D] max-w-md">
          {t.card.publicView.notPublishedBody}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] border border-[#DFDFDF] text-[13px] font-medium text-[#0D0D0D] hover:bg-[#F3F3F3] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            <span>{t.card.publicView.backToPanel}</span>
          </Link>
          <Link
            href={`/card/${resolved.card.slug}?mode=draft`}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] bg-[#181818] text-white text-[13px] font-medium hover:opacity-90 transition-opacity"
          >
            <Eye className="h-4 w-4" strokeWidth={1.5} />
            <span>{t.card.publicView.openDraft}</span>
          </Link>
        </div>
      </div>
    );
  }

  const card = resolved.card;
  const theme = normalizeCardTheme(card.theme_settings);

  return (
    <div
      className="min-h-screen w-full flex flex-col"
      style={{ backgroundColor: theme.background }}
    >
      {allowDraftPreview && card.status !== 'published' && (
        <div className="sticky top-0 z-30 w-full bg-amber-50 border-b border-amber-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-amber-900">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.card.publicView.draftBadge}
          </span>
          <Link
            href="/"
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:opacity-80"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.card.publicView.backToPanel}
          </Link>
        </div>
      )}

      <CardRenderer
        card={card}
        links={resolved.links}
        funnels={resolved.funnels}
        funnelPages={resolved.funnelPages}
        showBadge={resolved.showBadge}
        promoBadgeText={t.card.publicView.promoBadge}
        interactive
        onBlockClick={handleBlockClick}
        className="flex-1"
      />
      {!allowDraftPreview && (
        <ConsentBanner organizationId={card.organization_id} locale={locale} />
      )}
    </div>
  );
}
