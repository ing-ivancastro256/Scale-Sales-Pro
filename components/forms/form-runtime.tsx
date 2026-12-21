'use client';

import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, CheckCircle2, Info, RotateCcw } from 'lucide-react';
import type { Form, JsonObject } from '@/types/database';
import {
  evaluateFormScore,
  isFieldVisible,
  normalizeFormDefinition,
  normalizeOnSubmitConfig,
  normalizeScoringRules,
  validateStepFields,
  type FormAnswers,
  type FormField,
  type FormSubmitAction,
} from '@/domain/forms';
import { generateId } from '@/domain/ids';
import { recordFormStartedEvent, submitFormResponse, type SubmitFormResult } from '@/services/forms';
import { sanitizeExternalUrl } from '@/domain/builder/schema';
import { formatMessage, getDictionary } from '@/i18n';
import { cn } from '@/lib/utils';

interface FormRuntimeProps {
  form: Form;
  mode: 'preview' | 'live';
  funnelId?: string | null;
  pageId?: string | null;
  submitLabelOverride?: string;
  buttonColor?: string;
  borderRadius?: number;
  allowConditions?: boolean;
  showTitle?: boolean;
  attribution?: JsonObject;
  onSubmitted?: (result: SubmitFormResult) => void;
  onPreviewOutcome?: (outcome: {
    score: number;
    isQualified: boolean;
    action: FormSubmitAction;
  }) => void;
  onRequestNextPage?: () => void;
  className?: string;
}

