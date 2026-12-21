'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  FlaskConical,
  GitBranch,
  Inbox,
  Lock,
  Plus,
  Rocket,
  Save,
  Send,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { Contact, Form, FormSubmission, JsonObject, PlanEntitlement } from '@/types/database';
import {
  CONDITION_OPERATORS,
  FORM_CONTACT_MAPPINGS,
  FORM_FIELD_TYPES,
  buildSubmissionsCsv,
  canUseAdvancedForms,
  computeFormMetrics,
  getAllFormFields,
  normalizeFormDefinition,
  normalizeOnSubmitConfig,
  normalizeScoringRules,
  type ConditionOperator,
  type FormActionType,
  type FormAnswers,
  type FormContactMapping,
  type FormDefinition,
  type FormField,
  type FormFieldType,
  type FormOnSubmitConfig,
  type FormSubmitAction,
  type ScoringRule,
  type ScoringRulesConfig,
} from '@/domain/forms';
import { generateId } from '@/domain/ids';
import { saveFormRecord, setFormPublished } from '@/services/forms';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { FormRuntime } from './form-runtime';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

export type FormBuilderTab = 'fields' | 'scoring' | 'onSubmit' | 'preview' | 'submissions';

interface FormBuilderViewProps {
  initialForm: Form;
  initialTab?: FormBuilderTab;
  submissions: FormSubmission[];
  contacts: Contact[];
  entitlements: PlanEntitlement[];
  onBack: () => void;
  onDataChanged: () => Promise<void>;
  onGoToPlans: () => void;
}

