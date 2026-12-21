'use client';

import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import type { FormType, PlanEntitlement } from '@/types/database';
import { FORM_TYPES, canUseAdvancedForms, isFormTypeAdvanced } from '@/domain/forms';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CreateFormModalProps {
  open: boolean;
  entitlements: PlanEntitlement[];
  onClose: () => void;
  onCreate: (input: { name: string; formType: FormType; locale: 'es' | 'en' }) => Promise<string | null>;
  onGoToPlans: () => void;
}

export function CreateFormModal({
  open,
  entitlements,
  onClose,
  onCreate,
  onGoToPlans,
}: CreateFormModalProps) {
  const { t, locale: appLocale } = useApp();
  const [name, setName] = useState('');
  const [formType, setFormType] = useState<FormType>('basic');
  const [formLocale, setFormLocale] = useState<'es' | 'en'>(appLocale);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const advancedUnlocked = canUseAdvancedForms(entitlements);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t.forms.createModal.nameRequired);
      return;
    }
    if (isFormTypeAdvanced(formType) && !advancedUnlocked) {
      setError(t.forms.createModal.advancedError);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const errMsg = await onCreate({
        name: name.trim(),
        formType,
        locale: formLocale,
      });
      if (errMsg) {
        setError(errMsg);
      } else {
        setName('');
        setFormType('basic');
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-[18px] font-semibold text-text-primary">
              {t.forms.createModal.title}
            </h2>
            <p className="text-[13px] text-text-secondary">{t.forms.createModal.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-[var(--radius-control)] hover:bg-state-hover text-text-secondary cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[12.5px] font-semibold text-text-primary">
              {t.forms.createModal.nameLabel}
            </label>
            <input
              type="text"
              value={name}
              placeholder={t.forms.createModal.namePlaceholder}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13.5px] text-text-primary focus:outline-none focus:border-border-strong"
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[12.5px] font-semibold text-text-primary">
              {t.forms.createModal.typeLabel}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FORM_TYPES.map((type) => {
                const locked = isFormTypeAdvanced(type) && !advancedUnlocked;
                const selected = formType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      if (!locked) {
                        setFormType(type);
                        setError(null);
                      }
                    }}
                    className={cn(
                      'rounded-[var(--radius-card)] border p-3 text-left flex flex-col gap-1 transition-colors',
                      locked
                        ? 'border-border-subtle bg-surface-inset/50 opacity-75 cursor-not-allowed'
                        : selected
                          ? 'border-border-strong bg-state-hover cursor-pointer'
                          : 'border-border-subtle bg-surface-panel hover:bg-state-hover cursor-pointer',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-text-primary">
                        {t.forms.types[type]}
                      </span>
                      {locked && (
                        <Lock className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.75} />
                      )}
                    </div>
                    <span className="text-[11.5px] text-text-secondary leading-snug">
                      {t.forms.typeDescriptions[type]}
                    </span>
                    {locked && (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 mt-0.5">
                        {t.forms.advancedLocked}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {!advancedUnlocked && (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToPlans();
                  }}
                  className="text-[12px] font-semibold text-text-secondary underline underline-offset-2 hover:text-text-primary cursor-pointer"
                >
                  {t.forms.upgradePlan}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[12.5px] font-semibold text-text-primary">
              {t.forms.createModal.localeLabel}
            </label>
            <select
              value={formLocale}
              onChange={(e) => setFormLocale(e.target.value === 'en' ? 'en' : 'es')}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
            >
              <option value="es">Español (ES)</option>
              <option value="en">English (EN)</option>
            </select>
          </div>

          {error && (
            <p className="text-[12.5px] font-medium text-danger bg-danger/8 border border-danger/20 rounded-[var(--radius-control)] px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>
              {t.common.cancel}
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={busy}>
              {t.forms.createModal.createAction}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
