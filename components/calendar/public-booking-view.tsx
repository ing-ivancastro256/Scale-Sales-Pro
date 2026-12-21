'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import {
  resolvePublicBookingBySlug,
  type ResolvedPublicBooking,
} from '@/services/calendar';
import { getDictionary } from '@/i18n';
import { BookingWidget } from './booking-widget';
import { ConsentBanner } from '@/components/tracking/consent-banner';

export function PublicBookingView({ slug }: { slug: string }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'inactive' | 'not_found'>('loading');
  const [resolved, setResolved] = useState<ResolvedPublicBooking | null>(null);

  useEffect(() => {
    let active = true;
    resolvePublicBookingBySlug(slug)
      .then((res) => {
        if (!active) return;
        setResolved(res);
        setStatus(res.status);
      })
      .catch(() => {
        if (!active) return;
        setStatus('not_found');
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const locale = resolved?.appointmentType?.locale ?? 'es';
  const t = getDictionary(locale);

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] text-[#5D5D5D] text-sm">
        {t.common.loading}
      </div>
    );
  }

  if (status === 'not_found' || !resolved?.appointmentType) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#FAFAFA] text-[#0D0D0D] px-6 text-center">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
          {t.calendar.booking.notFoundTitle}
        </h1>
        <p className="text-[14px] text-[#5D5D5D] max-w-md">{t.calendar.booking.notFoundBody}</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] border border-[#DFDFDF] bg-white text-[13px] font-medium text-[#0D0D0D] hover:bg-[#F3F3F3] transition-colors mt-2"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          <span>{t.calendar.booking.backToPanel}</span>
        </Link>
      </div>
    );
  }

  if (status === 'inactive') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#FAFAFA] text-[#0D0D0D] px-6 text-center">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
          {t.calendar.booking.inactiveTitle}
        </h1>
        <p className="text-[14px] text-[#5D5D5D] max-w-md">{t.calendar.booking.inactiveBody}</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] border border-[#DFDFDF] bg-white text-[13px] font-medium text-[#0D0D0D] hover:bg-[#F3F3F3] transition-colors mt-2"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          <span>{t.calendar.booking.backToPanel}</span>
        </Link>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#FAFAFA] py-10 px-4 flex flex-col items-center justify-center"
      style={{ colorScheme: 'light' }}
    >
      <div className="w-full max-w-2xl">
        <BookingWidget
          appointmentType={resolved.appointmentType}
          rules={resolved.rules}
          blockedDates={resolved.blockedDates}
          appointments={resolved.appointments}
          mode="live"
        />
      </div>
      <ConsentBanner
        organizationId={resolved.appointmentType.organization_id}
        locale={locale}
      />
    </div>
  );
}