export function FormBuilderView({
  initialForm,
  initialTab = 'fields',
  submissions,
  contacts,
  entitlements,
  onBack,
  onDataChanged,
  onGoToPlans,
}: FormBuilderViewProps) {
  const { t, pushToast } = useApp();
  const bt = t.forms.builder;

  const [tab, setTab] = useState<FormBuilderTab>(initialTab);
  const [name, setName] = useState(initialForm.name);
  const [status, setStatus] = useState<Form['status']>(initialForm.status);
  const [formLocale, setFormLocale] = useState<'es' | 'en'>(initialForm.locale);
  const [definition, setDefinition] = useState<FormDefinition>(() =>
    normalizeFormDefinition(initialForm.definition, initialForm.form_type, initialForm.locale),
  );
  const [scoring, setScoring] = useState<ScoringRulesConfig>(() =>
    normalizeScoringRules(initialForm.scoring_rules),
  );
  const [threshold, setThreshold] = useState<number>(initialForm.qualification_threshold);
  const [onSubmit, setOnSubmit] = useState<FormOnSubmitConfig>(() =>
    normalizeOnSubmitConfig(initialForm.on_submit, initialForm.locale),
  );
  const [expandedFieldId, setExpandedFieldId] = useState<string | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [subFilter, setSubFilter] = useState<'all' | 'qualified' | 'unqualified'>('all');
  const [expandedSubId, setExpandedSubId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const advancedUnlocked = canUseAdvancedForms(entitlements);
  const allFields = useMemo(() => getAllFormFields(definition), [definition]);

  const liveForm: Form = useMemo(
    () => ({
      ...initialForm,
      name: name.trim() || initialForm.name,
      status,
      locale: formLocale,
      definition: definition as unknown as JsonObject,
      scoring_rules: scoring as unknown as JsonObject,
      qualification_threshold: threshold,
      on_submit: onSubmit as unknown as JsonObject,
      schema_version: 1,
    }),
    [initialForm, name, status, formLocale, definition, scoring, threshold, onSubmit],
  );

  const formSubmissions = useMemo(
    () =>
      submissions
        .filter((s) => s.form_id === initialForm.id)
        .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)),
    [submissions, initialForm.id],
  );

  const filteredSubmissions = useMemo(() => {
    if (subFilter === 'qualified') return formSubmissions.filter((s) => s.is_qualified);
    if (subFilter === 'unqualified') return formSubmissions.filter((s) => !s.is_qualified);
    return formSubmissions;
  }, [formSubmissions, subFilter]);

  const contactsById = useMemo(() => {
    const map = new Map<string, Contact>();
    for (const c of contacts) map.set(c.id, c);
    return map;
  }, [contacts]);

  const metrics = useMemo(
    () => computeFormMetrics(initialForm.id, formSubmissions),
    [initialForm.id, formSubmissions],
  );

  const safeStepIdx = Math.min(activeStepIndex, Math.max(0, definition.steps.length - 1));
  const currentStep = definition.steps[safeStepIdx];

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await saveFormRecord(liveForm);
      await onDataChanged();
      pushToast(t.forms.toasts.saved, 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    if (publishing) return;
    const nextPublish = status !== 'published';
    setPublishing(true);
    try {
      const updated = await setFormPublished(liveForm, nextPublish);
      setStatus(updated.status);
      await onDataChanged();
      pushToast(
        nextPublish ? t.forms.toasts.published : t.forms.toasts.unpublished,
        'success',
      );
    } finally {
      setPublishing(false);
    }
  };

  /* ---- Steps & Fields ---- */
  const handleAddStep = () => {
    const nextIdx = definition.steps.length + 1;
    setDefinition((prev) => ({
      ...prev,
      steps: [
        ...prev.steps,
        {
          id: `step_${generateId().slice(0, 8)}`,
          title: formLocale === 'en' ? `Step ${nextIdx}` : `Paso ${nextIdx}`,
          fields: [],
        },
      ],
    }));
    setActiveStepIndex(definition.steps.length);
  };

  const handleRemoveStep = (idx: number) => {
    if (definition.steps.length <= 1) return;
    setDefinition((prev) => ({
      ...prev,
      steps: prev.steps.filter((_, i) => i !== idx),
    }));
    setActiveStepIndex(Math.max(0, idx - 1));
  };

  const updateCurrentStep = (patch: Partial<{ title: string; description: string }>) => {
    setDefinition((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === safeStepIdx ? { ...s, ...patch } : s)),
    }));
  };

  const handleAddField = (type: FormFieldType) => {
    const newId = `f_${generateId().slice(0, 8)}`;
    const newField: FormField = {
      id: newId,
      type,
      label: bt.fieldTypes[type],
      required: type === 'email',
      map_to:
        type === 'email'
          ? 'email'
          : type === 'phone'
            ? 'phone'
            : type === 'country'
              ? 'country'
              : type === 'consent'
                ? 'marketing_consent'
                : 'custom',
      options:
        type === 'select' || type === 'radio' || type === 'checkbox'
          ? [
              { value: 'opt_1', label: formLocale === 'en' ? 'Option 1' : 'Opción 1' },
              { value: 'opt_2', label: formLocale === 'en' ? 'Option 2' : 'Opción 2' },
            ]
          : undefined,
    };

    setDefinition((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) =>
        i === safeStepIdx ? { ...s, fields: [...s.fields, newField] } : s,
      ),
    }));
    setExpandedFieldId(newId);
  };

  const updateField = (fieldId: string, patch: Partial<FormField>) => {
    setDefinition((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) =>
        i === safeStepIdx
          ? {
              ...s,
              fields: s.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)),
            }
          : s,
      ),
    }));
  };

  const moveField = (fieldId: string, direction: 'up' | 'down') => {
    setDefinition((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) => {
        if (i !== safeStepIdx) return s;
        const idx = s.fields.findIndex((f) => f.id === fieldId);
        const target = direction === 'up' ? idx - 1 : idx + 1;
        if (idx < 0 || target < 0 || target >= s.fields.length) return s;
        const next = [...s.fields];
        const [moved] = next.splice(idx, 1);
        next.splice(target, 0, moved);
        return { ...s, fields: next };
      }),
    }));
  };

  const duplicateField = (field: FormField) => {
    const cloned: FormField = {
      ...JSON.parse(JSON.stringify(field)) as FormField,
      id: `f_${generateId().slice(0, 8)}`,
      label: `${field.label} (${t.forms.copySuffix})`,
    };
    setDefinition((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) => {
        if (i !== safeStepIdx) return s;
        const idx = s.fields.findIndex((f) => f.id === field.id);
        const next = [...s.fields];
        next.splice(idx + 1, 0, cloned);
        return { ...s, fields: next };
      }),
    }));
  };

  const deleteField = (fieldId: string) => {
    setDefinition((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) =>
        i === safeStepIdx ? { ...s, fields: s.fields.filter((f) => f.id !== fieldId) } : s,
      ),
    }));
    if (expandedFieldId === fieldId) setExpandedFieldId(null);
  };

  /* ---- Scoring Rules ---- */
  const handleAddRule = () => {
    const fallbackField = allFields[0]?.id ?? '';
    const rule: ScoringRule = {
      id: `rule_${generateId().slice(0, 6)}`,
      field_id: fallbackField,
      operator: 'equals',
      value: '',
      points: 20,
    };
    setScoring((prev) => ({
      enabled: true,
      rules: [...prev.rules, rule],
    }));
  };

  const updateRule = (ruleId: string, patch: Partial<ScoringRule>) => {
    setScoring((prev) => ({
      ...prev,
      rules: prev.rules.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)),
    }));
  };

  const deleteRule = (ruleId: string) => {
    setScoring((prev) => ({
      ...prev,
      rules: prev.rules.filter((r) => r.id !== ruleId),
    }));
  };

  /* ---- CSV Export ---- */
  const handleExportCsv = () => {
    const csv = buildSubmissionsCsv(liveForm, filteredSubmissions, contactsById);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `respuestas-${initialForm.id.slice(0, 8)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    pushToast(t.forms.toasts.csvExported, 'success');
  };

  const updateAction = (
    branch: 'qualified_action' | 'unqualified_action',
    patch: Partial<FormSubmitAction>,
  ) => {
    setOnSubmit((prev) => ({
      ...prev,
      [branch]: {
        ...prev[branch],
        ...patch,
      },
    }));
  };

  const tabs: Array<{ id: FormBuilderTab; label: string; icon: typeof SlidersHorizontal }> = [
    { id: 'fields', label: bt.tabs.fields, icon: SlidersHorizontal },
    { id: 'scoring', label: bt.tabs.scoring, icon: GitBranch },
    { id: 'onSubmit', label: bt.tabs.onSubmit, icon: Send },
    { id: 'preview', label: bt.tabs.preview, icon: FlaskConical },
    { id: 'submissions', label: `${bt.tabs.submissions} (${metrics.total})`, icon: Inbox },
  ];

  const isPublished = status === 'published';

  return (
    <div className="flex flex-col gap-5 pb-8">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{bt.backToList}</span>
            </button>
            <span className="text-text-muted">·</span>
            <span className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset px-2 py-0.5 text-[11.5px] font-semibold text-text-secondary">
              {t.forms.types[initialForm.form_type]}
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-[var(--radius-control)] px-2 py-0.5 text-[11.5px] font-semibold',
                isPublished
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'bg-surface-inset text-text-secondary',
              )}
            >
              {isPublished ? t.forms.statuses.published : t.forms.statuses.draft}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label={bt.formNameLabel}
              className="text-[22px] font-semibold tracking-tight text-text-primary bg-transparent border-b border-transparent hover:border-border-subtle focus:border-border-strong focus:outline-none min-w-[220px] max-w-full"
            />
            <select
              value={formLocale}
              onChange={(e) => setFormLocale(e.target.value === 'en' ? 'en' : 'es')}
              aria-label={bt.localeLabel}
              className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2 text-[12px] font-medium text-text-primary focus:outline-none"
            >
              <option value="es">ES</option>
              <option value="en">EN</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={() => setTab('preview')}>
            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
            {bt.tabs.preview}
          </Button>
          <Button variant="secondary" size="sm" loading={saving} onClick={() => void handleSave()}>
            <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            {saving ? bt.saving : bt.save}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={publishing}
            onClick={() => void handleTogglePublish()}
          >
            <Rocket className="h-3.5 w-3.5" strokeWidth={1.75} />
            {isPublished ? bt.unpublish : bt.publish}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-[var(--radius-card)] bg-surface-panel p-1.5 border border-border-subtle">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'h-9 px-3.5 rounded-[var(--radius-control)] inline-flex items-center gap-2 text-[13px] font-semibold transition-colors cursor-pointer',
                active
                  ? 'bg-surface-card text-text-primary shadow-sm border border-border-subtle'
                  : 'text-text-secondary hover:text-text-primary hover:bg-state-hover',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.65} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="rounded-[var(--radius-panel)] border border-border-subtle bg-surface-card p-5 flex flex-col gap-5">
        {/* TAB 1: FIELDS */}
        {tab === 'fields' && (
          <>
            {/* Steps bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] font-semibold text-text-secondary mr-1">
                  {bt.fields.stepsTitle}:
                </span>
                {definition.steps.map((step, idx) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveStepIndex(idx)}
                    className={cn(
                      'h-8 px-3 rounded-[var(--radius-control)] text-[12.5px] font-semibold border cursor-pointer transition-colors',
                      idx === safeStepIdx
                        ? 'bg-accent text-text-inverse border-transparent'
                        : 'bg-surface-panel text-text-secondary border-border-subtle hover:text-text-primary',
                    )}
                  >
                    {idx + 1}. {step.title || `Paso ${idx + 1}`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                {advancedUnlocked && (
                  <Button variant="secondary" size="xs" onClick={handleAddStep}>
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {bt.fields.addStep}
                  </Button>
                )}
                {definition.steps.length > 1 && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => handleRemoveStep(safeStepIdx)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger" strokeWidth={1.75} />
                    {bt.fields.removeStep}
                  </Button>
                )}
              </div>
            </div>

            {currentStep && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={currentStep.title ?? ''}
                  placeholder={bt.fields.stepTitlePlaceholder}
                  onChange={(e) => updateCurrentStep({ title: e.target.value })}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] font-medium text-text-primary focus:outline-none focus:border-border-strong"
                />
                <input
                  type="text"
                  value={currentStep.description ?? ''}
                  placeholder={bt.fields.stepDescPlaceholder}
                  onChange={(e) => updateCurrentStep({ description: e.target.value })}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                />
              </div>
            )}

            {/* Add field palette */}
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-semibold text-text-secondary">
                {bt.fields.addField}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {FORM_FIELD_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleAddField(type)}
                    className="h-9 px-2.5 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel hover:bg-state-hover hover:border-border-strong inline-flex items-center gap-1.5 text-[12px] font-medium text-text-primary cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{bt.fieldTypes[type]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Fields list */}
            <div className="flex flex-col gap-2.5 pt-2 border-t border-border-subtle">
              {(currentStep?.fields ?? []).length === 0 ? (
                <div className="rounded-[var(--radius-card)] border border-dashed border-border-subtle bg-surface-panel p-8 text-center text-[13px] text-text-secondary">
                  {bt.fields.emptyStep}
                </div>
              ) : (
                (currentStep?.fields ?? []).map((field, idx, arr) => {
                  const expanded = expandedFieldId === field.id;
                  const hasOptions =
                    field.type === 'select' ||
                    field.type === 'radio' ||
                    field.type === 'checkbox';
                  const otherFields = allFields.filter((f) => f.id !== field.id);

                  return (
                    <div
                      key={field.id}
                      className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel/50 overflow-hidden"
                    >
                      <div className="p-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedFieldId(expanded ? null : field.id)}
                          className="flex flex-col items-start min-w-0 text-left cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-text-primary">
                              {field.label || bt.fieldTypes[field.type]}
                            </span>
                            {field.required && (
                              <span className="text-[11px] font-semibold text-danger">*</span>
                            )}
                            <span className="rounded-[6px] bg-surface-inset px-1.5 py-0.5 text-[11px] font-medium text-text-secondary">
                              {bt.fieldTypes[field.type]}
                            </span>
                            {field.condition && (
                              <span className="rounded-[6px] bg-surface-inset px-1.5 py-0.5 text-[11px] font-medium text-text-secondary inline-flex items-center gap-1">
                                <GitBranch className="h-3 w-3" strokeWidth={1.6} />
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveField(field.id, 'up')}
                            aria-label={bt.fields.moveUp}
                            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            onClick={() => moveField(field.id, 'down')}
                            aria-label={bt.fields.moveDown}
                            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateField(field)}
                            aria-label={bt.fields.duplicate}
                            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteField(field.id)}
                            aria-label={bt.fields.delete}
                            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-danger hover:bg-danger/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedFieldId(expanded ? null : field.id)}
                            aria-label={t.common.edit}
                            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
                          >
                            {expanded ? (
                              <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
                            ) : (
                              <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
                            )}
                          </button>
                        </div>
                      </div>

                      {expanded && (
                        <div className="border-t border-border-subtle bg-surface-card p-4 flex flex-col gap-3.5">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="flex flex-col gap-1">
                              <label className="text-[12px] font-medium text-text-secondary">
                                {bt.fields.label}
                              </label>
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) => updateField(field.id, { label: e.target.value })}
                                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[12px] font-medium text-text-secondary">
                                {bt.fields.mapTo}
                              </label>
                              <select
                                value={field.map_to ?? 'custom'}
                                onChange={(e) =>
                                  updateField(field.id, {
                                    map_to: e.target.value as FormContactMapping,
                                  })
                                }
                                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                              >
                                {FORM_CONTACT_MAPPINGS.map((m) => (
                                  <option key={m} value={m}>
                                    {bt.fields.mappings[m]}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[12px] font-medium text-text-secondary">
                                {bt.fields.placeholder}
                              </label>
                              <input
                                type="text"
                                value={field.placeholder ?? ''}
                                onChange={(e) =>
                                  updateField(field.id, { placeholder: e.target.value })
                                }
                                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[12px] font-medium text-text-secondary">
                                {bt.fields.helpText}
                              </label>
                              <input
                                type="text"
                                value={field.help_text ?? ''}
                                onChange={(e) =>
                                  updateField(field.id, { help_text: e.target.value })
                                }
                                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
                              />
                            </div>
                          </div>

                          <label className="inline-flex items-center gap-2 text-[13px] font-medium text-text-primary cursor-pointer w-fit">
                            <input
                              type="checkbox"
                              checked={field.required}
                              onChange={(e) =>
                                updateField(field.id, { required: e.target.checked })
                              }
                              className="h-4 w-4 accent-[var(--color-accent)]"
                            />
                            <span>{bt.fields.required}</span>
                          </label>

                          {/* Options editor */}
                          {hasOptions && (
                            <div className="border-t border-border-subtle pt-3 flex flex-col gap-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[12px] font-semibold text-text-secondary">
                                  {bt.fields.optionsTitle}
                                </span>
                                <Button
                                  variant="secondary"
                                  size="xs"
                                  onClick={() =>
                                    updateField(field.id, {
                                      options: [
                                        ...(field.options ?? []),
                                        {
                                          value: `opt_${(field.options?.length ?? 0) + 1}`,
                                          label: `${formLocale === 'en' ? 'Option' : 'Opción'} ${(field.options?.length ?? 0) + 1}`,
                                        },
                                      ],
                                    })
                                  }
                                >
                                  <Plus className="h-3 w-3" strokeWidth={1.75} />
                                  {bt.fields.addOption}
                                </Button>
                              </div>
                              {(field.options ?? []).map((opt, optIdx) => (
                                <div key={optIdx} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                                  <input
                                    type="text"
                                    value={opt.value}
                                    placeholder={bt.fields.optionValue}
                                    onChange={(e) => {
                                      const next = [...(field.options ?? [])];
                                      next[optIdx] = { ...opt, value: e.target.value };
                                      updateField(field.id, { options: next });
                                    }}
                                    className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-2.5 text-[12px] font-mono text-text-primary focus:outline-none"
                                  />
                                  <input
                                    type="text"
                                    value={opt.label}
                                    placeholder={bt.fields.optionLabel}
                                    onChange={(e) => {
                                      const next = [...(field.options ?? [])];
                                      next[optIdx] = { ...opt, label: e.target.value };
                                      updateField(field.id, { options: next });
                                    }}
                                    className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-2.5 text-[12.5px] text-text-primary focus:outline-none"
                                  />
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    disabled={(field.options?.length ?? 0) <= 1}
                                    onClick={() => {
                                      const next = (field.options ?? []).filter(
                                        (_, i) => i !== optIdx,
                                      );
                                      updateField(field.id, { options: next });
                                    }}
                                  >
                                    {bt.fields.removeOption}
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Numeric/Length validations */}
                          {(field.type === 'text' ||
                            field.type === 'textarea' ||
                            field.type === 'number') && (
                            <div className="border-t border-border-subtle pt-3 grid grid-cols-2 gap-3 max-w-md">
                              {field.type === 'number' ? (
                                <>
                                  <div className="flex flex-col gap-1">
                                    <label className="text-[11.5px] text-text-secondary">
                                      {bt.fields.minNumber}
                                    </label>
                                    <input
                                      type="number"
                                      value={field.min ?? ''}
                                      onChange={(e) =>
                                        updateField(field.id, {
                                          min: e.target.value === '' ? undefined : Number(e.target.value),
                                        })
                                      }
                                      className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-2.5 text-[12.5px] text-text-primary"
                                    />
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <label className="text-[11.5px] text-text-secondary">
                                      {bt.fields.maxNumber}
                                    </label>
                                    <input
                                      type="number"
                                      value={field.max ?? ''}
                                      onChange={(e) =>
                                        updateField(field.id, {
                                          max: e.target.value === '' ? undefined : Number(e.target.value),
                                        })
                                      }
                                      className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-2.5 text-[12.5px] text-text-primary"
                                    />
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="flex flex-col gap-1">
                                    <label className="text-[11.5px] text-text-secondary">
                                      {bt.fields.minLength}
                                    </label>
                                    <input
                                      type="number"
                                      value={field.min_length ?? ''}
                                      onChange={(e) =>
                                        updateField(field.id, {
                                          min_length:
                                            e.target.value === '' ? undefined : Number(e.target.value),
                                        })
                                      }
                                      className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-2.5 text-[12.5px] text-text-primary"
                                    />
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <label className="text-[11.5px] text-text-secondary">
                                      {bt.fields.maxLength}
                                    </label>
                                    <input
                                      type="number"
                                      value={field.max_length ?? ''}
                                      onChange={(e) =>
                                        updateField(field.id, {
                                          max_length:
                                            e.target.value === '' ? undefined : Number(e.target.value),
                                        })
                                      }
                                      className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-2.5 text-[12.5px] text-text-primary"
                                    />
                                  </div>
                                </>
                              )}
                            </div>
                          )}

                          {/* Conditional logic */}
                          <div className="border-t border-border-subtle pt-3 flex flex-col gap-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[12px] font-semibold text-text-secondary flex items-center gap-1.5">
                                {!advancedUnlocked && <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                {bt.fields.conditionTitle}
                              </span>
                              {advancedUnlocked ? (
                                <label className="inline-flex items-center gap-1.5 text-[12px] text-text-primary cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(field.condition)}
                                    onChange={(e) =>
                                      updateField(field.id, {
                                        condition: e.target.checked
                                          ? {
                                              field_id: otherFields[0]?.id ?? '',
                                              operator: 'equals',
                                              value: '',
                                            }
                                          : null,
                                      })
                                    }
                                    className="accent-[var(--color-accent)]"
                                  />
                                  <span>{bt.fields.conditionEnable}</span>
                                </label>
                              ) : (
                                <button
                                  type="button"
                                  onClick={onGoToPlans}
                                  className="text-[11.5px] font-semibold text-amber-700 dark:text-amber-300 underline underline-offset-2 cursor-pointer"
                                >
                                  {t.forms.upgradePlan}
                                </button>
                              )}
                            </div>
                            {!advancedUnlocked && (
                              <p className="text-[12px] text-text-muted">
                                {bt.fields.conditionLocked}
                              </p>
                            )}
                            {advancedUnlocked && field.condition && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <select
                                  value={field.condition.field_id}
                                  onChange={(e) =>
                                    updateField(field.id, {
                                      condition: { ...field.condition!, field_id: e.target.value },
                                    })
                                  }
                                  className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-2.5 text-[12.5px] text-text-primary"
                                >
                                  <option value="">{bt.fields.selectFieldPlaceholder}</option>
                                  {otherFields.map((of) => (
                                    <option key={of.id} value={of.id}>
                                      {of.label || of.id}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={field.condition.operator}
                                  onChange={(e) =>
                                    updateField(field.id, {
                                      condition: {
                                        ...field.condition!,
                                        operator: e.target.value as ConditionOperator,
                                      },
                                    })
                                  }
                                  className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-2.5 text-[12.5px] text-text-primary"
                                >
                                  {CONDITION_OPERATORS.map((op) => (
                                    <option key={op} value={op}>
                                      {bt.operators[op]}
                                    </option>
                                  ))}
                                </select>
                                {field.condition.operator !== 'is_empty' &&
                                  field.condition.operator !== 'is_not_empty' && (
                                    <input
                                      type="text"
                                      value={field.condition.value}
                                      placeholder={bt.fields.conditionValue}
                                      onChange={(e) =>
                                        updateField(field.id, {
                                          condition: {
                                            ...field.condition!,
                                            value: e.target.value,
                                          },
                                        })
                                      }
                                      className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-2.5 text-[12.5px] text-text-primary"
                                    />
                                  )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* TAB 2: SCORING */}
        {tab === 'scoring' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h2 className="text-[16px] font-semibold text-text-primary">{bt.scoring.title}</h2>
              <p className="text-[13px] text-text-secondary max-w-[68ch]">
                {bt.scoring.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-4">
              <label className="inline-flex items-center gap-2.5 text-[13.5px] font-semibold text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={scoring.enabled}
                  onChange={(e) => setScoring((prev) => ({ ...prev, enabled: e.target.checked }))}
                  className="h-4 w-4 accent-[var(--color-accent)]"
                />
                <span>{bt.scoring.enableLabel}</span>
              </label>

              <div className="flex flex-col gap-1 min-w-[200px]">
                <label className="text-[12px] font-medium text-text-secondary">
                  {bt.scoring.thresholdLabel}
                </label>
                <input
                  type="number"
                  value={threshold}
                  disabled={!scoring.enabled}
                  onChange={(e) => setThreshold(Number(e.target.value) || 0)}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13.5px] font-semibold tabular-nums text-text-primary disabled:opacity-50"
                />
                <span className="text-[11px] text-text-muted">{bt.scoring.thresholdHint}</span>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-text-primary">
                  {bt.scoring.rulesTitle}
                </span>
                <Button variant="secondary" size="sm" onClick={handleAddRule}>
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {bt.scoring.addRule}
                </Button>
              </div>

              {scoring.rules.length === 0 ? (
                <div className="rounded-[var(--radius-card)] border border-dashed border-border-subtle bg-surface-panel p-8 text-center text-[13px] text-text-secondary">
                  {bt.scoring.emptyRules}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {scoring.rules.map((rule) => {
                    const targetField = allFields.find((f) => f.id === rule.field_id);
                    const hasOpts = Boolean(targetField?.options && targetField.options.length > 0);
                    return (
                      <div
                        key={rule.id}
                        className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel p-3 grid grid-cols-1 lg:grid-cols-[auto_1.2fr_1fr_1.2fr_100px_auto] gap-2.5 items-center"
                      >
                        <span className="text-[11.5px] font-bold uppercase tracking-wider text-text-muted px-1">
                          {bt.scoring.ifLabel}
                        </span>
                        <select
                          value={rule.field_id}
                          onChange={(e) => updateRule(rule.id, { field_id: e.target.value })}
                          className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[12.5px] text-text-primary"
                        >
                          {allFields.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label || f.id}
                            </option>
                          ))}
                        </select>
                        <select
                          value={rule.operator}
                          onChange={(e) =>
                            updateRule(rule.id, {
                              operator: e.target.value as ConditionOperator,
                            })
                          }
                          className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[12.5px] text-text-primary"
                        >
                          {CONDITION_OPERATORS.map((op) => (
                            <option key={op} value={op}>
                              {bt.operators[op]}
                            </option>
                          ))}
                        </select>
                        {rule.operator === 'is_empty' || rule.operator === 'is_not_empty' ? (
                          <span className="text-[12px] text-text-muted px-2">—</span>
                        ) : hasOpts ? (
                          <select
                            value={rule.value}
                            onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                            className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[12.5px] text-text-primary"
                          >
                            <option value="">{t.forms.runtime.selectPlaceholder}</option>
                            {targetField!.options!.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label} ({opt.value})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={rule.value}
                            placeholder={bt.fields.conditionValue}
                            onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                            className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[12.5px] text-text-primary"
                          />
                        )}
                        <input
                          type="number"
                          value={rule.points}
                          aria-label={bt.scoring.pointsLabel}
                          onChange={(e) =>
                            updateRule(rule.id, { points: Number(e.target.value) || 0 })
                          }
                          className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[12.5px] font-semibold tabular-nums text-text-primary"
                        />
                        <button
                          type="button"
                          onClick={() => deleteRule(rule.id)}
                          aria-label={bt.scoring.deleteRule}
                          className="h-8 w-8 rounded-[6px] inline-flex items-center justify-center text-danger hover:bg-danger/10 cursor-pointer justify-self-end"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: ON SUBMIT */}
        {tab === 'onSubmit' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-3">
              <h2 className="text-[15px] font-semibold text-text-primary">
                {bt.onSubmit.labelsTitle}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-text-secondary">
                    {bt.onSubmit.submitLabel}
                  </label>
                  <input
                    type="text"
                    value={definition.submit_label ?? ''}
                    onChange={(e) =>
                      setDefinition((prev) => ({ ...prev, submit_label: e.target.value }))
                    }
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-text-secondary">
                    {bt.onSubmit.nextLabel}
                  </label>
                  <input
                    type="text"
                    value={definition.next_label ?? ''}
                    onChange={(e) =>
                      setDefinition((prev) => ({ ...prev, next_label: e.target.value }))
                    }
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-text-secondary">
                    {bt.onSubmit.backLabel}
                  </label>
                  <input
                    type="text"
                    value={definition.back_label ?? ''}
                    onChange={(e) =>
                      setDefinition((prev) => ({ ...prev, back_label: e.target.value }))
                    }
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-[13px] text-text-primary cursor-pointer w-fit">
                <input
                  type="checkbox"
                  checked={definition.show_progress !== false}
                  onChange={(e) =>
                    setDefinition((prev) => ({ ...prev, show_progress: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--color-accent)]"
                />
                <span>{bt.onSubmit.showProgress}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-border-subtle">
              {(['qualified_action', 'unqualified_action'] as const).map((branch) => {
                const action = onSubmit[branch];
                const title =
                  branch === 'qualified_action'
                    ? bt.onSubmit.qualifiedTitle
                    : bt.onSubmit.unqualifiedTitle;
                return (
                  <div
                    key={branch}
                    className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel p-4 flex flex-col gap-3"
                  >
                    <h3 className="text-[14px] font-semibold text-text-primary">{title}</h3>
                    <div className="flex flex-col gap-1">
                      <label className="text-[12px] font-medium text-text-secondary">
                        {bt.onSubmit.actionTypeLabel}
                      </label>
                      <select
                        value={action.type}
                        onChange={(e) =>
                          updateAction(branch, { type: e.target.value as FormActionType })
                        }
                        className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
                      >
                        {(['next_page', 'calendar', 'message', 'redirect'] as FormActionType[]).map(
                          (type) => (
                            <option key={type} value={type}>
                              {bt.onSubmit.actions[type]}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    {(action.type === 'message' || action.type === 'calendar') && (
                      <div className="flex flex-col gap-1">
                        <label className="text-[12px] font-medium text-text-secondary">
                          {bt.onSubmit.messageLabel}
                        </label>
                        <textarea
                          rows={3}
                          value={action.message ?? ''}
                          onChange={(e) => updateAction(branch, { message: e.target.value })}
                          className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 py-2 text-[13px] text-text-primary resize-y"
                        />
                        {action.type === 'calendar' && (
                          <p className="text-[11.5px] text-text-muted">{bt.onSubmit.calendarHint}</p>
                        )}
                      </div>
                    )}
                    {action.type === 'redirect' && (
                      <div className="flex flex-col gap-1">
                        <label className="text-[12px] font-medium text-text-secondary">
                          {bt.onSubmit.redirectLabel}
                        </label>
                        <input
                          type="url"
                          value={action.redirect_url ?? ''}
                          placeholder="https://..."
                          onChange={(e) => updateAction(branch, { redirect_url: e.target.value })}
                          className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: PREVIEW / TEST */}
        {tab === 'preview' && (
          <div className="flex flex-col gap-4">
            <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 text-[12.5px] text-text-secondary">
              {bt.preview.banner}
            </div>
            <div className="w-full max-w-xl mx-auto">
              <FormRuntime
                form={liveForm}
                mode="preview"
                showTitle
                allowConditions={advancedUnlocked}
              />
            </div>
          </div>
        )}

        {/* TAB 5: SUBMISSIONS */}
        {tab === 'submissions' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel p-3.5 flex flex-col gap-1">
                <span className="text-[12px] text-text-secondary">
                  {bt.submissions.kpis.total}
                </span>
                <span className="text-[22px] font-semibold tabular-nums text-text-primary">
                  {metrics.total}
                </span>
              </div>
              <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel p-3.5 flex flex-col gap-1">
                <span className="text-[12px] text-text-secondary">
                  {bt.submissions.kpis.qualified}
                </span>
                <span className="text-[22px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {metrics.qualified}
                </span>
              </div>
              <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel p-3.5 flex flex-col gap-1">
                <span className="text-[12px] text-text-secondary">
                  {bt.submissions.kpis.unqualified}
                </span>
                <span className="text-[22px] font-semibold tabular-nums text-text-primary">
                  {metrics.unqualified}
                </span>
              </div>
              <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel p-3.5 flex flex-col gap-1">
                <span className="text-[12px] text-text-secondary">
                  {bt.submissions.kpis.avgScore}
                </span>
                <span className="text-[22px] font-semibold tabular-nums text-text-primary">
                  {metrics.avgScore}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 rounded-[var(--radius-control)] bg-surface-panel p-1 border border-border-subtle">
                {(['all', 'qualified', 'unqualified'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSubFilter(f)}
                    className={cn(
                      'h-8 px-3 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors',
                      subFilter === f
                        ? 'bg-surface-card text-text-primary shadow-sm border border-border-subtle'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {bt.submissions.filters[f]}
                  </button>
                ))}
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={filteredSubmissions.length === 0}
                onClick={handleExportCsv}
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                {bt.submissions.exportCsv}
              </Button>
            </div>

            {filteredSubmissions.length === 0 ? (
              <div className="rounded-[var(--radius-card)] border border-dashed border-border-subtle bg-surface-panel p-10 text-center flex flex-col gap-1">
                <p className="text-[14px] font-semibold text-text-primary">
                  {bt.submissions.emptyTitle}
                </p>
                <p className="text-[12.5px] text-text-secondary max-w-md mx-auto">
                  {bt.submissions.emptyBody}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border-subtle">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead className="bg-surface-panel border-b border-border-subtle text-[12px] text-text-secondary">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">{bt.submissions.dateCol}</th>
                      <th className="py-2.5 px-3 font-semibold">{bt.submissions.contactCol}</th>
                      <th className="py-2.5 px-3 font-semibold">{bt.submissions.scoreCol}</th>
                      <th className="py-2.5 px-3 font-semibold">{bt.submissions.statusCol}</th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        {bt.submissions.detailsCol}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {filteredSubmissions.map((sub) => {
                      const contact = sub.contact_id ? contactsById.get(sub.contact_id) : undefined;
                      const expanded = expandedSubId === sub.id;
                      const answers = (sub.answers ?? {}) as FormAnswers;
                      const attributionEntries = Object.entries(sub.attribution_snapshot ?? {}).filter(
                        ([, v]) => v !== null && v !== undefined && String(v).trim() !== '',
                      );

                      return (
                        <React.Fragment key={sub.id}>
                          <tr className="bg-surface-card hover:bg-surface-panel/50">
                            <td className="py-2.5 px-3 text-text-secondary whitespace-nowrap tabular-nums">
                              {new Date(sub.submitted_at).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3">
                              {contact?.is_locked_by_plan ? (
                                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-amber-700 dark:text-amber-300">
                                  <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  {bt.submissions.lockedContact}
                                </span>
                              ) : contact ? (
                                <div className="flex flex-col">
                                  <span className="font-semibold text-text-primary">
                                    {`${contact.first_name} ${contact.last_name}`.trim()}
                                  </span>
                                  {contact.email && (
                                    <span className="text-[12px] text-text-muted">
                                      {contact.email}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-text-muted">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-semibold tabular-nums text-text-primary">
                              {sub.score}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={cn(
                                  'inline-flex items-center rounded-[6px] px-2 py-0.5 text-[11.5px] font-semibold',
                                  sub.is_qualified
                                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-surface-inset text-text-secondary',
                                )}
                              >
                                {sub.is_qualified
                                  ? bt.preview.qualifiedBadge
                                  : bt.preview.unqualifiedBadge}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => setExpandedSubId(expanded ? null : sub.id)}
                                className="text-[12.5px] font-semibold text-text-secondary hover:text-text-primary underline underline-offset-2 cursor-pointer"
                              >
                                {expanded
                                  ? bt.submissions.hideDetails
                                  : bt.submissions.viewDetails}
                              </button>
                            </td>
                          </tr>
                          {expanded && (
                            <tr className="bg-surface-panel/60">
                              <td colSpan={5} className="p-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[12.5px]">
                                  <div className="flex flex-col gap-1.5">
                                    <span className="font-semibold text-text-primary">
                                      {bt.submissions.answersTitle}
                                    </span>
                                    <div className="flex flex-col gap-1">
                                      {Object.entries(answers).map(([k, v]) => {
                                        const field = allFields.find((f) => f.id === k);
                                        return (
                                          <div key={k} className="flex gap-2">
                                            <span className="text-text-secondary font-medium min-w-[120px]">
                                              {field?.label ?? k}:
                                            </span>
                                            <span className="text-text-primary">
                                              {Array.isArray(v) ? v.join(', ') : String(v ?? '—')}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                  <div className="flex flex-col gap-1.5">
                                    <span className="font-semibold text-text-primary">
                                      {bt.submissions.attributionTitle}
                                    </span>
                                    {attributionEntries.length === 0 ? (
                                      <span className="text-text-muted">
                                        {bt.submissions.noAttribution}
                                      </span>
                                    ) : (
                                      <div className="flex flex-col gap-1">
                                        {attributionEntries.map(([k, v]) => (
                                          <div key={k} className="flex gap-2 font-mono text-[11.5px]">
                                            <span className="text-text-secondary">{k}:</span>
                                            <span className="text-text-primary">{String(v)}</span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
