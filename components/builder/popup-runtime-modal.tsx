'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import type { LibraryResource } from '@/types/database';
import type { ButtonAction, DeviceMode, PageDocument, PageSettings } from '@/domain/builder/schema';
import {
  extractPageDocumentFromResource,
  getPopupMaxWidthPx,
  normalizePopupSettings,
  type PopupSettings,
} from '@/domain/builder/library';
import { createDefaultPageSettings } from '@/domain/builder/schema';
import { PageRenderer } from '@/renderer/page-renderer';
import type { RendererRefs } from '@/renderer/registry';
import { getDictionary } from '@/i18n';

interface PopupRuntimeModalProps {
  open: boolean;
  locale: 'es' | 'en';
  resource?: LibraryResource | null;
  documentOverride?: PageDocument | null;
  settingsOverride?: PopupSettings | null;
  refs?: RendererRefs;
  funnelId?: string;
  device?: DeviceMode;
  onButtonClick?: (elementId: string, action: ButtonAction | undefined) => void;
  onClose: () => void;
}

/**
 * Ejecutor/visor compartido de pop-ups (vista previa del editor, Biblioteca,
 * editor de pop-ups y ruta pública). Solo se abre desde un «Botón pop-up» o
 * una vista previa explícita. Respeta el aislamiento visual del cliente.
 */
export function PopupRuntimeModal({
  open,
  locale,
  resource,
  documentOverride,
  settingsOverride,
  refs,
  funnelId,
  device = 'desktop',
  onButtonClick,
  onClose,
}: PopupRuntimeModalProps) {
  const t = getDictionary(locale);
  const popupSettings = settingsOverride ?? normalizePopupSettings(resource?.popup_settings);
  const popupDoc = documentOverride ?? (resource ? extractPageDocumentFromResource(resource) : null);

  useEffect(() => {
    if (!open || !popupSettings.close_on_escape) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, popupSettings.close_on_escape, onClose]);

  if (!open) return null;

  const pageSettings: PageSettings =
    popupDoc?.settings ?? createDefaultPageSettings(resource?.name ?? 'Pop-up');
  const maxWidth = getPopupMaxWidthPx(popupSettings.size);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={resource?.name ?? t.builder.b3.popupEditor.title}
      style={{ backgroundColor: popupSettings.backdrop_color }}
      onClick={() => {
        if (popupSettings.close_on_backdrop) onClose();
      }}
    >
      <div
        className="relative w-full overflow-hidden shadow-2xl my-auto"
        style={{
          maxWidth: `${maxWidth}px`,
          borderRadius: `${popupSettings.border_radius}px`,
          backgroundColor: popupSettings.background_color,
          colorScheme: 'light',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {popupSettings.show_close_button && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t.builder.b3.popupRuntime.closeLabel}
            className="absolute top-3 right-3 z-20 h-8 w-8 rounded-full inline-flex items-center justify-center bg-black/5 hover:bg-black/10 text-[#0D0D0D] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}

        {!popupDoc ? (
          <div className="p-8 text-center flex flex-col gap-2">
            <h3 className="text-[18px] font-semibold text-[#0D0D0D]">
              {t.builder.b3.popupRuntime.missingTitle}
            </h3>
            <p className="text-[14px] text-[#5D5D5D]">
              {t.builder.b3.popupRuntime.missingBody}
            </p>
          </div>
        ) : popupDoc.sections.length === 0 ? (
          <div className="p-8 text-center text-[14px] text-[#5D5D5D]">
            {t.builder.b3.popupRuntime.emptyPopup}
          </div>
        ) : (
          <PageRenderer
            document={popupDoc}
            settings={pageSettings}
            device={device}
            locale={locale}
            funnelId={funnelId}
            refs={refs}
            labels={t.builder.b21.rendererLabels}
            onButtonClick={onButtonClick}
          />
        )}
      </div>
    </div>
  );
}
