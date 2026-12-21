'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  Globe,
  GripVertical,
  Image as ImageIcon,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Minus,
  MousePointerClick,
  Palette,
  Phone,
  Plus,
  QrCode,
  Rocket,
  Save,
  Share2,
  Sparkles,
  Trash2,
  Type,
  Upload,
  User,
  Video,
} from 'lucide-react';
import type {
  CardBlockType,
  CardLink,
  Funnel,
  FunnelPage,
  JsonObject,
  TrackingEvent,
  VirtualCard,
} from '@/types/database';
import {
  CARD_BLOCK_TYPES,
  CARD_FONT_OPTIONS,
  CARD_THEME_PRESETS,
  canRemoveCardBadge,
  computeCardMetrics,
  enforceCardBadgeRule,
  normalizeCardTheme,
  reorderCardLinks,
  reorderCardLinksByIds,
  sanitizeCardImageSource,
  type CardAlignMode,
  type CardButtonStyle,
  type CardSpacingMode,
  type CardThemeSettings,
} from '@/domain/virtual-card';
import {
  createCardBlock,
  deleteCardBlock,
  duplicateCardBlock,
  generateCardQrDataUrl,
  loadOrCreateOrgVirtualCard,
  persistCardLinkOrder,
  readLocalImageFileAsDataUrl,
  saveVirtualCard,
  setVirtualCardPublished,
  updateCardBlock,
} from '@/services/virtual-card';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CardRenderer } from './card-renderer';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

type EditorTab = 'profile' | 'blocks' | 'style' | 'qrSeo';

interface VirtualCardEditorProps {
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  trackingEvents: TrackingEvent[];
  onDataChanged: () => Promise<void>;
  onGoToPlans: () => void;
}

function BlockTypeIcon({
  type,
  className,
  strokeWidth = 1.6,
}: {
  type: CardBlockType;
  className?: string;
  strokeWidth?: number;
}) {
  switch (type) {
    case 'funnel':
      return <Filter className={className} strokeWidth={strokeWidth} />;
    case 'whatsapp':
      return <MessageCircle className={className} strokeWidth={strokeWidth} />;
    case 'cta':
      return <Sparkles className={className} strokeWidth={strokeWidth} />;
    case 'social':
      return <Share2 className={className} strokeWidth={strokeWidth} />;
    case 'web':
      return <Globe className={className} strokeWidth={strokeWidth} />;
    case 'email':
      return <Mail className={className} strokeWidth={strokeWidth} />;
    case 'phone':
      return <Phone className={className} strokeWidth={strokeWidth} />;
    case 'video':
      return <Video className={className} strokeWidth={strokeWidth} />;
    case 'promo_text':
      return <Type className={className} strokeWidth={strokeWidth} />;
    case 'separator':
      return <Minus className={className} strokeWidth={strokeWidth} />;
    default:
      return <Link2 className={className} strokeWidth={strokeWidth} />;
  }
}

interface ColorControlProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
}

function ColorControl({ label, value, onChange }: ColorControlProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-text-secondary">{label}</span>
      <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2 py-1.5">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#181818'}
          onChange={(e) => onChange(e.target.value)}
          className="h-6 w-6 rounded-[4px] border border-border-subtle bg-transparent cursor-pointer shrink-0 p-0"
          aria-label={label}
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent text-[12.5px] font-mono text-text-primary focus:outline-none min-w-0"
        />
      </div>
    </div>
  );
}

interface ReorderableBlockRowProps {
  block: CardLink;
  index: number;
  total: number;
  clicksCount: number;
  expanded: boolean;
  funnels: Funnel[];
  busy: boolean;
  onToggleExpand: () => void;
  onMove: (direction: 'up' | 'down') => void;
  onToggleVisible: () => void;
  onDuplicate: () => void;
  onRequestDelete: () => void;
  onChangeBlock: (patch: Partial<CardLink>) => void;
  onChangeConfig: (patch: Record<string, unknown>) => void;
}

