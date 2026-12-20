'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { z } from 'zod';
import { useApp } from '@/components/providers/app-providers';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { Field, SelectInput, TextInput } from '@/components/ui/field';
import { LocaleSwitcher, ThemeSwitcher } from '@/components/ui/theme-locale-controls';
import { DEMO_CREDENTIALS } from '@/repositories/seed';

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

export function AuthScreen() {
  const { t, locale, signIn, signInDemo, register, pushToast } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [timezone, setTimezone] = useState('America/Lima');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleDemoLogin = async () => {
    setFormError(null);
    setDemoLoading(true);
    const res = await signInDemo();
    setDemoLoading(false);
    if (!res.ok) {
      setFormError(t.auth.errorGeneric);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setErrors({});

    if (mode === 'login') {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(6),
      });
      const parsed = schema.safeParse({ email, password });
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          if (issue.path[0] === 'email') nextErrors.email = t.auth.validationEmail;
          if (issue.path[0] === 'password') nextErrors.password = t.auth.validationPassword;
        }
        setErrors(nextErrors);
        return;
      }

      setLoading(true);
      const res = await signIn(email, password);
      setLoading(false);
      if (!res.ok) {
        setFormError(
          res.errorCode === 'invalid_credentials'
            ? t.auth.errorInvalidCredentials
            : t.auth.errorGeneric,
        );
      }
      return;
    }

    const schema = z.object({
      fullName: z.string().min(2),
      organizationName: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(6),
    });
    const parsed = schema.safeParse({ fullName, organizationName, email, password });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'fullName') nextErrors.fullName = t.auth.validationName;
        if (issue.path[0] === 'organizationName') nextErrors.organizationName = t.auth.validationOrg;
        if (issue.path[0] === 'email') nextErrors.email = t.auth.validationEmail;
        if (issue.path[0] === 'password') nextErrors.password = t.auth.validationPassword;
      }
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    const res = await register({
      fullName,
      organizationName,
      email,
      password,
      locale,
      timezone,
    });
    setLoading(false);
    if (!res.ok) {
      setFormError(
        res.errorCode === 'email_exists' ? t.auth.errorEmailExists : t.auth.errorGeneric,
      );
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
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
          className="w-full max-w-[920px] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          {/* Left editorial intro */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-8 p-2 lg:py-8">
            <div className="flex flex-col gap-4">
              <h1 className="text-[36px] leading-[1.08] font-semibold tracking-tight text-text-primary [text-wrap:balance]">
                {t.common.appName}
              </h1>
              <p className="text-[15px] text-text-secondary leading-relaxed">
                {t.auth.brandSubtitle}
              </p>
            </div>

            <div className="flex flex-col gap-4 pt-6 border-t border-border-subtle">
              <div className="flex flex-col gap-1">
                <p className="text-[13px] font-semibold text-text-primary">
                  {t.auth.demoSectionTitle}
                </p>
                <p className="text-[13px] text-text-secondary leading-relaxed">
                  {t.auth.demoSectionDescription}
                </p>
              </div>
              <div className="text-[12px] font-mono text-text-muted tabular-nums flex flex-col gap-0.5">
                <span>{DEMO_CREDENTIALS.email}</span>
                <span>{DEMO_CREDENTIALS.password}</span>
              </div>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={demoLoading}
                  onClick={() => void handleDemoLogin()}
                >
                  {t.auth.demoButton}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </div>
            </div>
          </div>

          {/* Right auth card */}
          <div className="lg:col-span-7 surface-card rounded-[var(--radius-panel)] p-6 sm:p-8 flex flex-col gap-6">
            <div className="flex flex-col gap-1">
              <h2 className="text-[20px] font-semibold text-text-primary leading-snug">
                {mode === 'login' ? t.auth.loginTitle : t.auth.registerTitle}
              </h2>
              <p className="text-[14px] text-text-secondary">
                {mode === 'login' ? t.auth.loginDescription : t.auth.registerDescription}
              </p>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4" noValidate>
              {mode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label={t.auth.fullName} htmlFor="full-name" error={errors.fullName}>
                    <TextInput
                      id="full-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t.auth.fullNamePlaceholder}
                      hasError={Boolean(errors.fullName)}
                      autoComplete="name"
                    />
                  </Field>
                  <Field
                    label={t.auth.organizationName}
                    htmlFor="org-name"
                    error={errors.organizationName}
                  >
                    <TextInput
                      id="org-name"
                      type="text"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder={t.auth.organizationNamePlaceholder}
                      hasError={Boolean(errors.organizationName)}
                    />
                  </Field>
                </div>
              )}

              <Field label={t.auth.email} htmlFor="auth-email" error={errors.email}>
                <TextInput
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  hasError={Boolean(errors.email)}
                  autoComplete="email"
                />
              </Field>

              <Field label={t.auth.password} htmlFor="auth-password" error={errors.password}>
                <TextInput
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  hasError={Boolean(errors.password)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
              </Field>

              {mode === 'register' && (
                <Field label={t.auth.timezone} htmlFor="auth-tz">
                  <SelectInput
                    id="auth-tz"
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
              )}

              {formError && (
                <p className="text-[13px] font-medium text-danger bg-[var(--danger-bg)] rounded-[var(--radius-control)] px-3 py-2">
                  {formError}
                </p>
              )}

              <Button type="submit" loading={loading} className="w-full mt-1">
                {mode === 'login' ? t.auth.submitLogin : t.auth.submitRegister}
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border-subtle text-[13px]">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setErrors({});
                  setFormError(null);
                }}
                className="font-semibold text-text-primary underline underline-offset-4 hover:opacity-75 cursor-pointer"
              >
                {mode === 'login' ? t.auth.switchToRegister : t.auth.switchToLogin}
              </button>

              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => pushToast(t.auth.recoverPasswordNotice, 'neutral')}
                  className="text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  {t.auth.recoverPassword}
                </button>
              )}
            </div>

            <div className="flex items-start gap-2 text-[12px] text-text-muted">
              <Check className="h-3.5 w-3.5 mt-0.5 shrink-0" strokeWidth={1.5} />
              <span>{t.auth.localAuthNotice}</span>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
