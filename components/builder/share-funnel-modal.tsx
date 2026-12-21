'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  Power,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { FunnelShare } from '@/types/database';
import { isShareExpired } from '@/domain/builder/publishing';
import {
  createFunnelShare,
  deleteFunnelShare,
  listFunnelShares,
  toggleFunnelShareActive,
} from '@/services/funnel-share';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

export interface ShareFunnelModalProps {
  open: boolean;
  organizationId: string;
  funnelId: string;
  funnelName: string;
  onClose: () => void;
}

type ExpirationOption = 'none' | '7' | '30';

function ShareFunnelBody({
  organizationId,
  funnelId,
  funnelName,
  onClose,
}: Omit<ShareFunnelModalProps, 'open'>) {
  const { locale, t, pushToast } = useApp();
  const [shares, setShares] = useState<FunnelShare[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expiration, setExpiration] = useState<ExpirationOption>('none');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    listFunnelShares(organizationId, funnelId)
      .then((list) => {
        if (!active) return;
        setShares(list);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setShares([]);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId, funnelId]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const days = expiration === 'none' ? null : Number(expiration);
      const created = await createFunnelShare(organizationId, funnelId, days);
      setShares((prev) => [created, ...prev]);
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (token: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${origin}/share/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast(t.builder.b4.share.copiedToast, 'success');
    } catch {
      pushToast(url, 'neutral');
    }
  };

  const handleToggleActive = async (share: FunnelShare) => {
    setBusyId(share.id);
    try {
      const updated = await toggleFunnelShareActive(share, !share.is_active);
      setShares((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (share: FunnelShare) => {
    setBusyId(share.id);
    try {
      await deleteFunnelShare(organizationId, share.id);
      setShares((prev) => prev.filter((s) => s.id !== share.id));
    } finally {
      setBusyId(null);
    }
  };

  const formatExpiry = (iso: string | null) => {
    if (!iso) return t.builder.b4.share.noExpiration;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
      dateStyle: 'medium',
    }).format(date);
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-funnel-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-surface-inset text-text-primary"
              aria-hidden="true"
            >
              <Share2 className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <div className="flex flex-col gap-1">
              <h2
                id="share-funnel-title"
                className="text-[18px] font-semibold text-text-primary leading-snug"
              >
                {t.builder.b4.share.title}
                {funnelName ? ` · ${funnelName}` : ''}
              </h2>
              <p className="text-[12px] text-text-secondary leading-relaxed">
                {t.builder.b4.share.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Create new share link */}
        <div className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel p-3 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-[180px]">
            <label
              htmlFor="share-expiration-select"
              className="text-[11px] font-medium text-text-secondary"
            >
              {t.builder.b4.share.expirationLabel}
            </label>
            <select
              id="share-expiration-select"
              value={expiration}
              onChange={(e) => setExpiration(e.target.value as ExpirationOption)}
              className="h-8 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-2.5 text-[12px] text-text-primary focus:outline-none focus:border-border-strong"
            >
              <option value="none">{t.builder.b4.share.noExpiration}</option>
              <option value="7">{t.builder.b4.share.days7}</option>
              <option value="30">{t.builder.b4.share.days30}</option>
            </select>
          </div>
          <Button
            type="button"
            size="sm"
            loading={creating}
            disabled={creating}
            onClick={() => void handleCreate()}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>{t.builder.b4.share.createLink}</span>
          </Button>
        </div>

        {/* Existing share links */}
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-1">
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-[13px] text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
              <span>{t.common.loading}</span>
            </div>
          ) : shares.length === 0 ? (
            <div className="rounded-[var(--radius-control)] bg-surface-panel px-4 py-8 text-center text-[13px] text-text-muted">
              {t.builder.b4.share.empty}
            </div>
          ) : (
            shares.map((share) => {
              const expired = isShareExpired(share.expires_at);
              const isBusy = busyId === share.id;
              const sharePath = `/share/${share.token}`;
              const statusLabel = expired
                ? t.builder.b4.share.expiredLabel
                : share.is_active
                  ? t.builder.b4.share.activeLabel
                  : t.builder.b4.share.inactiveLabel;

              return (
                <div
                  key={share.id}
                  className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-card p-3 flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Link2 className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.6} />
                      <code className="text-[12px] font-medium text-text-primary truncate">
                        {sharePath}
                      </code>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-[var(--radius-pill)] px-2 py-0.5 text-[10px] font-semibold shrink-0',
                          expired && 'bg-[var(--danger-bg)] text-danger',
                          !expired && share.is_active && 'bg-[var(--success-bg)] text-success',
                          !expired && !share.is_active && 'bg-surface-inset text-text-secondary',
                        )}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-text-muted tabular-nums">
                      <span>{formatExpiry(share.expires_at)}</span>
                      <span>
                        {formatMessage(t.builder.b4.share.importsCount, {
                          count: share.import_count,
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleCopy(share.token)}
                    >
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.builder.b4.share.copyLink}</span>
                    </Button>
                    <Link
                      href={sharePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[var(--radius-control)] border border-border-default bg-transparent text-[12px] font-medium text-text-primary hover:bg-state-hover transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.builder.b4.share.openPreview}</span>
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleToggleActive(share)}
                    >
                      <Power className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>
                        {share.is_active
                          ? t.builder.b4.share.deactivate
                          : t.builder.b4.share.activate}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleDelete(share)}
                      className="text-danger hover:text-danger ml-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.builder.b4.share.deleteLink}</span>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Copy matrix summary (Anexo A §7) */}
        <div className="rounded-[var(--radius-control)] bg-surface-panel px-3.5 py-2.5 flex flex-col gap-1 text-[11px] leading-relaxed">
          <span className="font-semibold text-text-primary">
            {t.builder.b4.share.whatCopiesTitle}
          </span>
          <span className="text-text-secondary">
            + {t.builder.b4.share.copiesYes}
          </span>
          <span className="text-text-muted">
            − {t.builder.b4.share.copiesNo}
          </span>
        </div>

        <div className="flex items-center justify-end">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t.common.close}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ShareFunnelModal({ open, ...rest }: ShareFunnelModalProps) {
  if (!open) return null;
  return <ShareFunnelBody key={`${rest.organizationId}:${rest.funnelId}`} {...rest} />;
}
