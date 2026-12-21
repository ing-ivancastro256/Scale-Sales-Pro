'use client';

import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { localPrefsStore } from '@/lib/db/local-storage';
import { recordConsentDecision } from '@/services/tracking';
import { getDictionary, type LocaleCode } from '@/i18n';

interface ConsentBannerProps {
  organizationId: string;
  locale: LocaleCode;
}

export function ConsentBanner({ organizationId, locale }: ConsentBannerProps) {
  const [choice, setChoice] = useState<'unknown' | 'granted' | 'denied'>(() =>
    localPrefsStore.getConsentChoice(organizationId),
  );
  const [saving, setSaving] = useState(false);

  if (choice !== 'unknown') return null;

  const t = getDictionary(locale).tracking.consentBanner;

  const handleDecision = async (granted: boolean) => {
    setSaving(true);
    try {
      await recordConsentDecision({ organizationId, granted });
      setChoice(granted ? 'granted' : 'denied');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="region"
      aria-label={t.title}
      className="fixed bottom-4 left-4 z-50 w-[min(420px,calc(100vw-2rem))] rounded-[12px] border border-[#DFDFDF] bg-white p-4 shadow-lg text-[#0D0D0D] flex flex-col gap-3"
    >
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="h-4 w-4 text-[#0D0D0D] shrink-0 mt-0.5" strokeWidth={1.75} />
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[13px] font-semibold leading-snug">{t.title}</span>
          <p className="text-[12px] text-[#5D5D5D] leading-relaxed">{t.body}</p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleDecision(false)}
          className="h-8 px-3 rounded-[8px] border border-[#DFDFDF] bg-white text-[12px] font-semibold text-[#0D0D0D] hover:bg-[#F5F5F5] cursor-pointer disabled:opacity-60"
        >
          {t.decline}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleDecision(true)}
          className="h-8 px-3 rounded-[8px] bg-[#181818] text-[12px] font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-60"
        >
          {t.accept}
        </button>
      </div>
    </div>
  );
}
