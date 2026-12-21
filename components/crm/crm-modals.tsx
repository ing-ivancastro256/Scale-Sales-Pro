'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import type {
  ActivityType,
  Contact,
  ContactStatus,
  PipelineStage,
  PlanEntitlement,
} from '@/types/database';
import { ACTIVITY_TYPES, CONTACT_STATUSES, PAYMENT_METHODS } from '@/domain/crm';
import {
  createActivity,
  createContactManual,
  createDirectSale,
  createOpportunity,
} from '@/services/crm';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';

interface BaseModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, onClose, children }: BaseModalProps) {
  const { t } = useApp();
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[18px] font-semibold text-text-primary">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[var(--radius-control)] hover:bg-state-hover text-text-secondary cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function CreateContactModal({
  organizationId,
  entitlements,
  onClose,
  onCreated,
}: {
  organizationId: string;
  entitlements: PlanEntitlement[];
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const { t, locale } = useApp();
  const mt = t.crm.modals;

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [country, setCountry] = useState('');
  const [status, setStatus] = useState<ContactStatus>('new');
  const [score, setScore] = useState('0');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      setError(mt.requiredError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await createContactManual({
        organizationId,
        locale,
        entitlements,
        firstName,
        lastName,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        company: company.trim() || undefined,
        country: country.trim() || undefined,
        status,
        score: Number(score) || 0,
      });
      if (!res.ok) {
        setError(mt.duplicateEmailError);
        return;
      }
      await onCreated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={mt.createContactTitle} onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {t.crm.drawer.fields.firstName} *
            </label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {t.crm.drawer.fields.lastName}
            </label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {t.crm.drawer.fields.email}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {t.crm.drawer.fields.phone}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {t.crm.drawer.fields.company}
            </label>
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {t.crm.drawer.fields.country}
            </label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {t.crm.drawer.fields.status}
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ContactStatus)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
            >
              {CONTACT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t.crm.statuses[st]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {t.crm.drawer.fields.score}
            </label>
            <input
              type="number"
              value={score}
              onChange={(e) => setScore(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary tabular-nums"
            />
          </div>
        </div>

        {error && <p className="text-[12.5px] font-medium text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit" variant="primary" size="sm" loading={saving}>
            {mt.submit}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}

export function CreateOpportunityModal({
  organizationId,
  contacts,
  stages,
  defaultContactId,
  defaultPipelineId,
  defaultCurrency,
  onClose,
  onCreated,
}: {
  organizationId: string;
  contacts: Contact[];
  stages: PipelineStage[];
  defaultContactId?: string;
  defaultPipelineId: string | null;
  defaultCurrency: string;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const { t } = useApp();
  const mt = t.crm.modals;
  const selectableContacts = contacts.filter((c) => !c.is_locked_by_plan);
  const pipelineStages = stages.filter((s) => s.pipeline_id === defaultPipelineId && !s.is_won && !s.is_lost);

  const [contactId, setContactId] = useState(defaultContactId ?? selectableContacts[0]?.id ?? '');
  const [name, setName] = useState('');
  const [productName, setProductName] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency || 'USD');
  const [stageId, setStageId] = useState(pipelineStages[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(amount);
    if (!contactId || !name.trim() || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError(mt.requiredError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await createOpportunity({
        organizationId,
        contactId,
        name,
        productName: productName || name,
        expectedAmountCents: Math.round(parsedAmount * 100),
        currency,
        pipelineId: defaultPipelineId,
        stageId: stageId || pipelineStages[0]?.id || null,
      });
      await onCreated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={mt.createOppTitle} onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
        {!defaultContactId && (
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {mt.contactSelectLabel} *
            </label>
            <select
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
            >
              {selectableContacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name} {c.email ? `(${c.email})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-semibold text-text-secondary">{mt.nameLabel} *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-semibold text-text-secondary">{mt.productLabel}</label>
          <input
            type="text"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">{mt.amountLabel} *</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">{mt.currencyLabel}</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="PEN">PEN</option>
              <option value="MXN">MXN</option>
              <option value="COP">COP</option>
              <option value="ARS">ARS</option>
            </select>
          </div>
        </div>

        {pipelineStages.length > 0 && (
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">{mt.stageLabel}</label>
            <select
              value={stageId}
              onChange={(e) => setStageId(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
            >
              {pipelineStages.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {error && <p className="text-[12.5px] font-medium text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit" variant="primary" size="sm" loading={saving}>
            {mt.submit}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}

export function CreateDirectSaleModal({
  organizationId,
  contacts,
  defaultContactId,
  defaultCurrency,
  onClose,
  onCreated,
}: {
  organizationId: string;
  contacts: Contact[];
  defaultContactId?: string;
  defaultCurrency: string;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const { t } = useApp();
  const mt = t.crm.modals;
  const selectableContacts = contacts.filter((c) => !c.is_locked_by_plan);

  const [contactId, setContactId] = useState(defaultContactId ?? selectableContacts[0]?.id ?? '');
  const [productName, setProductName] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency || 'USD');
  const [installments, setInstallments] = useState('1');
  const [firstDueDate, setFirstDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<string>('transferencia');
  const [markFirstPaid, setMarkFirstPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(amount);
    if (!contactId || !productName.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setError(mt.requiredError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await createDirectSale({
        organizationId,
        contactId,
        productName,
        totalAmountCents: Math.round(parsed * 100),
        currency,
        installmentsCount: Math.max(1, Number(installments) || 1),
        firstDueDate,
        method,
        markFirstPaid,
      });
      await onCreated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={mt.createSaleTitle} onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
        {!defaultContactId && (
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {mt.contactSelectLabel} *
            </label>
            <select
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
            >
              {selectableContacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name} {c.email ? `(${c.email})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-semibold text-text-secondary">{mt.productLabel} *</label>
          <input
            type="text"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">{mt.amountLabel} *</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">{mt.currencyLabel}</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="PEN">PEN</option>
              <option value="MXN">MXN</option>
              <option value="COP">COP</option>
              <option value="ARS">ARS</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {mt.installmentsLabel}
            </label>
            <input
              type="number"
              min="1"
              max="24"
              value={installments}
              onChange={(e) => setInstallments(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {mt.firstDueDateLabel}
            </label>
            <input
              type="date"
              value={firstDueDate}
              onChange={(e) => setFirstDueDate(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {t.crm.sales.methodLabel}
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {t.crm.paymentMethods[pm]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-[13px] text-text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={markFirstPaid}
            onChange={(e) => setMarkFirstPaid(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
          <span>{mt.markFirstPaidLabel}</span>
        </label>

        {error && <p className="text-[12.5px] font-medium text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit" variant="primary" size="sm" loading={saving}>
            {mt.submit}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}

export function CreateActivityModal({
  organizationId,
  contacts,
  defaultContactId,
  onClose,
  onCreated,
}: {
  organizationId: string;
  contacts: Contact[];
  defaultContactId?: string;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const { t } = useApp();
  const mt = t.crm.modals;
  const selectableContacts = contacts.filter((c) => !c.is_locked_by_plan);

  const [contactId, setContactId] = useState(defaultContactId ?? selectableContacts[0]?.id ?? '');
  const [activityType, setActivityType] = useState<ActivityType>('follow_up');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactId || !title.trim()) {
      setError(mt.requiredError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await createActivity({
        organizationId,
        contactId,
        activityType,
        title,
        description,
        dueAt: dueDate ? `${dueDate}T18:00:00Z` : null,
      });
      await onCreated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={mt.createActivityTitle} onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
        {!defaultContactId && (
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {mt.contactSelectLabel} *
            </label>
            <select
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
            >
              {selectableContacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {mt.activityTypeLabel}
            </label>
            <select
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as ActivityType)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
            >
              {ACTIVITY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t.crm.activityTypes[type]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-text-secondary">
              {mt.activityDueLabel}
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-semibold text-text-secondary">
            {mt.activityTitleLabel} *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-semibold text-text-secondary">
            {mt.activityDescLabel}
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-card p-3 text-[13px] text-text-primary resize-y"
          />
        </div>

        {error && <p className="text-[12.5px] font-medium text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit" variant="primary" size="sm" loading={saving}>
            {mt.submit}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
