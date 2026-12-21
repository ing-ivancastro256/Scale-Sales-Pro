'use client';

import React, { useEffect, useState } from 'react';
import { History, Loader2, RotateCcw, X } from 'lucide-react';
import type { PageVersion } from '@/types/database';
import { localRepositories } from '@/repositories/local';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

export interface VersionHistoryModalProps {
  open: boolean;
  organizationId: string;
  pageId: string;
  locale: 'es' | 'en';
  restoringId: string | null;
  onRestore: (version: PageVersion) => void | Promise<void>;
  onClose: () => void;
}

function formatVersionTimestamp(iso: string, locale: 'es' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function VersionHistoryBody({
  organizationId,
  pageId,
  locale,
  restoringId,
  onRestore,
  onClose,
}: Omit<VersionHistoryModalProps, 'open'>) {
  const { t } = useApp();
  const [versions, setVersions] = useState<PageVersion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !restoringId) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, restoringId]);

  useEffect(() => {
    let active = true;
    localRepositories.pageVersions
      .listByPage(organizationId, pageId)
      .then((list) => {
        if (!active) return;
        setVersions(list);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setVersions([]);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId, pageId]);

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="version-history-title"
      onClick={() => {
        if (!restoringId) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-surface-inset text-text-primary"
              aria-hidden="true"
            >
              <History className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <div className="flex flex-col gap-1">
              <h2
                id="version-history-title"
                className="text-[18px] font-semibold text-text-primary leading-snug"
              >
                {t.builder.b4.history.title}
              </h2>
              <p className="text-[12px] text-text-secondary leading-relaxed">
                {t.builder.b4.history.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={restoringId !== null}
            aria-label={t.common.close}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover disabled:opacity-40 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-1">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-[13px] text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
              <span>{t.common.loading}</span>
            </div>
          ) : versions.length === 0 ? (
            <div className="rounded-[var(--radius-control)] bg-surface-panel px-4 py-8 text-center text-[13px] text-text-muted">
              {t.builder.b4.history.empty}
            </div>
          ) : (
            versions.map((version, index) => {
              const isLatest = index === 0;
              const isRestoringThis = restoringId === version.id;
              return (
                <div
                  key={version.id}
                  className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-text-primary tabular-nums">
                        v{version.version_number}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-[var(--radius-pill)] px-2 py-0.5 text-[11px] font-medium',
                          version.source === 'publish' && 'bg-[var(--success-bg)] text-success',
                          version.source === 'manual' && 'bg-surface-inset text-text-primary',
                          version.source === 'autosave' && 'bg-surface-panel text-text-secondary',
                          version.source === 'restore' && 'bg-[var(--warning-bg)] warning-readable',
                        )}
                      >
                        {t.builder.b4.history.sources[version.source]}
                      </span>
                      {isLatest && (
                        <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-border-default px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                          {t.builder.b4.history.currentBadge}
                        </span>
                      )}
                      {version.label && (
                        <span className="text-[11px] text-text-muted">
                          {version.source === 'restore'
                            ? formatMessage(t.builder.b4.history.restoredFrom, {
                                label: version.label,
                              })
                            : version.label}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-text-muted tabular-nums">
                      {formatVersionTimestamp(version.created_at, locale)}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={isRestoringThis}
                    disabled={restoringId !== null}
                    onClick={() => void onRestore(version)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>{t.builder.b4.history.restoreAction}</span>
                  </Button>
                </div>
              );
            })
          )}
        </div>

        <p className="text-[11px] text-text-muted leading-relaxed rounded-[6px] bg-surface-panel px-3 py-2">
          {t.builder.b4.history.retentionNote}
        </p>

        <div className="flex items-center justify-end">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={restoringId !== null}
          >
            {t.common.close}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function VersionHistoryModal({ open, ...rest }: VersionHistoryModalProps) {
  if (!open) return null;
  return <VersionHistoryBody key={`${rest.organizationId}:${rest.pageId}`} {...rest} />;
}