export function FormRuntime({
  form,
  mode,
  funnelId,
  pageId,
  submitLabelOverride,
  buttonColor = '#181818',
  borderRadius = 8,
  allowConditions = true,
  showTitle = false,
  attribution,
  onSubmitted,
  onPreviewOutcome,
  onRequestNextPage,
  className,
}: FormRuntimeProps) {
  const dict = getDictionary(form.locale);
  const rt = dict.forms.runtime;
  const bt = dict.forms.builder;

  const definition = useMemo(
    () => normalizeFormDefinition(form.definition, form.form_type, form.locale),
    [form.definition, form.form_type, form.locale],
  );
  const scoring = useMemo(() => normalizeScoringRules(form.scoring_rules), [form.scoring_rules]);
  const onSubmit = useMemo(
    () => normalizeOnSubmitConfig(form.on_submit, form.locale),
    [form.on_submit, form.locale],
  );

  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<FormAnswers>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<{
    score: number;
    isQualified: boolean;
    action: FormSubmitAction;
    duplicate?: boolean;
  } | null>(null);

  const startedRef = useRef(false);
  const submissionKeyRef = useRef<string | null>(null);

  const safeStepIndex = Math.min(stepIndex, Math.max(0, definition.steps.length - 1));
  const currentStep = definition.steps[safeStepIndex];
  const isLastStep = safeStepIndex >= definition.steps.length - 1;
  const isInline = form.form_type === 'inline' && definition.steps.length === 1;

  const markStarted = () => {
    if (mode !== 'live' || startedRef.current) return;
    startedRef.current = true;
    void recordFormStartedEvent({
      organizationId: form.organization_id,
      formId: form.id,
      funnelId,
      pageId,
    });
  };

  const setFieldValue = (fieldId: string, value: FormAnswers[string]) => {
    markStarted();
    setAnswers((prev) => ({ ...prev, [fieldId]: value }));
    setErrors((prev) => {
      if (!prev[fieldId]) return prev;
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  };

  const toggleCheckboxOption = (fieldId: string, optValue: string) => {
    markStarted();
    setAnswers((prev) => {
      const current = Array.isArray(prev[fieldId]) ? [...(prev[fieldId] as string[])] : [];
      const exists = current.includes(optValue);
      const next = exists ? current.filter((v) => v !== optValue) : [...current, optValue];
      return { ...prev, [fieldId]: next };
    });
    setErrors((prev) => {
      if (!prev[fieldId]) return prev;
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  };

  const handleReset = () => {
    setStepIndex(0);
    setAnswers({});
    setErrors({});
    setOutcome(null);
    submissionKeyRef.current = null;
    startedRef.current = false;
  };

  const handleNextOrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStep || submitting) return;

    const validationMessages = {
      required: rt.requiredError,
      invalidEmail: rt.invalidEmail,
      invalidPhone: rt.invalidPhone,
      invalidUrl: rt.invalidUrl,
      invalidNumber: rt.invalidNumber,
      minLength: (n: number) => formatMessage(rt.minLength, { n }),
      maxLength: (n: number) => formatMessage(rt.maxLength, { n }),
      minNumber: (n: number) => formatMessage(rt.minNumber, { n }),
      maxNumber: (n: number) => formatMessage(rt.maxNumber, { n }),
    };

    const validation = validateStepFields(
      currentStep.fields,
      answers,
      validationMessages,
      allowConditions,
    );
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    if (!isLastStep) {
      setStepIndex((prev) => prev + 1);
      return;
    }

    if (mode === 'preview') {
      const scoreRes = evaluateFormScore(scoring, answers, form.qualification_threshold);
      const action = scoreRes.isQualified ? onSubmit.qualified_action : onSubmit.unqualified_action;
      setOutcome({ score: scoreRes.score, isQualified: scoreRes.isQualified, action });
      onPreviewOutcome?.({ score: scoreRes.score, isQualified: scoreRes.isQualified, action });
      return;
    }

    setSubmitting(true);
    try {
      if (!submissionKeyRef.current) {
        submissionKeyRef.current = `form_submit:${form.id}:${generateId()}`;
      }
      const res = await submitFormResponse({
        organizationId: form.organization_id,
        form,
        answers,
        funnelId,
        pageId,
        idempotencyKey: submissionKeyRef.current,
        attribution,
      });

      setOutcome({
        score: res.score,
        isQualified: res.isQualified,
        action: res.action,
        duplicate: res.duplicate,
      });
      onSubmitted?.(res);

      if (res.action.type === 'next_page' && onRequestNextPage) {
        onRequestNextPage();
      } else if (res.action.type === 'redirect' && res.action.redirect_url) {
        const safeUrl = sanitizeExternalUrl(res.action.redirect_url);
        if (safeUrl && typeof window !== 'undefined') {
          window.location.assign(safeUrl);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const radiusStyle = { borderRadius: `${Math.min(Math.max(borderRadius, 0), 20)}px` };

  const renderField = (field: FormField) => {
    const val = answers[field.id];
    const error = errors[field.id];
    const commonInputClass = cn(
      'w-full px-3 text-[13.5px] bg-white text-[#0D0D0D] border transition-colors focus:outline-none focus:border-[#181818]',
      error ? 'border-red-500' : 'border-[#DFDFDF]',
    );

    return (
      <div key={field.id} className="flex flex-col gap-1.5 min-w-0">
        {field.type !== 'consent' && (
          <label className="text-[12.5px] font-semibold text-[#0D0D0D] flex items-center gap-1">
            <span>{field.label}</span>
            {field.required && <span className="text-red-500">*</span>}
          </label>
        )}

        {field.type === 'textarea' ? (
          <textarea
            rows={3}
            value={typeof val === 'string' ? val : ''}
            placeholder={field.placeholder ?? ''}
            onChange={(e) => setFieldValue(field.id, e.target.value)}
            className={cn(commonInputClass, 'py-2 resize-y')}
            style={radiusStyle}
          />
        ) : field.type === 'select' ? (
          <select
            value={typeof val === 'string' ? val : ''}
            onChange={(e) => setFieldValue(field.id, e.target.value)}
            className={cn(commonInputClass, 'h-10')}
            style={radiusStyle}
          >
            <option value="">{rt.selectPlaceholder}</option>
            {(field.options ?? []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : field.type === 'radio' ? (
          <div className="flex flex-col gap-2 pt-0.5">
            {(field.options ?? []).map((opt) => (
              <label
                key={opt.value}
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2.5 border text-[13px] text-[#0D0D0D] cursor-pointer transition-colors',
                  val === opt.value
                    ? 'border-[#181818] bg-[#F5F5F5]'
                    : 'border-[#DFDFDF] bg-white hover:bg-[#FAFAFA]',
                )}
                style={radiusStyle}
              >
                <input
                  type="radio"
                  name={field.id}
                  value={opt.value}
                  checked={val === opt.value}
                  onChange={() => setFieldValue(field.id, opt.value)}
                  className="accent-[#181818]"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        ) : field.type === 'checkbox' ? (
          <div className="flex flex-col gap-2 pt-0.5">
            {(field.options ?? []).map((opt) => {
              const checked = Array.isArray(val) && val.includes(opt.value);
              return (
                <label
                  key={opt.value}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2.5 border text-[13px] text-[#0D0D0D] cursor-pointer transition-colors',
                    checked
                      ? 'border-[#181818] bg-[#F5F5F5]'
                      : 'border-[#DFDFDF] bg-white hover:bg-[#FAFAFA]',
                  )}
                  style={radiusStyle}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCheckboxOption(field.id, opt.value)}
                    className="accent-[#181818]"
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        ) : field.type === 'consent' ? (
          <label className="flex items-start gap-2.5 text-[12.5px] text-[#333333] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={val === true}
              onChange={(e) => setFieldValue(field.id, e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#181818] shrink-0"
            />
            <span>
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </span>
          </label>
        ) : (
          <input
            type={
              field.type === 'email'
                ? 'email'
                : field.type === 'phone'
                  ? 'tel'
                  : field.type === 'number'
                    ? 'number'
                    : field.type === 'date'
                      ? 'date'
                      : field.type === 'url'
                        ? 'url'
                        : 'text'
            }
            value={val === null || val === undefined || typeof val === 'boolean' || Array.isArray(val) ? '' : String(val)}
            placeholder={field.placeholder ?? ''}
            onChange={(e) => setFieldValue(field.id, e.target.value)}
            className={cn(commonInputClass, 'h-10')}
            style={radiusStyle}
          />
        )}

        {field.help_text && !error && (
          <p className="text-[11.5px] text-[#666666]">{field.help_text}</p>
        )}
        {error && <p className="text-[11.5px] font-medium text-red-600">{error}</p>}
      </div>
    );
  };

  if (outcome) {
    const isCalendar = outcome.action.type === 'calendar';
    const messageText =
      outcome.duplicate
        ? rt.alreadySubmitted
        : outcome.action.message ||
          (mode === 'preview'
            ? bt.preview.simulatedOutcome
            : rt.lockedLeadNote);

    return (
      <div
        className={cn(
          'w-full bg-white border border-[#DFDFDF] p-5 flex flex-col gap-3 text-[#0D0D0D]',
          className,
        )}
        style={radiusStyle}
      >
        <div className="flex items-start gap-3">
          {isCalendar ? (
            <Calendar className="h-5 w-5 text-[#181818] shrink-0 mt-0.5" strokeWidth={1.75} />
          ) : (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" strokeWidth={1.75} />
          )}
          <div className="flex flex-col gap-1 min-w-0">
            <p className="text-[14.5px] font-semibold leading-snug">{messageText}</p>
            {isCalendar && (
              <p className="text-[12.5px] text-[#5D5D5D]">{rt.calendarNextNote}</p>
            )}
          </div>
        </div>

        {mode === 'preview' && (
          <div className="rounded-[8px] bg-[#F7F7F7] border border-[#E5E5E5] p-3.5 flex flex-col gap-2 text-[12.5px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#0D0D0D]">{bt.preview.simulatedOutcome}:</span>
              <span
                className={cn(
                  'inline-flex items-center px-2 py-0.5 rounded-[6px] text-[11.5px] font-semibold',
                  outcome.isQualified
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-neutral-200 text-neutral-800',
                )}
              >
                {outcome.isQualified ? bt.preview.qualifiedBadge : bt.preview.unqualifiedBadge}
              </span>
              {scoring.enabled && (
                <span className="text-[#5D5D5D] tabular-nums">
                  {formatMessage(bt.preview.scoreValue, {
                    score: outcome.score,
                    threshold: form.qualification_threshold,
                  })}
                </span>
              )}
            </div>
            <p className="text-[#5D5D5D]">
              {formatMessage(bt.preview.nextActionLabel, {
                action: bt.onSubmit.actions[outcome.action.type],
              })}
            </p>
          </div>
        )}

        {(mode === 'preview' || outcome.action.type === 'message') && (
          <div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#333333] hover:text-[#0D0D0D] underline underline-offset-2 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{mode === 'preview' ? bt.preview.reset : rt.resetButton}</span>
            </button>
          </div>
        )}

        {mode === 'live' && outcome.action.type === 'next_page' && !onRequestNextPage && (
          <div className="inline-flex items-center gap-1.5 text-[12px] text-[#5D5D5D]">
            <Info className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>{bt.onSubmit.actions.next_page}</span>
          </div>
        )}
      </div>
    );
  }

  const visibleFields = (currentStep?.fields ?? []).filter((f) =>
    isFieldVisible(f, answers, allowConditions),
  );
  const progressPct =
    definition.steps.length > 1
      ? Math.round(((safeStepIndex + 1) / definition.steps.length) * 100)
      : 100;

  return (
    <form
      onSubmit={(e) => void handleNextOrSubmit(e)}
      noValidate
      className={cn(
        'w-full bg-white border border-[#DFDFDF] p-5 flex flex-col gap-4 text-[#0D0D0D]',
        className,
      )}
      style={radiusStyle}
    >
      {showTitle && (
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[16px] font-semibold text-[#0D0D0D] leading-snug">{form.name}</h3>
        </div>
      )}

      {definition.steps.length > 1 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-[12px] text-[#5D5D5D]">
            <span className="font-semibold text-[#0D0D0D]">{currentStep?.title}</span>
            <span className="tabular-nums">
              {formatMessage(rt.stepIndicator, {
                current: safeStepIndex + 1,
                total: definition.steps.length,
              })}
            </span>
          </div>
          {definition.show_progress !== false && (
            <div className="h-1.5 w-full rounded-full bg-[#EFEFEF] overflow-hidden">
              <div
                className="h-full transition-all duration-300 rounded-full"
                style={{ width: `${progressPct}%`, backgroundColor: buttonColor }}
              />
            </div>
          )}
          {currentStep?.description && (
            <p className="text-[12.5px] text-[#5D5D5D]">{currentStep.description}</p>
          )}
        </div>
      )}

      <div
        className={cn(
          isInline
            ? 'grid grid-cols-1 md:grid-cols-[repeat(auto-fit,minmax(160px,1fr))_auto] gap-3 items-end'
            : 'flex flex-col gap-3.5',
        )}
      >
        {visibleFields.map(renderField)}

        {isInline && (
          <button
            type="submit"
            disabled={submitting}
            className="h-10 px-5 text-[13.5px] font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-60 cursor-pointer shrink-0"
            style={{ backgroundColor: buttonColor, ...radiusStyle }}
          >
            {submitting ? rt.submitting : (submitLabelOverride || definition.submit_label)}
          </button>
        )}
      </div>

      {!isInline && (
        <div className="flex items-center justify-between gap-2 pt-1">
          {safeStepIndex > 0 ? (
            <button
              type="button"
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              className="h-10 px-4 border border-[#DFDFDF] text-[13px] font-semibold text-[#333333] hover:bg-[#F5F5F5] inline-flex items-center gap-1.5 cursor-pointer"
              style={radiusStyle}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              <span>{definition.back_label}</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-10 px-5 text-[13.5px] font-semibold text-white inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 cursor-pointer"
            style={{ backgroundColor: buttonColor, ...radiusStyle }}
          >
            <span>
              {submitting
                ? rt.submitting
                : isLastStep
                  ? (submitLabelOverride || definition.submit_label)
                  : definition.next_label}
            </span>
            {!isLastStep && !submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} />}
          </button>
        </div>
      )}
    </form>
  );
}
