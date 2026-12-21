'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Rocket, X } from 'lucide-react';
import type { PublishWarning } from '@/domain/builder/publishing';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';

export interface PublishConfirmModalProps {
  open: boolean;
  warnings: PublishWarning[];
  publishing: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

function PublishConfirmDialogBody({
  warnings,
  publishing,
  onConfirm,
  onCancel,
}: Omit<PublishConfirmModalProps, 'open'>) {
  const { t } = useApp();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !publishing) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel, publishing]);

  const hasWarnings = warnings.length > 0;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-dialog-title"
      onClick={() => {
        if (!publishing) onCancel();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-surface-inset text-text-primary"
              aria-hidden="true"
            >
              <Rocket className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <div className="flex flex-col gap-1">
              <h2
                id="publish-dialog-title"
                className="text-[18px] font-semibold text-text-primary leading-snug"
              >
                {t.builder.b4.publishDialog.title}
              </h2>
              <p className="text-[12px] text-text-secondary leading-relaxed">
                {t.builder.b4.publishDialog.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={publishing}
            aria-label={t.common.close}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover disabled:opacity-40 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {!hasWarnings ? (
          <div className="flex items-start gap-3 rounded-[var(--radius-control)] bg-[var(--success-bg)] px-4 py-3.5 text-success">
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" strokeWidth={1.75} />
            <div className="flex flex-col gap-0.5">
              <span className="text-[13px] font-semibold">
                {t.builder.b4.publishDialog.readyTitle}
              </span>
              <span className="text-[12px] opacity-90">
                {t.builder.b4.publishDialog.readyBody}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 rounded-[var(--radius-control)] bg-[var(--warning-bg)] px-4 py-3.5 warning-readable">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" strokeWidth={1.75} />
              <div className="flex flex-col gap-0.5">
                <span className="text-[13px] font-semibold">
                  {t.builder.b4.publishDialog.warningsTitle}
                </span>
                <span className="text-[12px] opacity-90">
                  {t.builder.b4.publishDialog.warningsSubtitle}
                </span>
              </div>
            </div>
            <ul className="ml-6 list-disc flex flex-col gap-1 text-[12px]">
              {warnings.map((warning, idx) => {
                const labelText =
                  warning.elementLabel?.trim() || t.builder.b4.publishDialog.unnamedButton;
                const template = t.builder.b4.publishDialog.warningLabels[warning.code];
                const message = formatMessage(template, { label: labelText });
                return (
                  <li key={`${warning.code}:${warning.elementId ?? idx}`} className="leading-snug">
                    {message}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onCancel}
            disabled={publishing}
          >
            {t.builder.b4.publishDialog.reviewFirst}
          </Button>
          <Button
            type="button"
            size="sm"
            loading={publishing}
            disabled={publishing}
            onClick={() => void onConfirm()}
          >
            <Rocket className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>
              {hasWarnings
                ? t.builder.b4.publishDialog.confirmAnyway
                : t.builder.b4.publishDialog.confirmPublish}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PublishConfirmModal({ open, ...rest }: PublishConfirmModalProps) {
  if (!open) return null;
  return <PublishConfirmDialogBody {...rest} />;
}
