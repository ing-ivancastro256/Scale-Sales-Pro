'use client';

import QRCode from 'qrcode';
import type {
  CardBlockType,
  CardLink,
  Funnel,
  FunnelPage,
  JsonObject,
  PlanEntitlement,
  TrackingEvent,
  VirtualCard,
} from '@/types/database';
import {
  DEFAULT_CARD_THEME,
  enforceCardBadgeRule,
  generateGlobalUniqueCardSlug,
  sortCardLinks,
} from '@/domain/virtual-card';
import { dbGetAll } from '@/lib/db/indexeddb';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';
import { ensureDatabaseSeeded } from '@/repositories/seed';
import { trackEvent } from './tracking';

export async function listAllVirtualCardsGlobal(): Promise<VirtualCard[]> {
  return dbGetAll('virtual_cards');
}

export async function loadOrCreateOrgVirtualCard(
  organizationId: string,
  defaultTitle: string,
  locale: 'es' | 'en',
): Promise<{ card: VirtualCard; links: CardLink[]; allCards: VirtualCard[] }> {
  const [orgCards, orgLinks, allCards] = await Promise.all([
    localRepositories.virtualCards.listByOrganization(organizationId),
    localRepositories.cardLinks.listByOrganization(organizationId),
    listAllVirtualCardsGlobal(),
  ]);

  let card = orgCards[0];
  if (!card) {
    const ts = nowUtc();
    const slug = generateGlobalUniqueCardSlug(defaultTitle || 'mi-tarjeta', allCards);
    card = {
      id: generateId(),
      organization_id: organizationId,
      slug,
      status: 'draft',
      title: defaultTitle || (locale === 'en' ? 'My Business Card' : 'Mi Tarjeta Virtual'),
      subtitle: '',
      bio: '',
      avatar_path: null,
      cover_path: null,
      theme_settings: { ...DEFAULT_CARD_THEME } as unknown as JsonObject,
      seo_title: defaultTitle || null,
      seo_description: null,
      og_image_path: null,
      show_badge: true,
      custom_domain_id: null,
      locale,
      published_at: null,
      created_at: ts,
      updated_at: ts,
    };
    await localRepositories.virtualCards.upsert(card);
    return { card, links: [], allCards: [...allCards, card] };
  }

  const cardLinks = sortCardLinks(orgLinks.filter((l) => l.card_id === card.id));
  return { card, links: cardLinks, allCards };
}

export async function saveVirtualCard(
  card: VirtualCard,
  entitlements: PlanEntitlement[],
): Promise<VirtualCard> {
  const allCards = await listAllVirtualCardsGlobal();
  const safeSlug = generateGlobalUniqueCardSlug(card.slug || card.title, allCards, card.id);
  const safeShowBadge = enforceCardBadgeRule(card.show_badge, entitlements);

  const updated: VirtualCard = {
    ...card,
    slug: safeSlug,
    show_badge: safeShowBadge,
    updated_at: nowUtc(),
  };
  return localRepositories.virtualCards.upsert(updated);
}

export async function setVirtualCardPublished(
  card: VirtualCard,
  publish: boolean,
  entitlements: PlanEntitlement[],
): Promise<VirtualCard> {
  const ts = nowUtc();
  const updated: VirtualCard = {
    ...card,
    status: publish ? 'published' : 'draft',
    published_at: publish ? card.published_at ?? ts : card.published_at,
    show_badge: enforceCardBadgeRule(card.show_badge, entitlements),
    updated_at: ts,
  };
  return saveVirtualCard(updated, entitlements);
}

export async function createCardBlock(params: {
  card: VirtualCard;
  blockType: CardBlockType;
  label: string;
  position: number;
  url?: string | null;
  funnelId?: string | null;
  config?: JsonObject;
}): Promise<CardLink> {
  const ts = nowUtc();
  const block: CardLink = {
    id: generateId(),
    organization_id: params.card.organization_id,
    card_id: params.card.id,
    block_type: params.blockType,
    label: params.label,
    url: params.url ?? null,
    funnel_id: params.funnelId ?? null,
    config: params.config ?? {},
    position: params.position,
    is_visible: true,
    created_at: ts,
    updated_at: ts,
  };
  return localRepositories.cardLinks.upsert(block);
}

export async function updateCardBlock(block: CardLink): Promise<CardLink> {
  return localRepositories.cardLinks.upsert({
    ...block,
    updated_at: nowUtc(),
  });
}

export async function duplicateCardBlock(
  block: CardLink,
  allLinks: CardLink[],
  copySuffix: string,
): Promise<CardLink[]> {
  const sorted = sortCardLinks(allLinks);
  const idx = sorted.findIndex((item) => item.id === block.id);
  const insertAt = idx >= 0 ? idx + 1 : sorted.length;
  const ts = nowUtc();

  const cloned: CardLink = {
    ...block,
    id: generateId(),
    label: block.block_type === 'separator' ? block.label : `${block.label} (${copySuffix})`,
    config: JSON.parse(JSON.stringify(block.config ?? {})) as JsonObject,
    position: insertAt,
    created_at: ts,
    updated_at: ts,
  };

  const next = [...sorted];
  next.splice(insertAt, 0, cloned);
  const persisted: CardLink[] = [];
  for (let i = 0; i < next.length; i += 1) {
    const row: CardLink = { ...next[i], position: i };
    if (row.id === cloned.id || next[i].position !== i) {
      await localRepositories.cardLinks.upsert(row);
    }
    persisted.push(row);
  }
  return persisted;
}

