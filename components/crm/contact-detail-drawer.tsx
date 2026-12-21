'use client';

import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Circle,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Contact,
  ContactStatus,
  JsonObject,
  PlanEntitlement,
} from '@/types/database';
import {
  CONTACT_STATUSES,
  computeSaleFinancials,
  formatCents,
  isActivityOverdue,
} from '@/domain/crm';
import { buildCustomerJourney } from '@/domain/tracking';
import { hasFeatureEntitlement } from '@/domain/entitlements';
import {
  addContactNote,
  archiveContact,
  deleteActivity,
  deleteContactNote,
  deleteContactPermanently,
  markPaymentPaid,
  restoreContact,
  toggleActivityCompleted,
  toggleContactTag,
  updateContact,
  winOpportunity,
  type CrmDataset,
} from '@/services/crm';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

type DrawerTab = 'timeline' | 'activities' | 'deals' | 'journey';

interface ContactDetailDrawerProps {
  contact: Contact;
  dataset: CrmDataset;
  entitlements: PlanEntitlement[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
  onGoToPlans: () => void;
  onOpenNewOpp: (contactId: string) => void;
  onOpenNewSale: (contactId: string) => void;
  onOpenNewActivity: (contactId: string) => void;
}

function formatDate(iso: string, locale: 'es' | 'en'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

export function ContactDetailDrawer({
  contact,
  dataset,
  entitlements,
  onClose,
  onRefresh,
  onToast,
  onGoToPlans,
  onOpenNewOpp,
  onOpenNewSale,
  onOpenNewActivity,
}: ContactDetailDrawerProps) {
  const { session, t, locale } = useApp();
  const dt = t.crm.drawer;

  const canNotesActivitiesTags = hasFeatureEntitlement(entitlements, 'crm_notes_activities_tags');
  const canOpportunitiesSales = hasFeatureEntitlement(entitlements, 'crm_opportunities_sales');
  const canPayments = hasFeatureEntitlement(entitlements, 'crm_payments');
  const canJourney = hasFeatureEntitlement(entitlements, 'crm_customer_journey');
  const canCustomFields = hasFeatureEntitlement(entitlements, 'crm_custom_fields');

  const [tab, setTab] = useState<DrawerTab>('timeline');
  const [firstName, setFirstName] = useState(contact.first_name);
  const [lastName, setLastName] = useState(contact.last_name);
  const [email, setEmail] = useState(contact.email ?? '');
  const [phone, setPhone] = useState(contact.phone ?? '');
  const [company, setCompany] = useState(contact.company ?? '');
  const [country, setCountry] = useState(contact.country ?? '');
  const [status, setStatus] = useState<ContactStatus>(contact.status);
  const [score, setScore] = useState(String(contact.score));
  const [customValues, setCustomValues] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(contact.custom_fields ?? {})) {
      out[k] = v == null ? '' : String(v);
    }
    return out;
  });
  const [noteBody, setNoteBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const contactTagIds = useMemo(
    () =>
      new Set(
        dataset.contactTags.filter((ct) => ct.contact_id === contact.id).map((ct) => ct.tag_id),
      ),
    [dataset.contactTags, contact.id],
  );

  const notes = useMemo(
    () => dataset.notes.filter((n) => n.contact_id === contact.id),
    [dataset.notes, contact.id],
  );
  const events = useMemo(
    () => dataset.contactEvents.filter((e) => e.contact_id === contact.id),
    [dataset.contactEvents, contact.id],
  );
  const activities = useMemo(
    () => dataset.activities.filter((a) => a.contact_id === contact.id),
    [dataset.activities, contact.id],
  );
  const opportunities = useMemo(
    () => dataset.opportunities.filter((o) => o.contact_id === contact.id),
    [dataset.opportunities, contact.id],
  );
  const sales = useMemo(
    () => dataset.sales.filter((s) => s.contact_id === contact.id),
    [dataset.sales, contact.id],
  );
  const appointments = useMemo(
    () => dataset.appointments.filter((a) => a.contact_id === contact.id),
    [dataset.appointments, contact.id],
  );
  const submissions = useMemo(
    () => dataset.formSubmissions.filter((s) => s.contact_id === contact.id),
    [dataset.formSubmissions, contact.id],
  );
  const contactCustomFields = useMemo(
    () => dataset.customFieldDefinitions.filter((f) => f.entity_type === 'contact' && f.is_active),
    [dataset.customFieldDefinitions],
  );
  const firstTouch = useMemo(
    () => dataset.attributions.find((a) => a.contact_id === contact.id && a.touch_type === 'first') ?? null,
    [dataset.attributions, contact.id],
  );
  const lastTouch = useMemo(
    () => dataset.attributions.find((a) => a.contact_id === contact.id && a.touch_type === 'last') ?? null,
    [dataset.attributions, contact.id],
  );
  const journeySteps = useMemo(
    () =>
      buildCustomerJourney({
        contactId: contact.id,
        visitorId: contact.visitor_id,
        events: dataset.trackingEvents,
        sessions: dataset.sessions,
        funnels: dataset.funnels,
        funnelPages: dataset.funnelPages,
        virtualCards: dataset.virtualCards,
      }),
    [contact.id, contact.visitor_id, dataset],
  );

  // Strict privacy safety: never expose locked contact data
  if (contact.is_locked_by_plan) {
    return null;
  }

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const nextCustom: JsonObject = { ...(contact.custom_fields ?? {}) };
      for (const cf of contactCustomFields) {
        nextCustom[cf.key] = customValues[cf.key] ?? '';
      }
      await updateContact(contact, {
        first_name: firstName.trim() || contact.first_name,
        last_name: lastName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        company: company.trim() || null,
        country: country.trim() || null,
        status,
        score: Number(score) || 0,
        custom_fields: nextCustom,
      });
      await onRefresh();
      onToast(dt.savedToast);
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim() || !session) return;
    await addContactNote({
      organizationId: contact.organization_id,
      contactId: contact.id,
      authorUserId: session.user.id,
      body: noteBody,
    });
    setNoteBody('');
    await onRefresh();
    onToast(t.crm.toasts.noteAdded);
  };

  const handleArchiveToggle = async () => {
    if (contact.archived_at) {
      await restoreContact(contact);
      onToast(t.crm.toasts.contactRestored);
    } else {
      await archiveContact(contact);
      onToast(t.crm.toasts.contactArchived);
    }
    await onRefresh();
  };

  const handleDelete = async () => {
    await deleteContactPermanently(contact.organization_id, contact.id, entitlements);
    setConfirmDeleteOpen(false);
    await onRefresh();
    onToast(t.crm.toasts.contactDeleted);
    onClose();
  };

  const fullName = `${contact.first_name} ${contact.last_name}`.trim() || contact.email || '—';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="dialog" aria-modal="true">
      <div className="fixed inset-0" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-2xl h-full bg-surface-canvas border-l border-border-subtle shadow-[var(--shadow-elevated)] flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-border-subtle flex items-start justify-between gap-4 bg-surface-card">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-[11.5px] font-semibold text-text-muted">{dt.title}</span>
            <h2 className="text-[20px] font-semibold text-text-primary truncate">{fullName}</h2>
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-text-secondary">
              <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 font-semibold text-text-primary">
                {t.crm.statuses[contact.status]}
              </span>
              <span className="tabular-nums">
                {t.crm.contacts.cols.score}: {contact.score}
              </span>
              {contact.archived_at && (
                <span className="rounded-[var(--radius-pill)] bg-amber-100 text-amber-900 px-2 py-0.5 font-semibold">
                  {t.crm.actions.archive}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button variant="secondary" size="sm" onClick={() => void handleArchiveToggle()}>
              {contact.archived_at ? (
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span className="hidden sm:inline">
                {contact.archived_at ? t.crm.actions.restore : t.crm.actions.archive}
              </span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmDeleteOpen(true)}
              aria-label={t.crm.actions.deletePermanent}
            >
              <Trash2 className="h-3.5 w-3.5 text-danger" strokeWidth={1.5} />
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-[var(--radius-control)] hover:bg-state-hover text-text-secondary cursor-pointer"
              aria-label={t.common.close}
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
          {/* Editable Profile Card */}
          <div className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder={dt.fields.firstName}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
              />
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder={dt.fields.lastName}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={dt.fields.email}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={dt.fields.phone}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
              />
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder={dt.fields.company}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
              />
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder={dt.fields.country}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
              />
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
              <input
                type="number"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                placeholder={dt.fields.score}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary tabular-nums"
              />
            </div>

            {/* Custom Fields (PRO) */}
            {canCustomFields && contactCustomFields.length > 0 && (
              <div className="pt-2 border-t border-border-subtle flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-text-secondary">
                  {dt.customFieldsTitle}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {contactCustomFields.map((cf) => (
                    <div key={cf.id} className="flex flex-col gap-1">
                      <label className="text-[11.5px] text-text-secondary">{cf.label}</label>
                      <input
                        type={cf.field_type === 'number' ? 'number' : cf.field_type === 'date' ? 'date' : 'text'}
                        value={customValues[cf.key] ?? ''}
                        onChange={(e) =>
                          setCustomValues((prev) => ({ ...prev, [cf.key]: e.target.value }))
                        }
                        className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[12.5px] text-text-primary"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tags (STARTER+) */}
            {canNotesActivitiesTags && (
              <div className="pt-2 border-t border-border-subtle flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-text-secondary">{dt.tagsTitle}</span>
                {dataset.tags.length === 0 ? (
                  <p className="text-[12px] text-text-muted">{dt.noTags}</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {dataset.tags.map((tag) => {
                      const active = contactTagIds.has(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() =>
                            void toggleContactTag(contact.organization_id, contact.id, tag.id).then(
                              () => onRefresh(),
                            )
                          }
                          className={cn(
                            'px-2.5 py-1 rounded-[var(--radius-pill)] text-[12px] font-medium border transition-colors cursor-pointer',
                            active
                              ? 'text-white border-transparent'
                              : 'bg-surface-card text-text-secondary border-border-subtle hover:border-border-strong',
                          )}
                          style={active ? { backgroundColor: tag.color } : undefined}
                        >
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <Button size="sm" variant="primary" loading={saving} onClick={() => void handleSaveProfile()}>
                {dt.saveProfile}
              </Button>
            </div>
          </div>

          {/* Inner Tabs */}
          <div className="flex flex-wrap gap-1 border-b border-border-subtle pb-2">
            {(
              [
                ['timeline', dt.tabs.timeline],
                ['activities', dt.tabs.activities],
                ['deals', dt.tabs.deals],
                ['journey', dt.tabs.journey],
              ] as Array<[DrawerTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cn(
                  'h-8 px-3 rounded-[var(--radius-control)] text-[12.5px] font-medium cursor-pointer transition-colors',
                  tab === id
                    ? 'bg-state-active text-text-primary font-semibold'
                    : 'text-text-secondary hover:bg-state-hover',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Inner Tab: Timeline & Notes */}
          {tab === 'timeline' && (
            <div className="flex flex-col gap-5">
              {canNotesActivitiesTags ? (
                <form onSubmit={(e) => void handleAddNote(e)} className="flex flex-col gap-2">
                  <textarea
                    rows={2}
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder={dt.notePlaceholder}
                    className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-card p-3 text-[13px] text-text-primary resize-y"
                  />
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" variant="primary" disabled={!noteBody.trim()}>
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {dt.addNote}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-3 flex items-center justify-between gap-3 text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 text-text-secondary">
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.6} />
                    {t.crm.featureLockedStarter}
                  </span>
                  <Button size="sm" variant="secondary" onClick={onGoToPlans}>
                    {t.crm.upgradeButton}
                  </Button>
                </div>
              )}

              {notes.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-[13px] font-semibold text-text-primary">{dt.notesTitle}</h3>
                  {notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-3 flex flex-col gap-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13px] text-text-primary whitespace-pre-wrap">{n.body}</p>
                        <button
                          type="button"
                          onClick={() =>
                            void deleteContactNote(contact.organization_id, n.id).then(() =>
                              onRefresh(),
                            )
                          }
                          className="text-text-muted hover:text-danger cursor-pointer shrink-0"
                          aria-label={t.common.cancel}
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                      <span className="text-[11.5px] text-text-muted tabular-nums">
                        {formatDate(n.created_at, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <h3 className="text-[13px] font-semibold text-text-primary">{dt.timelineTitle}</h3>
                {events.length === 0 ? (
                  <p className="text-[13px] text-text-muted">{dt.noTimeline}</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-card p-3 flex items-center justify-between gap-3 text-[12.5px]"
                      >
                        <span className="font-mono font-medium text-text-primary">
                          {ev.event_type}
                        </span>
                        <span className="text-text-secondary tabular-nums">
                          {formatDate(ev.occurred_at, locale)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(appointments.length > 0 || submissions.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
                  <div className="rounded-[var(--radius-card)] bg-surface-panel p-3 flex flex-col gap-1">
                    <span className="font-semibold text-text-primary">{dt.appointmentsTitle}</span>
                    <span className="text-text-secondary tabular-nums">{appointments.length}</span>
                  </div>
                  <div className="rounded-[var(--radius-card)] bg-surface-panel p-3 flex flex-col gap-1">
                    <span className="font-semibold text-text-primary">{dt.submissionsTitle}</span>
                    <span className="text-text-secondary tabular-nums">{submissions.length}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inner Tab: Activities */}
          {tab === 'activities' && (
            <div className="flex flex-col gap-3">
              {!canNotesActivitiesTags ? (
                <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-5 text-center flex flex-col items-center gap-2">
                  <Lock className="h-5 w-5 text-text-muted" strokeWidth={1.6} />
                  <p className="text-[13px] text-text-secondary">{t.crm.featureLockedStarter}</p>
                  <Button size="sm" variant="primary" onClick={onGoToPlans}>
                    {t.crm.upgradeButton}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex justify-end">
                    <Button size="sm" variant="primary" onClick={() => onOpenNewActivity(contact.id)}>
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {t.crm.actions.newActivity}
                    </Button>
                  </div>
                  {activities.length === 0 ? (
                    <p className="text-[13px] text-text-muted">{dt.noActivities}</p>
                  ) : (
                    activities.map((act) => {
                      const overdue = isActivityOverdue(act);
                      return (
                        <div
                          key={act.id}
                          className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-card p-3 flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                void toggleActivityCompleted(act).then(() => onRefresh())
                              }
                              className="mt-0.5 cursor-pointer text-text-primary"
                            >
                              {act.completed_at ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" strokeWidth={1.75} />
                              ) : (
                                <Circle className="h-4 w-4 text-text-muted" strokeWidth={1.5} />
                              )}
                            </button>
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span
                                className={cn(
                                  'text-[13px] font-semibold',
                                  act.completed_at ? 'line-through text-text-muted' : 'text-text-primary',
                                )}
                              >
                                {act.title}
                              </span>
                              <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-text-secondary">
                                <span>{t.crm.activityTypes[act.activity_type]}</span>
                                {act.due_at && (
                                  <span className={cn(overdue && 'text-danger font-semibold')}>
                                    {formatMessage(t.crm.activities.dueLabel, {
                                      date: formatDate(act.due_at, locale),
                                    })}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void deleteActivity(contact.organization_id, act.id).then(() =>
                                onRefresh(),
                              )
                            }
                            className="text-text-muted hover:text-danger cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      );
                    })
                  )}
                </>
              )}
            </div>
          )}

          {/* Inner Tab: Deals (Opportunities & Sales) */}
          {tab === 'deals' && (
            <div className="flex flex-col gap-4">
              {!canOpportunitiesSales ? (
                <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-5 text-center flex flex-col items-center gap-2">
                  <Lock className="h-5 w-5 text-text-muted" strokeWidth={1.6} />
                  <p className="text-[13px] text-text-secondary">{t.crm.featureLockedStarter}</p>
                  <Button size="sm" variant="primary" onClick={onGoToPlans}>
                    {t.crm.upgradeButton}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button size="sm" variant="secondary" onClick={() => onOpenNewOpp(contact.id)}>
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {t.crm.actions.newOpportunity}
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => onOpenNewSale(contact.id)}>
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {t.crm.actions.newDirectSale}
                    </Button>
                  </div>

                  {opportunities.length === 0 && sales.length === 0 ? (
                    <p className="text-[13px] text-text-muted">{dt.noDeals}</p>
                  ) : (
                    <>
                      {opportunities.length > 0 && (
                        <div className="flex flex-col gap-2">
                          <h3 className="text-[13px] font-semibold text-text-primary">
                            {dt.opportunitiesTitle}
                          </h3>
                          {opportunities.map((opp) => (
                            <div
                              key={opp.id}
                              className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-card p-3 flex items-center justify-between gap-3"
                            >
                              <div className="flex flex-col gap-0.5 min-w-0">
                                <span className="text-[13px] font-semibold text-text-primary truncate">
                                  {opp.name}
                                </span>
                                <span className="text-[12px] text-text-secondary tabular-nums">
                                  {formatCents(opp.expected_amount_cents, opp.currency, locale)} ·{' '}
                                  {t.crm.oppStatuses[opp.status]}
                                </span>
                              </div>
                              {opp.status === 'open' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    void winOpportunity({ opportunity: opp }).then(async () => {
                                      await onRefresh();
                                      onToast(t.crm.toasts.oppWon);
                                    })
                                  }
                                >
                                  {t.crm.actions.markWon}
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {sales.length > 0 && (
                        <div className="flex flex-col gap-2">
                          <h3 className="text-[13px] font-semibold text-text-primary">
                            {dt.salesTitle}
                          </h3>
                          {sales.map((sale) => {
                            const payments = dataset.salePayments.filter((p) => p.sale_id === sale.id);
                            const fin = computeSaleFinancials(sale, payments);
                            return (
                              <div
                                key={sale.id}
                                className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-card p-3 flex flex-col gap-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[13px] font-semibold text-text-primary">
                                    {sale.product_name}
                                  </span>
                                  <span className="text-[13px] font-semibold tabular-nums text-text-primary">
                                    {formatCents(sale.total_amount_cents, sale.currency, locale)}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-2 text-[11.5px] text-text-secondary tabular-nums">
                                  <span>{t.crm.saleStatuses[fin.derivedStatus]}</span>
                                  <span>·</span>
                                  <span>
                                    {t.crm.kpis.collected}:{' '}
                                    {formatCents(fin.paidCents, sale.currency, locale)}
                                  </span>
                                  <span>·</span>
                                  <span>
                                    {t.crm.kpis.pending}:{' '}
                                    {formatCents(fin.pendingCents, sale.currency, locale)}
                                  </span>
                                </div>
                                {canPayments && payments.length > 0 && (
                                  <div className="flex flex-col gap-1 pt-1 border-t border-border-subtle">
                                    {payments.map((pay) => (
                                      <div
                                        key={pay.id}
                                        className="flex items-center justify-between gap-2 text-[12px]"
                                      >
                                        <span className="text-text-secondary tabular-nums">
                                          {formatMessage(t.crm.sales.installmentLabel, {
                                            n: pay.installment_number,
                                          })}{' '}
                                          · {formatCents(pay.amount_cents, pay.currency, locale)}
                                        </span>
                                        {pay.status === 'scheduled' ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void markPaymentPaid(sale, pay).then(async () => {
                                                await onRefresh();
                                                onToast(t.crm.toasts.paymentPaid);
                                              })
                                            }
                                            className="text-[11.5px] font-semibold text-text-primary underline cursor-pointer"
                                          >
                                            {t.crm.actions.markPaid}
                                          </button>
                                        ) : (
                                          <span className="text-text-muted">
                                            {t.crm.paymentStatuses[pay.status]}
                                          </span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* Inner Tab: Customer Journey (PRO) */}
          {tab === 'journey' && (
            <div className="flex flex-col gap-4">
              {!canJourney ? (
                <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-5 text-center flex flex-col items-center gap-2">
                  <Lock className="h-5 w-5 text-text-muted" strokeWidth={1.6} />
                  <p className="text-[13px] text-text-secondary">{t.crm.featureLockedPro}</p>
                  <Button size="sm" variant="primary" onClick={onGoToPlans}>
                    {t.crm.upgradeButton}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
                    <div className="rounded-[var(--radius-card)] bg-surface-panel p-3 flex flex-col gap-0.5">
                      <span className="font-semibold text-text-muted">{dt.journeyFirstTouch}</span>
                      <span className="font-medium text-text-primary">
                        {firstTouch
                          ? `${firstTouch.source ?? 'direct'} / ${firstTouch.medium ?? 'none'}`
                          : '—'}
                      </span>
                    </div>
                    <div className="rounded-[var(--radius-card)] bg-surface-panel p-3 flex flex-col gap-0.5">
                      <span className="font-semibold text-text-muted">{dt.journeyLastTouch}</span>
                      <span className="font-medium text-text-primary">
                        {lastTouch
                          ? `${lastTouch.source ?? 'direct'} / ${lastTouch.medium ?? 'none'}`
                          : firstTouch
                            ? t.tracking.attribution.noLastTouch
                            : '—'}
                      </span>
                    </div>
                  </div>

                  {journeySteps.length === 0 ? (
                    <p className="text-[13px] text-text-muted">{dt.noJourney}</p>
                  ) : (
                    <ol className="relative border-l border-border-subtle ml-2 flex flex-col gap-3">
                      {journeySteps.map((step) => (
                        <li key={step.id} className="ml-4 relative text-[12.5px]">
                          <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-text-primary" />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-medium text-text-primary">
                              {step.eventName}
                            </span>
                            <span className="text-text-muted tabular-nums">
                              {formatDate(step.occurredAt, locale)}
                            </span>
                          </div>
                          {step.contextLabel && (
                            <span className="text-text-secondary">{step.contextLabel}</span>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </aside>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={dt.deleteConfirmTitle}
        description={formatMessage(dt.deleteConfirmBody, { name: fullName })}
        confirmLabel={dt.deleteConfirmAction}
        cancelLabel={t.common.cancel}
        destructive
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
