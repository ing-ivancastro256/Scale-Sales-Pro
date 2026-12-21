'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Layers, X } from 'lucide-react';
import type { Funnel, FunnelPage, LibraryResource } from '@/types/database';
import { parseFunnelTemplateContent } from '@/domain/builder/library';
import { createFunnelFromTemplate, loadLibrarySnapshot } from '@/services/library';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

interface CreateFunnelModalProps {
  open: boolean;
  organizationId: string;
  userId: string;
  locale: 'es' | 'en';
  onCreated: (funnel: Funnel, pages: FunnelPage[]) => Promise<void> | void;
  onGoToPlans?: () => void;
  onClose: () => void;
}

function CreateFunnelModalBody({
  organizationId,
  userId,
  locale,
  onCreated,
  onGoToPlans,
  onClose,
}: Omit<CreateFunnelModalProps, 'open'>) {
  const { t, activeEntitlements, pushToast } = useApp();
  const [templates, setTemplates] = useState<LibraryResource[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [funnelName, setFunnelName] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPlanLink, setShowPlanLink] = useState(false);

  useEffect(() => {
    let active = true;
    loadLibrarySnapshot(organizationId, userId, locale)
      .then((snap) => {
        if (!active) return;
        const funnelTemplates = snap.resources.filter(
          (r) => r.resource_type === 'funnel_template',
        );
        setTemplates(funnelTemplates);
        const first = funnelTemplates[0];
        if (first) {
          setSelectedTemplateId(first.id);
          const pages = parseFunnelTemplateContent(first);
          setSelectedKeys(new Set(pages.map((p) => p.key)));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId, userId, locale]);

  const activeTemplate = useMemo(
    () => templates.find((item) => item.id === selectedTemplateId) ?? templates[0] ?? null,
    [templates, selectedTemplateId],
  );

  const templatePages = useMemo(
    () => (activeTemplate ? parseFunnelTemplateContent(activeTemplate) : []),
    [activeTemplate],
  );

  const handleTemplateSelect = (tpl: LibraryResource) => {
    setSelectedTemplateId(tpl.id);
    const pages = parseFunnelTemplateContent(tpl);
    setSelectedKeys(new Set(pages.map((p) => p.key)));
    setErrorMsg(null);
  };

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setErrorMsg(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTemplate) return;
    setErrorMsg(null);
    setShowPlanLink(false);
    setCreating(true);
    try {
      const result = await createFunnelFromTemplate({
        organizationId,
        name: funnelName,
        locale,
        templateResource: activeTemplate,
        selectedPageKeys: Array.from(selectedKeys),
        entitlements: activeEntitlements,
      });

      if (!result.ok) {
        if (result.error === 'invalid_name') {
          setErrorMsg(t.builder.b3.funnelWizard.nameRequired);
        } else if (result.error === 'no_pages') {
          setErrorMsg(t.builder.b3.funnelWizard.noPagesError);
        } else if (result.error === 'funnel_limit' && result.limitInfo) {
          setErrorMsg(
            formatMessage(t.builder.b3.funnelWizard.funnelLimitError, {
              used: result.limitInfo.used,
              limit: result.limitInfo.limit,
            }),
          );
          setShowPlanLink(true);
        } else if (result.error === 'page_limit' && result.limitInfo) {
          setErrorMsg(
            formatMessage(t.builder.b3.funnelWizard.pageLimitError, {
              used: result.limitInfo.used,
              requested: result.limitInfo.requested,
              limit: result.limitInfo.limit,
            }),
          );
          setShowPlanLink(true);
        }
        return;
      }

      if (result.funnel && result.pages) {
        pushToast(
          formatMessage(t.builder.b3.funnelWizard.createdToast, {
            name: result.funnel.name,
            count: result.pages.length,
          }),
          'success',
        );
        await onCreated(result.funnel, result.pages);
        onClose();
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label={t.builder.b3.funnelWizard.title}
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleCreate(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] rounded-[var(--radius-panel)] surface-elevated-panel overflow-hidden flex flex-col"
      >
        <div className="px-5 py-4 border-b border-border-subtle flex items-start justify-between gap-3 shrink-0">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[18px] font-semibold text-text-primary leading-snug">
              {t.builder.b3.funnelWizard.title}
            </h2>
            <p className="text-[12px] text-text-secondary">
              {t.builder.b3.funnelWizard.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="h-8 w-8 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-semibold text-text-primary">
              {t.builder.b3.funnelWizard.nameLabel}
            </label>
            <input
              type="text"
              autoFocus
              value={funnelName}
              onChange={(e) => {
                setFunnelName(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={t.builder.b3.funnelWizard.namePlaceholder}
              className="h-9 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[12px] font-semibold text-text-primary">
              {t.builder.b3.funnelWizard.templateLabel}
            </span>
            {loading ? (
              <div className="h-24 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {templates.map((tpl) => {
                  const isActive = activeTemplate?.id === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleTemplateSelect(tpl)}
                      className={cn(
                        'p-3 rounded-[var(--radius-card)] border text-left flex flex-col gap-1.5 transition-colors cursor-pointer',
                        isActive
                          ? 'border-[var(--color-accent)] bg-surface-panel'
                          : 'border-border-subtle bg-surface-card hover:border-border-strong',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Layers className="h-4 w-4 text-text-primary shrink-0" strokeWidth={1.5} />
                        {isActive && (
                          <span className="h-4 w-4 rounded-full bg-[var(--color-accent)] text-[var(--color-accent-contrast)] inline-flex items-center justify-center">
                            <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                          </span>
                        )}
                      </div>
                      <span className="text-[13px] font-semibold text-text-primary leading-tight">
                        {tpl.name}
                      </span>
                      {tpl.description && (
                        <span className="text-[11px] text-text-secondary line-clamp-2 leading-snug">
                          {tpl.description}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {templatePages.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-text-primary">
                  {t.builder.b3.funnelWizard.pagesLabel}{' '}
                  <span className="text-text-muted font-normal">
                    (
                    {formatMessage(t.builder.b3.funnelWizard.pagesSelectedCount, {
                      count: selectedKeys.size,
                      total: templatePages.length,
                    })}
                    )
                  </span>
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedKeys(new Set(templatePages.map((p) => p.key)))}
                    className="font-medium text-text-secondary hover:text-text-primary underline cursor-pointer"
                  >
                    {t.builder.b3.funnelWizard.selectAll}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedKeys(new Set())}
                    className="font-medium text-text-secondary hover:text-text-primary underline cursor-pointer"
                  >
                    {t.builder.b3.funnelWizard.selectNone}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {templatePages.map((pg) => {
                  const checked = selectedKeys.has(pg.key);
                  return (
                    <label
                      key={pg.key}
                      className={cn(
                        'flex items-start gap-2.5 p-2.5 rounded-[var(--radius-control)] border cursor-pointer transition-colors',
                        checked
                          ? 'border-border-strong bg-surface-panel'
                          : 'border-border-subtle bg-surface-card hover:bg-state-hover',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleKey(pg.key)}
                        className="mt-0.5 h-4 w-4 accent-[var(--color-accent)] shrink-0"
                      />
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[13px] font-medium text-text-primary leading-tight">
                          {pg.name}
                        </span>
                        {pg.description && (
                          <span className="text-[11px] text-text-secondary leading-snug">
                            {pg.description}
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <p className="text-[11px] text-text-muted rounded-[6px] bg-surface-panel px-3 py-2">
            {t.builder.b3.funnelWizard.independentNote}
          </p>

          {errorMsg && (
            <div className="rounded-[6px] bg-[var(--danger-bg)] px-3 py-2.5 text-[12px] text-danger flex flex-wrap items-center justify-between gap-2">
              <span>{errorMsg}</span>
              {showPlanLink && onGoToPlans && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onClose();
                    onGoToPlans();
                  }}
                >
                  {t.builder.b3.funnelWizard.goToPlans}
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-border-subtle flex items-center justify-end gap-2 shrink-0">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={creating}>
            {t.common.cancel}
          </Button>
          <Button type="submit" size="sm" loading={creating} disabled={creating || loading}>
            {t.builder.b3.funnelWizard.createButton}
          </Button>
        </div>
      </form>
    </div>
  );
}

/**
 * Asistente para crear un embudo desde una plantilla `funnel_template`,
 * permitiendo elegir qué páginas incluir mediante casillas (Anexo C §15 #17)
 * y respetando los límites reales de `plan_entitlements`.
 */
export function CreateFunnelModal({ open, ...rest }: CreateFunnelModalProps) {
  if (!open) return null;
  return <CreateFunnelModalBody {...rest} />;
}