export async function deleteCardBlock(
  organizationId: string,
  blockId: string,
  allLinks: CardLink[],
): Promise<CardLink[]> {
  await localRepositories.cardLinks.delete(organizationId, blockId);
  const remaining = sortCardLinks(allLinks.filter((item) => item.id !== blockId));
  const persisted: CardLink[] = [];
  for (let i = 0; i < remaining.length; i += 1) {
    const row: CardLink = { ...remaining[i], position: i };
    if (remaining[i].position !== i) {
      await localRepositories.cardLinks.upsert(row);
    }
    persisted.push(row);
  }
  return persisted;
}

export async function persistCardLinkOrder(orderedLinks: CardLink[]): Promise<void> {
  const ts = nowUtc();
  for (let i = 0; i < orderedLinks.length; i += 1) {
    const item = orderedLinks[i];
    if (item.position !== i) {
      await localRepositories.cardLinks.upsert({
        ...item,
        position: i,
        updated_at: ts,
      });
    }
  }
}

export async function generateCardQrDataUrl(
  url: string,
  colors?: { dark?: string; light?: string },
): Promise<string> {
  return QRCode.toDataURL(url, {
    width: 512,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: colors?.dark ?? '#0D0D0D',
      light: colors?.light ?? '#FFFFFF',
    },
  });
}

export async function readLocalImageFileAsDataUrl(file: File): Promise<{
  ok: true;
  dataUrl: string;
} | {
  ok: false;
  reason: 'invalid_type' | 'too_large' | 'read_error';
}> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    return { ok: false, reason: 'invalid_type' };
  }
  const MAX_BYTES = 1.5 * 1024 * 1024;
  if (file.size > MAX_BYTES) {
    return { ok: false, reason: 'too_large' };
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve({ ok: true, dataUrl: reader.result });
      } else {
        resolve({ ok: false, reason: 'read_error' });
      }
    };
    reader.onerror = () => resolve({ ok: false, reason: 'read_error' });
    reader.readAsDataURL(file);
  });
}

export interface ResolvedPublicCard {
  status: 'ready' | 'not_published' | 'not_found';
  card?: VirtualCard;
  links: CardLink[];
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  showBadge: boolean;
}

export async function resolvePublicCardBySlug(
  slug: string,
  options?: { allowDraftPreview?: boolean },
): Promise<ResolvedPublicCard> {
  await ensureDatabaseSeeded();
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return { status: 'not_found', links: [], funnels: [], funnelPages: [], showBadge: true };

  const allCards = await listAllVirtualCardsGlobal();
  const card = allCards.find((c) => c.slug.trim().toLowerCase() === normalized);
  if (!card) return { status: 'not_found', links: [], funnels: [], funnelPages: [], showBadge: true };

  const [orgLinks, funnels, funnelPages, subscriptions, allPlans, allEntitlements] =
    await Promise.all([
      localRepositories.cardLinks.listByOrganization(card.organization_id),
      localRepositories.funnels.listByOrganization(card.organization_id),
      localRepositories.funnelPages.listByOrganization(card.organization_id),
      localRepositories.subscriptions.listByOrganization(card.organization_id),
      localRepositories.plans.listPlans(),
      localRepositories.plans.listAllEntitlements(),
    ]);

  const activeSub = subscriptions.find((s) => s.status === 'active');
  const activePlanId =
    activeSub?.plan_id ?? allPlans.find((p) => p.code === 'free')?.id ?? '';
  const orgEntitlements = allEntitlements.filter((e) => e.plan_id === activePlanId);
  const showBadge = enforceCardBadgeRule(card.show_badge, orgEntitlements);

  const visibleLinks = sortCardLinks(
    orgLinks.filter((l) => l.card_id === card.id && l.is_visible),
  );

  if (card.status !== 'published' && !options?.allowDraftPreview) {
    return {
      status: 'not_published',
      card,
      links: visibleLinks,
      funnels,
      funnelPages,
      showBadge,
    };
  }

  return {
    status: 'ready',
    card,
    links: visibleLinks,
    funnels,
    funnelPages,
    showBadge,
  };
}

export async function recordCardTrackingEvent(params: {
  organizationId: string;
  cardId: string;
  eventName: 'card_viewed' | 'card_link_clicked';
  elementId?: string | null;
  url?: string | null;
}): Promise<TrackingEvent> {
  return trackEvent({
    organizationId: params.organizationId,
    eventName: params.eventName,
    cardId: params.cardId,
    elementId: params.elementId ?? null,
    url: params.url ?? null,
    source: 'client',
    idempotencyKey:
      params.eventName === 'card_viewed'
        ? undefined
        : `card:${params.eventName}:${params.cardId}:${params.elementId ?? 'page'}:${generateId()}`,
  });
}