function ReorderableBlockRow({
  block,
  index,
  total,
  clicksCount,
  expanded,
  funnels,
  busy,
  onToggleExpand,
  onMove,
  onToggleVisible,
  onDuplicate,
  onRequestDelete,
  onChangeBlock,
  onChangeConfig,
}: ReorderableBlockRowProps) {
  const { t } = useApp();
  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    transform,
    isDragging,
  } = useDraggable({ id: block.id });
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: block.id });

  const combinedRef = (node: HTMLDivElement | null) => {
    setDragRef(node);
    setDropRef(node);
  };

  const style: React.CSSProperties = transform
    ? { transform: CSS.Translate.toString(transform) }
    : {};

  const config = (block.config ?? {}) as Record<string, unknown>;
  const customBg = typeof config.button_bg === 'string' ? config.button_bg : '';
  const customText = typeof config.button_text === 'string' ? config.button_text : '';
  const description = typeof config.description === 'string' ? config.description : '';
  const waMessage = typeof config.message === 'string' ? config.message : '';
  const isInteractiveBlock =
    block.block_type !== 'separator' &&
    block.block_type !== 'promo_text' &&
    block.block_type !== 'video';

  return (
    <div
      ref={combinedRef}
      style={style}
      className={cn(
        'rounded-[var(--radius-card)] border bg-surface-card transition-colors overflow-hidden',
        isOver && !isDragging ? 'border-border-strong bg-state-hover' : 'border-border-subtle',
        isDragging && 'opacity-70 shadow-lg z-20',
        !block.is_visible && 'opacity-65',
      )}
    >
      <div className="p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={t.card.actions.dragHandle}
            title={t.card.actions.dragHandle}
            className="h-7 w-6 rounded-[6px] inline-flex items-center justify-center text-text-muted hover:text-text-primary hover:bg-state-hover cursor-grab active:cursor-grabbing shrink-0"
          >
            <GripVertical className="h-4 w-4" strokeWidth={1.6} />
          </button>

          <span className="h-8 w-8 rounded-[8px] bg-surface-inset text-text-secondary inline-flex items-center justify-center shrink-0">
            <BlockTypeIcon type={block.block_type} className="h-4 w-4" strokeWidth={1.6} />
          </span>

          <button
            type="button"
            onClick={onToggleExpand}
            className="flex flex-col items-start min-w-0 text-left cursor-pointer"
          >
            <span className="text-[13.5px] font-semibold text-text-primary truncate max-w-[180px] sm:max-w-[260px]">
              {block.label || t.card.blocks.types[block.block_type]}
            </span>
            <span className="flex items-center gap-2 text-[11.5px] text-text-muted">
              <span>{t.card.blocks.types[block.block_type]}</span>
              {isInteractiveBlock && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <MousePointerClick className="h-3 w-3" strokeWidth={1.6} />
                    {formatMessage(t.card.metrics.blockClicks, { count: clicksCount })}
                  </span>
                </>
              )}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={busy || index === 0}
            onClick={() => onMove('up')}
            aria-label={t.card.actions.moveUp}
            title={t.card.actions.moveUp}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            disabled={busy || index === total - 1}
            onClick={() => onMove('down')}
            aria-label={t.card.actions.moveDown}
            title={t.card.actions.moveDown}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onToggleVisible}
            aria-label={block.is_visible ? t.card.actions.hide : t.card.actions.show}
            title={block.is_visible ? t.card.actions.hide : t.card.actions.show}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
          >
            {block.is_visible ? (
              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
            ) : (
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onDuplicate}
            aria-label={t.card.actions.duplicate}
            title={t.card.actions.duplicate}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onRequestDelete}
            aria-label={t.card.actions.delete}
            title={t.card.actions.delete}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-danger hover:bg-danger/10 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={expanded ? t.common.close : t.common.edit}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-border-subtle bg-surface-panel/60 p-3.5 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-text-secondary">
              {block.block_type === 'separator'
                ? t.card.blocks.fields.separatorLabel
                : t.card.blocks.fields.label}
            </label>
            <input
              type="text"
              value={block.label}
              onChange={(e) => onChangeBlock({ label: e.target.value })}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
            />
          </div>

          {block.block_type === 'funnel' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium text-text-secondary">
                {t.card.blocks.fields.funnelSelect}
              </label>
              <select
                value={block.funnel_id ?? ''}
                onChange={(e) =>
                  onChangeBlock({ funnel_id: e.target.value || null })
                }
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
              >
                <option value="">{t.card.blocks.fields.noFunnelOption}</option>
                {funnels.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {block.block_type === 'whatsapp' && (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-text-secondary">
                  {t.card.blocks.fields.whatsappNumber}
                </label>
                <input
                  type="text"
                  value={block.url ?? ''}
                  placeholder={t.card.blocks.fields.whatsappPlaceholder}
                  onChange={(e) => onChangeBlock({ url: e.target.value })}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-text-secondary">
                  {t.card.blocks.fields.whatsappMessage}
                </label>
                <input
                  type="text"
                  value={waMessage}
                  onChange={(e) => onChangeConfig({ message: e.target.value })}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                />
              </div>
            </>
          )}

          {(block.block_type === 'link' ||
            block.block_type === 'web' ||
            block.block_type === 'social' ||
            block.block_type === 'cta') && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium text-text-secondary">
                {t.card.blocks.fields.url}
              </label>
              <input
                type="url"
                value={block.url ?? ''}
                placeholder="https://..."
                onChange={(e) => onChangeBlock({ url: e.target.value })}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
              />
            </div>
          )}

          {block.block_type === 'email' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium text-text-secondary">
                {t.card.blocks.fields.url}
              </label>
              <input
                type="email"
                value={block.url ?? ''}
                placeholder={t.card.blocks.fields.emailPlaceholder}
                onChange={(e) => onChangeBlock({ url: e.target.value })}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
              />
            </div>
          )}

          {block.block_type === 'phone' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium text-text-secondary">
                {t.card.blocks.fields.url}
              </label>
              <input
                type="tel"
                value={block.url ?? ''}
                placeholder={t.card.blocks.fields.phonePlaceholder}
                onChange={(e) => onChangeBlock({ url: e.target.value })}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
              />
            </div>
          )}

          {block.block_type === 'video' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium text-text-secondary">
                {t.card.blocks.fields.url}
              </label>
              <input
                type="url"
                value={block.url ?? ''}
                placeholder={t.card.blocks.fields.videoPlaceholder}
                onChange={(e) => onChangeBlock({ url: e.target.value })}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
              />
            </div>
          )}

          {block.block_type !== 'separator' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium text-text-secondary">
                {t.card.blocks.fields.description}
              </label>
              <textarea
                rows={block.block_type === 'promo_text' ? 3 : 2}
                value={description}
                onChange={(e) => onChangeConfig({ description: e.target.value })}
                className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 py-2 text-[13px] text-text-primary focus:outline-none focus:border-border-strong resize-y"
              />
            </div>
          )}

          {isInteractiveBlock && (
            <div className="pt-2 border-t border-border-subtle flex flex-col gap-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorControl
                  label={t.card.blocks.fields.customButtonBg}
                  value={customBg || '#181818'}
                  onChange={(val) => onChangeConfig({ button_bg: val })}
                />
                <ColorControl
                  label={t.card.blocks.fields.customButtonText}
                  value={customText || '#FFFFFF'}
                  onChange={(val) => onChangeConfig({ button_text: val })}
                />
              </div>
              {(customBg || customText) && (
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig({ button_bg: undefined, button_text: undefined })
                    }
                    className="text-[12px] font-medium text-text-secondary underline underline-offset-2 hover:text-text-primary cursor-pointer"
                  >
                    {t.card.blocks.fields.clearCustomColor}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function VirtualCardEditor({
  funnels,
  funnelPages,
  trackingEvents,
  onDataChanged,
  onGoToPlans,
}: VirtualCardEditorProps) {
  const { session, t, locale, activeEntitlements, pushToast } = useApp();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [busyBlocks, setBusyBlocks] = useState(false);
  const [tab, setTab] = useState<EditorTab>('profile');

  const [card, setCard] = useState<VirtualCard | null>(null);
  const [links, setLinks] = useState<CardLink[]>([]);
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(null);
  const [dirtyBlockIds, setDirtyBlockIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<CardLink | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const ogInputRef = useRef<HTMLInputElement | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const orgId = session?.organization.id ?? '';
  const defaultTitle = session?.user.full_name || session?.organization.name || 'SSP';

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const currentOrigin = window.location.origin;
      Promise.resolve().then(() => setOrigin(currentOrigin));
    }
  }, []);

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    loadOrCreateOrgVirtualCard(orgId, defaultTitle, locale)
      .then((res) => {
        if (!active) return;
        setCard(res.card);
        setLinks(res.links);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orgId, defaultTitle, locale]);

  const theme = useMemo(
    () => normalizeCardTheme(card?.theme_settings),
    [card?.theme_settings],
  );

  const publicPath = card ? `/card/${card.slug}` : '/card/mi-tarjeta';
  const publicUrl = origin ? `${origin}${publicPath}` : publicPath;
  const draftPath = `${publicPath}?mode=draft`;

  const badgeCanBeRemoved = useMemo(
    () => canRemoveCardBadge(activeEntitlements),
    [activeEntitlements],
  );
  const effectiveShowBadge = useMemo(
    () => enforceCardBadgeRule(card?.show_badge ?? true, activeEntitlements),
    [card?.show_badge, activeEntitlements],
  );

  const metrics = useMemo(
    () =>
      card
        ? computeCardMetrics(card.id, trackingEvents)
        : { viewsCount: 0, clicksCount: 0, clicksByBlockId: {} },
    [card, trackingEvents],
  );

  useEffect(() => {
    if (!card || tab !== 'qrSeo') return;
    let active = true;
    const qrTarget = origin ? `${origin}/card/${card.slug}` : `/card/${card.slug}`;
    generateCardQrDataUrl(qrTarget, { dark: '#0D0D0D', light: '#FFFFFF' })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [card, tab, origin]);

  const updateCard = (patch: Partial<VirtualCard>) => {
    setCard((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const updateTheme = (patch: Partial<CardThemeSettings>) => {
    setCard((prev) => {
      if (!prev) return prev;
      const nextTheme: CardThemeSettings = {
        ...normalizeCardTheme(prev.theme_settings),
        ...patch,
      };
      return {
        ...prev,
        theme_settings: nextTheme as unknown as JsonObject,
      };
    });
  };

  const persistDirtyBlocks = async (currentLinks: CardLink[], ids: string[]) => {
    if (ids.length === 0) return;
    const uniqueIds = new Set(ids);
    for (const item of currentLinks) {
      if (uniqueIds.has(item.id)) {
        await updateCardBlock(item);
      }
    }
    setDirtyBlockIds([]);
  };

  const handleSave = async () => {
    if (!card || saving) return;
    setSaving(true);
    try {
      await persistDirtyBlocks(links, dirtyBlockIds);
      const saved = await saveVirtualCard(card, activeEntitlements);
      setCard(saved);
      await onDataChanged();
      pushToast(t.card.toasts.saved, 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!card || publishing) return;
    const nextPublish = card.status !== 'published';
    setPublishing(true);
    try {
      await persistDirtyBlocks(links, dirtyBlockIds);
      const updated = await setVirtualCardPublished(card, nextPublish, activeEntitlements);
      setCard(updated);
      await onDataChanged();
      pushToast(
        nextPublish ? t.card.toasts.published : t.card.toasts.unpublished,
        'success',
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!card) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      pushToast(t.card.toasts.copied, 'success');
    } catch {
      pushToast(publicUrl, 'neutral');
    }
  };

  const handleImageUpload = async (
    file: File | undefined,
    field: 'avatar_path' | 'cover_path' | 'og_image_path',
  ) => {
    if (!file) return;
    const res = await readLocalImageFileAsDataUrl(file);
    if (!res.ok) {
      const msg =
        res.reason === 'invalid_type'
          ? t.card.toasts.imageInvalidType
          : res.reason === 'too_large'
            ? t.card.toasts.imageTooLarge
            : t.card.toasts.imageReadError;
      pushToast(msg, 'warning');
      return;
    }
    updateCard({ [field]: res.dataUrl });
  };

  const handleAddBlock = async (blockType: CardBlockType) => {
    if (!card || busyBlocks) return;
    setBusyBlocks(true);
    try {
      const created = await createCardBlock({
        card,
        blockType,
        label: t.card.blocks.defaultLabels[blockType],
        position: links.length,
        funnelId: blockType === 'funnel' ? (funnels[0]?.id ?? null) : null,
      });
      setLinks((prev) => [...prev, created]);
      setExpandedBlockId(created.id);
      await onDataChanged();
      pushToast(t.card.toasts.blockAdded, 'success');
    } finally {
      setBusyBlocks(false);
    }
  };

  const handleBlockChange = (blockId: string, patch: Partial<CardLink>) => {
    setLinks((prev) =>
      prev.map((item) => (item.id === blockId ? { ...item, ...patch } : item)),
    );
    setDirtyBlockIds((prev) => (prev.includes(blockId) ? prev : [...prev, blockId]));
  };

  const handleBlockConfigChange = (
    blockId: string,
    patch: Record<string, unknown>,
  ) => {
    setLinks((prev) =>
      prev.map((item) => {
        if (item.id !== blockId) return item;
        const nextConfig: Record<string, unknown> = { ...(item.config ?? {}) };
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined) {
            delete nextConfig[k];
          } else {
            nextConfig[k] = v;
          }
        }
        return { ...item, config: nextConfig as JsonObject };
      }),
    );
    setDirtyBlockIds((prev) => (prev.includes(blockId) ? prev : [...prev, blockId]));
  };

  const handleMoveBlock = async (blockId: string, direction: 'up' | 'down') => {
    if (busyBlocks) return;
    const next = reorderCardLinks(links, blockId, direction);
    setBusyBlocks(true);
    try {
      setLinks(next);
      await persistCardLinkOrder(next);
      await onDataChanged();
      pushToast(t.card.toasts.blockReordered, 'success');
    } finally {
      setBusyBlocks(false);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || busyBlocks) return;
    const ids = links.map((l) => l.id);
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    const reorderedIds = [...ids];
    const [moved] = reorderedIds.splice(oldIndex, 1);
    reorderedIds.splice(newIndex, 0, moved);
    const next = reorderCardLinksByIds(links, reorderedIds);

    setBusyBlocks(true);
    try {
      setLinks(next);
      await persistCardLinkOrder(next);
      await onDataChanged();
      pushToast(t.card.toasts.blockReordered, 'success');
    } finally {
      setBusyBlocks(false);
    }
  };

  const handleToggleVisible = async (block: CardLink) => {
    if (busyBlocks) return;
    const updated: CardLink = { ...block, is_visible: !block.is_visible };
    setBusyBlocks(true);
    try {
      setLinks((prev) => prev.map((i) => (i.id === block.id ? updated : i)));
      await updateCardBlock(updated);
      await onDataChanged();
    } finally {
      setBusyBlocks(false);
    }
  };

  const handleDuplicateBlock = async (block: CardLink) => {
    if (busyBlocks) return;
    setBusyBlocks(true);
    try {
      const next = await duplicateCardBlock(block, links, t.card.actions.copySuffix);
      setLinks(next);
      await onDataChanged();
      pushToast(t.card.toasts.blockAdded, 'success');
    } finally {
      setBusyBlocks(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !card || busyBlocks) return;
    setBusyBlocks(true);
    try {
      const next = await deleteCardBlock(card.organization_id, deleteTarget.id, links);
      setLinks(next);
      setDirtyBlockIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      if (expandedBlockId === deleteTarget.id) setExpandedBlockId(null);
      setDeleteTarget(null);
      await onDataChanged();
      pushToast(t.card.toasts.blockDeleted, 'success');
    } finally {
      setBusyBlocks(false);
    }
  };

  if (loading || !card) {
    return (
      <div className="flex flex-col gap-4">
        <div className="h-24 rounded-[var(--radius-panel)] bg-surface-panel animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-6">
          <div className="h-[520px] rounded-[var(--radius-panel)] bg-surface-panel animate-pulse" />
          <div className="h-[620px] rounded-[var(--radius-panel)] bg-surface-panel animate-pulse" />
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: EditorTab; label: string; icon: typeof User }> = [
    { id: 'profile', label: t.card.tabs.profile, icon: User },
    { id: 'blocks', label: t.card.tabs.blocks, icon: Link2 },
    { id: 'style', label: t.card.tabs.style, icon: Palette },
    { id: 'qrSeo', label: t.card.tabs.qrSeo, icon: QrCode },
  ];

  const isPublished = card.status === 'published';
  const avatarPreview = sanitizeCardImageSource(card.avatar_path);
  const coverPreview = sanitizeCardImageSource(card.cover_path);
  const ogPreview = sanitizeCardImageSource(card.og_image_path) ?? coverPreview;

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset px-2.5 py-1 text-[11.5px] font-semibold text-text-secondary">
              {t.card.badge}
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-[var(--radius-control)] px-2.5 py-1 text-[11.5px] font-semibold',
                isPublished
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'bg-surface-inset text-text-secondary',
              )}
            >
              {isPublished ? t.card.statuses.published : t.card.statuses.draft}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary tabular-nums">
              <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
              {formatMessage(t.card.metrics.views, { count: metrics.viewsCount })}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary tabular-nums">
              <MousePointerClick className="h-3.5 w-3.5" strokeWidth={1.6} />
              {formatMessage(t.card.metrics.clicks, { count: metrics.clicksCount })}
            </span>
          </div>

          <h1 className="text-[24px] font-semibold tracking-tight text-text-primary">
            {t.card.title}
          </h1>
          <p className="text-[13.5px] text-text-secondary max-w-[68ch]">
            {t.card.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={handleCopyUrl}>
            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.card.actions.copyUrl}
          </Button>
          <Link
            href={draftPath}
            className="h-9 px-3.5 rounded-[var(--radius-control)] surface-ring text-[13px] font-semibold text-text-primary hover:bg-state-hover inline-flex items-center gap-1.5"
          >
            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.card.actions.openDraft}
          </Link>
          {isPublished && (
            <Link
              href={publicPath}
              className="h-9 px-3.5 rounded-[var(--radius-control)] surface-ring text-[13px] font-semibold text-text-primary hover:bg-state-hover inline-flex items-center gap-1.5"
            >
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
              {t.card.actions.openPublic}
            </Link>
          )}
          <Button
            variant="secondary"
            size="sm"
            loading={saving}
            onClick={handleSave}
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            {saving ? t.card.actions.saving : t.card.actions.save}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={publishing}
            onClick={handleTogglePublish}
          >
            <Rocket className="h-3.5 w-3.5" strokeWidth={1.75} />
            {isPublished ? t.card.actions.unpublish : t.card.actions.publish}
          </Button>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-6 items-start">
        {/* Left Editor Panel */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Segmented Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-[var(--radius-card)] bg-surface-panel p-1.5 border border-border-subtle">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'flex-1 min-w-[100px] h-9 px-3 rounded-[var(--radius-control)] inline-flex items-center justify-center gap-2 text-[13px] font-semibold transition-colors cursor-pointer',
                    active
                      ? 'bg-surface-card text-text-primary shadow-sm border border-border-subtle'
                      : 'text-text-secondary hover:text-text-primary hover:bg-state-hover',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.65} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-[var(--radius-panel)] border border-border-subtle bg-surface-card p-5 flex flex-col gap-5">
            {/* TAB: PROFILE */}
            {tab === 'profile' && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Avatar */}
                  <div className="flex flex-col gap-2">
                    <label className="text-[12.5px] font-semibold text-text-primary">
                      {t.card.profile.avatarLabel}
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="h-14 w-14 rounded-full bg-surface-inset border border-border-subtle overflow-hidden flex items-center justify-center shrink-0">
                        {avatarPreview ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatarPreview}
                            alt={card.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-5 w-5 text-text-muted" strokeWidth={1.5} />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => {
                            void handleImageUpload(e.target.files?.[0], 'avatar_path');
                            e.target.value = '';
                          }}
                        />
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => avatarInputRef.current?.click()}
                        >
                          <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {t.card.actions.uploadImage}
                        </Button>
                        {card.avatar_path && (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => updateCard({ avatar_path: null })}
                          >
                            {t.card.actions.removeImage}
                          </Button>
                        )}
                      </div>
                    </div>
                    <input
                      type="url"
                      value={card.avatar_path?.startsWith('data:') ? '' : (card.avatar_path ?? '')}
                      placeholder={t.card.profile.imageUrlPlaceholder}
                      onChange={(e) => updateCard({ avatar_path: e.target.value || null })}
                      className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[12.5px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>

                  {/* Cover */}
                  <div className="flex flex-col gap-2">
                    <label className="text-[12.5px] font-semibold text-text-primary">
                      {t.card.profile.coverLabel}
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="h-14 w-24 rounded-[var(--radius-control)] bg-surface-inset border border-border-subtle overflow-hidden flex items-center justify-center shrink-0">
                        {coverPreview ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={coverPreview}
                            alt={card.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-5 w-5 text-text-muted" strokeWidth={1.5} />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={coverInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => {
                            void handleImageUpload(e.target.files?.[0], 'cover_path');
                            e.target.value = '';
                          }}
                        />
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => coverInputRef.current?.click()}
                        >
                          <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {t.card.actions.uploadImage}
                        </Button>
                        {card.cover_path && (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => updateCard({ cover_path: null })}
                          >
                            {t.card.actions.removeImage}
                          </Button>
                        )}
                      </div>
                    </div>
                    <input
                      type="url"
                      value={card.cover_path?.startsWith('data:') ? '' : (card.cover_path ?? '')}
                      placeholder={t.card.profile.imageUrlPlaceholder}
                      onChange={(e) => updateCard({ cover_path: e.target.value || null })}
                      className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[12.5px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[12.5px] font-semibold text-text-primary">
                      {t.card.profile.titleLabel}
                    </label>
                    <input
                      type="text"
                      value={card.title}
                      placeholder={t.card.profile.titlePlaceholder}
                      onChange={(e) => updateCard({ title: e.target.value })}
                      className="h-10 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13.5px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[12.5px] font-semibold text-text-primary">
                      {t.card.profile.subtitleLabel}
                    </label>
                    <input
                      type="text"
                      value={card.subtitle ?? ''}
                      placeholder={t.card.profile.subtitlePlaceholder}
                      onChange={(e) => updateCard({ subtitle: e.target.value })}
                      className="h-10 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13.5px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[12.5px] font-semibold text-text-primary">
                    {t.card.profile.bioLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={card.bio ?? ''}
                    placeholder={t.card.profile.bioPlaceholder}
                    onChange={(e) => updateCard({ bio: e.target.value })}
                    className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 py-2 text-[13.5px] text-text-primary focus:outline-none focus:border-border-strong resize-y"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[12.5px] font-semibold text-text-primary">
                    {t.card.profile.slugLabel}
                  </label>
                  <div className="flex items-center rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel overflow-hidden">
                    <span className="px-3 text-[13px] text-text-muted bg-surface-inset h-10 inline-flex items-center border-r border-border-subtle shrink-0">
                      /card/
                    </span>
                    <input
                      type="text"
                      value={card.slug}
                      onChange={(e) => updateCard({ slug: e.target.value })}
                      className="w-full h-10 bg-transparent px-3 text-[13.5px] font-mono text-text-primary focus:outline-none"
                    />
                  </div>
                  <p className="text-[12px] text-text-muted">{t.card.profile.slugHint}</p>
                </div>

                <div className="rounded-[var(--radius-card)] bg-surface-panel p-3.5 border border-border-subtle flex flex-col gap-1.5 text-[12px] text-text-secondary">
                  <p>{t.card.profile.storageNote}</p>
                  <p>{t.card.profile.domainNote}</p>
                </div>
              </>
            )}

            {/* TAB: BLOCKS */}
            {tab === 'blocks' && (
              <>
                <div className="flex flex-col gap-2">
                  <span className="text-[12.5px] font-semibold text-text-primary">
                    {t.card.actions.addBlock}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {CARD_BLOCK_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        disabled={busyBlocks}
                        onClick={() => void handleAddBlock(type)}
                        className="h-9 px-2.5 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel hover:bg-state-hover hover:border-border-strong inline-flex items-center gap-1.5 text-[12px] font-medium text-text-primary transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.75} />
                        <BlockTypeIcon type={type} className="h-3.5 w-3.5 text-text-secondary shrink-0" strokeWidth={1.65} />
                        <span className="truncate">{t.card.blocks.types[type]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-border-subtle pt-4 flex flex-col gap-2.5">
                  {links.length === 0 ? (
                    <div className="rounded-[var(--radius-card)] border border-dashed border-border-subtle bg-surface-panel p-8 text-center flex flex-col gap-1">
                      <p className="text-[14px] font-semibold text-text-primary">
                        {t.card.blocks.emptyTitle}
                      </p>
                      <p className="text-[12.5px] text-text-secondary">
                        {t.card.blocks.emptyBody}
                      </p>
                    </div>
                  ) : (
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={(e) => void handleDragEnd(e)}
                    >
                      <div className="flex flex-col gap-2.5">
                        {links.map((block, index) => (
                          <ReorderableBlockRow
                            key={block.id}
                            block={block}
                            index={index}
                            total={links.length}
                            clicksCount={metrics.clicksByBlockId[block.id] ?? 0}
                            expanded={expandedBlockId === block.id}
                            funnels={funnels}
                            busy={busyBlocks}
                            onToggleExpand={() =>
                              setExpandedBlockId((prev) =>
                                prev === block.id ? null : block.id,
                              )
                            }
                            onMove={(dir) => void handleMoveBlock(block.id, dir)}
                            onToggleVisible={() => void handleToggleVisible(block)}
                            onDuplicate={() => void handleDuplicateBlock(block)}
                            onRequestDelete={() => setDeleteTarget(block)}
                            onChangeBlock={(patch) => handleBlockChange(block.id, patch)}
                            onChangeConfig={(patch) => handleBlockConfigChange(block.id, patch)}
                          />
                        ))}
                      </div>
                    </DndContext>
                  )}
                </div>
              </>
            )}

            {/* TAB: STYLE */}
            {tab === 'style' && (
              <>
                {/* Presets */}
                <div className="flex flex-col gap-2.5">
                  <span className="text-[12.5px] font-semibold text-text-primary">
                    {t.card.style.presetsTitle}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {CARD_THEME_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateTheme(preset.settings)}
                        className="rounded-[var(--radius-card)] border border-border-subtle p-2.5 text-left flex flex-col gap-2 hover:border-border-strong transition-colors cursor-pointer bg-surface-panel"
                      >
                        <div
                          className="h-12 w-full rounded-[6px] border border-black/10 p-2 flex flex-col justify-between"
                          style={{ backgroundColor: preset.settings.background }}
                        >
                          <div
                            className="h-2 w-10 rounded-full"
                            style={{ backgroundColor: preset.settings.text }}
                          />
                          <div
                            className="h-3.5 w-full"
                            style={{
                              backgroundColor: preset.settings.button_bg,
                              borderRadius:
                                (preset.settings.button_radius ?? 8) >= 999
                                  ? '999px'
                                  : `${Math.min(preset.settings.button_radius ?? 8, 8)}px`,
                            }}
                          />
                        </div>
                        <span className="text-[12px] font-medium text-text-primary truncate">
                          {t.card.style.presets[preset.id]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Colors */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-border-subtle">
                  <ColorControl
                    label={t.card.style.background}
                    value={theme.background}
                    onChange={(v) => updateTheme({ background: v })}
                  />
                  <ColorControl
                    label={t.card.style.surface}
                    value={theme.surface}
                    onChange={(v) => updateTheme({ surface: v })}
                  />
                  <ColorControl
                    label={t.card.style.text}
                    value={theme.text}
                    onChange={(v) => updateTheme({ text: v })}
                  />
                  <ColorControl
                    label={t.card.style.textSecondary}
                    value={theme.text_secondary}
                    onChange={(v) => updateTheme({ text_secondary: v })}
                  />
                  <ColorControl
                    label={t.card.style.buttonBg}
                    value={theme.button_bg}
                    onChange={(v) => updateTheme({ button_bg: v })}
                  />
                  <ColorControl
                    label={t.card.style.buttonText}
                    value={theme.button_text}
                    onChange={(v) => updateTheme({ button_text: v })}
                  />
                </div>

                {/* Button Style & Radius */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border-subtle">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-text-secondary">
                      {t.card.style.buttonStyle}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 rounded-[var(--radius-control)] bg-surface-panel p-1 border border-border-subtle">
                      {(['solid', 'outline', 'soft'] as CardButtonStyle[]).map((styleOption) => (
                        <button
                          key={styleOption}
                          type="button"
                          onClick={() => updateTheme({ button_style: styleOption })}
                          className={cn(
                            'h-8 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors',
                            theme.button_style === styleOption
                              ? 'bg-surface-card text-text-primary shadow-sm border border-border-subtle'
                              : 'text-text-secondary hover:text-text-primary',
                          )}
                        >
                          {t.card.style.buttonStyles[styleOption]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium text-text-secondary">
                        {t.card.style.buttonRadius}
                      </span>
                      <span className="text-[12px] font-mono text-text-muted tabular-nums">
                        {theme.button_radius >= 999 ? 'Pill' : `${theme.button_radius} px`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 h-10">
                      <input
                        type="range"
                        min={0}
                        max={32}
                        value={theme.button_radius >= 999 ? 32 : theme.button_radius}
                        onChange={(e) =>
                          updateTheme({ button_radius: Number(e.target.value) })
                        }
                        className="flex-1 accent-[var(--color-accent)]"
                      />
                      <button
                        type="button"
                        onClick={() => updateTheme({ button_radius: 999 })}
                        className={cn(
                          'h-8 px-2.5 rounded-[6px] text-[11.5px] font-semibold border cursor-pointer',
                          theme.button_radius >= 999
                            ? 'bg-accent text-text-inverse border-transparent'
                            : 'bg-surface-panel text-text-secondary border-border-subtle hover:text-text-primary',
                        )}
                      >
                        Pill
                      </button>
                    </div>
                  </div>
                </div>

                {/* Font, Align, Spacing */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-border-subtle">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[12px] font-medium text-text-secondary">
                      {t.card.style.fontFamily}
                    </label>
                    <select
                      value={theme.font_family}
                      onChange={(e) => updateTheme({ font_family: e.target.value })}
                      className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                    >
                      {CARD_FONT_OPTIONS.map((font) => (
                        <option key={font} value={font}>
                          {font}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-text-secondary">
                      {t.card.style.align}
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 rounded-[var(--radius-control)] bg-surface-panel p-1 border border-border-subtle">
                      {(['center', 'left'] as CardAlignMode[]).map((align) => (
                        <button
                          key={align}
                          type="button"
                          onClick={() => updateTheme({ align })}
                          className={cn(
                            'h-7 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors',
                            theme.align === align
                              ? 'bg-surface-card text-text-primary shadow-sm border border-border-subtle'
                              : 'text-text-secondary hover:text-text-primary',
                          )}
                        >
                          {t.card.style.aligns[align]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-text-secondary">
                      {t.card.style.spacing}
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-[var(--radius-control)] bg-surface-panel p-1 border border-border-subtle">
                      {(['compact', 'normal', 'relaxed'] as CardSpacingMode[]).map((spacing) => (
                        <button
                          key={spacing}
                          type="button"
                          onClick={() => updateTheme({ spacing })}
                          className={cn(
                            'h-7 rounded-[6px] text-[11.5px] font-semibold cursor-pointer transition-colors',
                            theme.spacing === spacing
                              ? 'bg-surface-card text-text-primary shadow-sm border border-border-subtle'
                              : 'text-text-secondary hover:text-text-primary',
                          )}
                        >
                          {t.card.style.spacings[spacing]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Mandatory Badge Control */}
                <div className="pt-3 border-t border-border-subtle flex flex-col gap-2.5">
                  <span className="text-[12.5px] font-semibold text-text-primary">
                    {t.card.style.badgeTitle}
                  </span>
                  <label
                    className={cn(
                      'flex items-start gap-3 rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel p-3.5',
                      badgeCanBeRemoved ? 'cursor-pointer' : 'cursor-not-allowed opacity-90',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={effectiveShowBadge}
                      disabled={!badgeCanBeRemoved}
                      onChange={(e) => updateCard({ show_badge: e.target.checked })}
                      className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]"
                    />
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="text-[13px] font-medium text-text-primary flex items-center gap-1.5">
                        {!badgeCanBeRemoved && (
                          <Lock className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.75} />
                        )}
                        {t.card.style.badgeToggle}
                      </span>
                      {!badgeCanBeRemoved && (
                        <div className="flex flex-wrap items-center gap-2 text-[12px] text-amber-700 dark:text-amber-300">
                          <span>{t.card.style.badgeLockedFree}</span>
                          <button
                            type="button"
                            onClick={onGoToPlans}
                            className="font-semibold underline underline-offset-2 cursor-pointer"
                          >
                            {t.card.style.upgradePlan}
                          </button>
                        </div>
                      )}
                    </div>
                  </label>
                </div>
              </>
            )}

            {/* TAB: QR & SEO */}
            {tab === 'qrSeo' && (
              <>
                <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
                  <div className="h-40 w-40 rounded-[var(--radius-card)] border border-border-subtle bg-white p-2 flex items-center justify-center shrink-0">
                    {qrDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrDataUrl}
                        alt={card.slug}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <QrCode className="h-10 w-10 text-neutral-300" strokeWidth={1.5} />
                    )}
                  </div>
                  <div className="flex flex-col gap-2.5 min-w-0">
                    <h2 className="text-[15px] font-semibold text-text-primary">
                      {t.card.qrSeo.qrTitle}
                    </h2>
                    <p className="text-[13px] text-text-secondary leading-relaxed">
                      {t.card.qrSeo.qrSubtitle}
                    </p>
                    <p className="text-[12px] font-mono text-text-muted truncate">
                      {publicUrl}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {qrDataUrl && (
                        <a
                          href={qrDataUrl}
                          download={`qr-${card.slug}.png`}
                          onClick={() => pushToast(t.card.toasts.qrDownloaded, 'success')}
                          className="h-9 px-3.5 rounded-[var(--radius-control)] bg-accent text-text-inverse text-[13px] font-semibold inline-flex items-center gap-2 hover:opacity-90"
                        >
                          <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {t.card.actions.downloadQr}
                        </a>
                      )}
                      <Button variant="secondary" size="sm" onClick={handleCopyUrl}>
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.card.actions.copyUrl}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="border-t border-border-subtle pt-5 flex flex-col gap-4">
                  <h2 className="text-[15px] font-semibold text-text-primary">
                    {t.card.qrSeo.seoTitle}
                  </h2>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[12.5px] font-semibold text-text-primary">
                      {t.card.qrSeo.seoTitleLabel}
                    </label>
                    <input
                      type="text"
                      value={card.seo_title ?? ''}
                      placeholder={card.title}
                      onChange={(e) => updateCard({ seo_title: e.target.value || null })}
                      className="h-10 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13.5px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[12.5px] font-semibold text-text-primary">
                      {t.card.qrSeo.seoDescriptionLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={card.seo_description ?? ''}
                      placeholder={card.bio ?? ''}
                      onChange={(e) => updateCard({ seo_description: e.target.value || null })}
                      className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 py-2 text-[13.5px] text-text-primary focus:outline-none focus:border-border-strong resize-y"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-[12.5px] font-semibold text-text-primary">
                      {t.card.qrSeo.ogImageLabel}
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={ogInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => {
                          void handleImageUpload(e.target.files?.[0], 'og_image_path');
                          e.target.value = '';
                        }}
                      />
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => ogInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.card.actions.uploadImage}
                      </Button>
                      {card.og_image_path && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => updateCard({ og_image_path: null })}
                        >
                          {t.card.actions.removeImage}
                        </Button>
                      )}
                    </div>
                    <input
                      type="url"
                      value={card.og_image_path?.startsWith('data:') ? '' : (card.og_image_path ?? '')}
                      placeholder={t.card.profile.imageUrlPlaceholder}
                      onChange={(e) => updateCard({ og_image_path: e.target.value || null })}
                      className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[12.5px] text-text-primary focus:outline-none focus:border-border-strong"
                    />
                  </div>

                  {/* Social preview card */}
                  <div className="flex flex-col gap-1.5 pt-1">
                    <span className="text-[12px] font-medium text-text-secondary">
                      {t.card.qrSeo.socialPreviewLabel}
                    </span>
                    <div className="max-w-md rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel overflow-hidden">
                      {ogPreview && (
                        <div className="h-36 w-full bg-surface-inset overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ogPreview}
                            alt={card.seo_title || card.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-3.5 flex flex-col gap-1">
                        <span className="text-[11px] uppercase tracking-wider text-text-muted truncate">
                          {publicUrl}
                        </span>
                        <span className="text-[14px] font-semibold text-text-primary truncate">
                          {card.seo_title || card.title}
                        </span>
                        <span className="text-[12.5px] text-text-secondary line-clamp-2">
                          {card.seo_description || card.bio || card.subtitle}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <p className="text-[12px] text-text-muted px-1">{t.card.nextBlockNote}</p>
        </div>

        {/* Right Sticky Live Mobile Preview */}
        <div className="lg:sticky lg:top-20 flex flex-col items-center gap-3">
          <span className="text-[12px] font-semibold text-text-secondary">
            {t.card.actions.previewLabel}
          </span>
          <div className="w-full max-w-[375px] rounded-[34px] border-[6px] border-neutral-900 dark:border-neutral-700 bg-neutral-900 shadow-xl overflow-hidden flex flex-col">
            {/* Simulated phone bar */}
            <div className="h-9 px-4 bg-neutral-900 text-neutral-300 flex items-center justify-center">
              <div className="px-3 py-0.5 rounded-full bg-neutral-800 text-[10.5px] font-mono text-neutral-300 truncate max-w-[230px]">
                /card/{card.slug}
              </div>
            </div>
            <div className="h-[600px] overflow-y-auto bg-white">
              <CardRenderer
                card={card}
                links={links}
                funnels={funnels}
                funnelPages={funnelPages}
                showBadge={effectiveShowBadge}
                promoBadgeText={t.card.publicView.promoBadge}
                interactive={false}
              />
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.card.deleteConfirm.title}
        description={formatMessage(t.card.deleteConfirm.body, {
          label: deleteTarget?.label ?? '',
        })}
        confirmLabel={t.card.deleteConfirm.confirm}
        cancelLabel={t.common.cancel}
        destructive
        loading={busyBlocks}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
