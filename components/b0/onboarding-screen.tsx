'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/components/providers/app-providers';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { Field, SelectInput, TextInput } from '@/components/ui/field';
import { LocaleSwitcher, ThemeSwitcher } from '@/components/ui/theme-locale-controls';
import type { LocaleCode } from '@/i18n';

const TIMEZONES = [
  'America/Lima',
  'America/Mexico_City',
  'America/Bogota',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/New_York',
  'Europe/Madrid',
  'UTC',
];

const CURRENCIES = ['USD', 'MXN', 'COP', 'PEN', 'CLP', 'ARS', 'EUR'];

export function OnboardingScreen() {
  const { session, t, locale, completeOnboarding, pushToast } = useApp();
  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState(session?.user.full_name ?? '');
  const [organizationName, setOrganizationName] = useState(session?.organization.name ?? '');
  const [accountLocale, setAccountLocale] = useState<LocaleCode>(locale);
  const [timezone, setTimezone] = useState(session?.organization.default_timezone ?? 'America/Lima');
  const [currency, setCurrency] = useState(session?.organization.default_currency ?? 'USD');
  const [saving, setSaving] = useState(false);

  const handleFinish = async () => {
    setSaving(true);
    const ok = await completeOnboarding({
      fullName: fullName.trim() || session?.user.full_name || '',
      organizationName: organizationName.trim() || session?.organization.name || '',
      locale: accountLocale,
      timezone,
      currency,
    });
    setSaving(false);
    if (ok) {
      pushToast(t.common.saved, 'success');
    } else {
      pushToast(t.common.error, 'danger');
    }
  };

  return (
    <div className="min-h-screen bg-surface-panel flex flex-col">
      <header className="h-12 px-4 sm:px-6 bg-surface-header border-b border-border-subtle flex items-center justify-between gap-4">
        <BrandMark size="sm" />
        <div className="flex items-center gap-2 shrink-0">
          <LocaleSwitcher />
          <ThemeSwitcher />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="w-full max-w-[600px] surface-card rounded-[var(--radius-panel)] p-6 sm:p-8 flex flex-col gap-6"
        >
          {/* Minimal progress indicator */}
          <div className="flex items-center gap-3 text-[12px] font-semibold">
            <span className={step === 1 ? 'text-text-primary' : 'text-text-secondary'}>
              1. {t.onboarding.stepProfile}
            </span>
            <span className="text-border-strong" aria-hidden="true">/</span>
            <span className={step === 2 ? 'text-text-primary' : 'text-text-muted'}>
              2. {t.onboarding.stepReady}
            </span>
          </div>

          {step === 1 ? (
            <>
              <div className="flex flex-col gap-1">
                <h1 className="text-[28px] font-semibold tracking-tight text-text-primary leading-tight">
                  {t.onboarding.title}
                </h1>
                <p className="text-[14px] text-text-secondary">{t.onboarding.subtitle}</p>
              </div>

              <div className="flex flex-col gap-4">
                <Field label={t.auth.fullName} htmlFor="onb-name">
                  <TextInput
                    id="onb-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </Field>
                <Field label={t.auth.organizationName} htmlFor="onb-org">
                  <TextInput
                    id="onb-org"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label={t.locale.label} htmlFor="onb-locale">
                    <SelectInput
                      id="onb-locale"
                      value={accountLocale}
                      onChange={(e) => setAccountLocale(e.target.value as LocaleCode)}
                    >
                      <option value="es">{t.locale.es}</option>
                      <option value="en">{t.locale.en}</option>
                    </SelectInput>
                  </Field>
                  <Field label={t.auth.timezone} htmlFor="onb-tz">
                    <SelectInput
                      id="onb-tz"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                    >
                      {TIMEZONES.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                  <Field label={t.onboarding.currency} htmlFor="onb-currency">
                    <SelectInput
                      id="onb-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                    >
                      {CURRENCIES.map((cur) => (
                        <option key={cur} value={cur}>
                          {cur}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={() => setStep(2)}>
                  {t.common.continue}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-3">
                <CheckCircle2 className="h-9 w-9 text-success" strokeWidth={1.5} />
                <h1 className="text-[28px] font-semibold tracking-tight text-text-primary leading-tight">
                  {t.onboarding.readyTitle}
                </h1>
                <p className="text-[14px] text-text-secondary leading-relaxed">
                  {t.onboarding.readySubtitle}
                </p>
              </div>

              <div className="rounded-[var(--radius-card)] bg-surface-panel p-5 flex flex-col gap-2">
                <h2 className="text-[15px] font-semibold text-text-primary">
                  {t.onboarding.readyStarterTitle}
                </h2>
                <p className="text-[13px] font-medium text-text-primary">
                  {t.onboarding.readyStarterOffer}
                </p>
                <p className="text-[13px] text-text-secondary leading-relaxed">
                  {t.onboarding.readyStarterBenefits}
                </p>
                <p className="text-[12px] text-text-muted pt-1">{t.settings.plan.billingNote}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button variant="secondary" size="sm" onClick={() => setStep(1)}>
                  {t.common.back}
                </Button>
                <Button loading={saving} onClick={() => void handleFinish()}>
                  {t.onboarding.goToWorkspace}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              </div>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}
