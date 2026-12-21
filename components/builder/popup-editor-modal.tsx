'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  Eye,
  Layers,
  Plus,
  Redo2,
  Save,
  Undo2,
  X,
} from 'lucide-react';
import type { LibraryCategory, LibraryResource } from '@/types/database';
import {
  createDefaultPageSettings,
  type ColumnCount,
  type DeviceMode,
  type PageDocument,
  type VisibilityConfig,
} from '@/domain/builder/schema';
import type { CatalogElementType } from '@/domain/builder/catalog';
import {
  POPUP_ALLOWED_ELEMENT_TYPES,
  createEmptyPopupDocument,
  extractPageDocumentFromResource,
  getPopupMaxWidthPx,
  normalizePopupSettings,
  type PopupSettings,
  type PopupSize,
} from '@/domain/builder/library';
import {
  canReorderOrDelete,
  clearNodeResponsiveOverride,
  createBaseElement,
  deleteNode,
  duplicateNode,
  insertElementIntoSelection,
  insertSectionAtEnd,
  locateNode,
  moveNode,
  updateColumnsWidths,
  updateNodeProps,
  updateNodePropsForDevice,
  updateNodeVisibility,
} from '@/domain/builder/operations';
import {
  createInitialHistory,
  recordHistorySnapshot,
  redoHistory,
  undoHistory,
  type BuilderSnapshot,
  type HistoryState,
} from '@/domain/builder/history';
import {
  applyDropOperation,
  getDraggedKind,
  type DragPayload,
  type DropTarget,
} from '@/domain/builder/dnd';
import { savePersonalPopup } from '@/services/library';
import type { BuilderReferences } from '@/services/builder';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { CatalogDraggableItem } from './dnd-slots';
import { EditableCanvas } from './editable-canvas';
import { StructureTree } from './structure-tree';
import { NodeInspector } from './node-inspector';
import { PopupRuntimeModal } from './popup-runtime-modal';
import { cn } from '@/lib/utils';

interface PopupEditorModalProps {
  open: boolean;
  organizationId: string;
  locale: 'es' | 'en';
  existing?: LibraryResource | null;
  categories: LibraryCategory[];
  refs: BuilderReferences;
  onSaved: (saved: LibraryResource) => Promise<void> | void;
  onClose: () => void;
}

/**
 * Editor visual reducido de pop-ups (Anexo C §15).
 * Reutiliza el mismo motor del constructor (EditableCanvas, StructureTree,
 * NodeInspector, @dnd-kit, cascada responsive y Deshacer/Rehacer), limitando
 * los elementos permitidos (sin `popup_button` anidado).
 */
function PopupEditorSession({
  organizationId,
  locale,
  existing,
  categories,
  refs,
  onSaved,
  onClose,
}: Omit<PopupEditorModalProps, 'open'>) {
  const { t, pushToast } = useApp();
  const initialDoc = useMemo<PageDocument>(() => {
    if (existing) {
      const parsed = extractPageDocumentFromResource(existing);
      if (parsed) return parsed;
    }
    return createEmptyPopupDocument(locale);
  }, [existing, locale]);

  const [name, setName] = useState(existing?.name ?? '');
  const [categoryId, setCategoryId] = useState<string>(existing?.category_id ?? '');
  const [popupSettings, setPopupSettings] = useState<PopupSettings>(() =>
    normalizePopupSettings(existing?.popup_settings),
  );
  const [doc, setDoc] = useState<PageDocument>(initialDoc);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDoc.sections[0]?.id ?? null,
  );
  const [leftTab, setLeftTab] = useState<'add' | 'inspector' | 'settings'>('add');
  const [device] = useState<DeviceMode>('desktop');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeDrag, setActiveDrag] = useState<DragPayload | null>(null);
  const [history, setHistory] = useState<HistoryState>(() => createInitialHistory());

  const snapshotRef = useRef<BuilderSnapshot>({
    doc: initialDoc,
    settings: initialDoc.settings ?? createDefaultPageSettings(existing?.name ?? 'Pop-up'),
    name: existing?.name ?? '',
    slug: 'popup',
  });

  useEffect(() => {
    snapshotRef.current = {
      doc,
      settings: doc.settings ?? createDefaultPageSettings(name || 'Pop-up'),
      name,
      slug: 'popup',
    };
  }, [doc, name]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const collisionDetection = useCallback<CollisionDetection>((args) => {
    const pointerHits = pointerWithin(args);
    if (pointerHits.length > 0) return pointerHits;
    return closestCenter(args);
  }, []);

  const pushHistory = useCallback((groupKey: string | null = null) => {
    const prevSnap = snapshotRef.current;
    setHistory((prev) => recordHistorySnapshot(prev, prevSnap, groupKey, Date.now()));
  }, []);

  const handleUndo = useCallback(() => {
    const res = undoHistory(history, snapshotRef.current);
    if (!res.snapshot) return;
    setHistory(res.history);
    setDoc(res.snapshot.doc);
    snapshotRef.current = res.snapshot;
  }, [history]);

  const handleRedo = useCallback(() => {
    const res = redoHistory(history, snapshotRef.current);
    if (!res.snapshot) return;
    setHistory(res.history);
    setDoc(res.snapshot.doc);
    snapshotRef.current = res.snapshot;
  }, [history]);

  const handleSelect = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) setLeftTab('inspector');
  }, []);

  const handleAddSection = (cols: ColumnCount) => {
    pushHistory(null);
    const res = insertSectionAtEnd(doc, cols);
    setDoc(res.document);
    setSelectedId(res.insertedId);
  };

  const handleAddElement = (elType: CatalogElementType) => {
    pushHistory(null);
    const element = createBaseElement(elType, locale);
    const res = insertElementIntoSelection(doc, selectedId, element);
    setDoc(res.document);
    setSelectedId(res.insertedId);
  };

  const handleMove = (id: string, direction: 'up' | 'down') => {
    pushHistory(null);
    setDoc((prev) => moveNode(prev, id, direction));
  };

  const handleDuplicate = (id: string) => {
    pushHistory(null);
    const res = duplicateNode(doc, id);
    setDoc(res.document);
    if (res.duplicatedId) setSelectedId(res.duplicatedId);
  };

  const handleDelete = (id: string) => {
    const loc = locateNode(doc, id);
    if (!loc || !canReorderOrDelete(loc.kind)) return;
    pushHistory(null);
    const res = deleteNode(doc, id);
    setDoc(res.document);
    if (selectedId === id) setSelectedId(res.nextSelectedId);
  };

  const handleUpdateProps = (nodeId: string, patch: Record<string, unknown>) => {
    const keys = Object.keys(patch).sort().join(',');
    pushHistory(`popup:${nodeId}:${keys}`);
    setDoc((prev) => updateNodePropsForDevice(prev, nodeId, patch, device));
  };

  const handleUpdateVisibility = (nodeId: string, visibility: VisibilityConfig) => {
    pushHistory(`popup-vis:${nodeId}`);
    setDoc((prev) => updateNodeVisibility(prev, nodeId, visibility));
  };

  const handleUpdateColumnWidths = (containerId: string, widths: number[]) => {
    pushHistory(`popup-widths:${containerId}`);
    setDoc((prev) => updateColumnsWidths(prev, containerId, widths));
  };

  const handleResetDeviceOverrides = (
    nodeId: string,
    targetDevice: Exclude<DeviceMode, 'desktop'>,
    keys?: string[],
  ) => {
    pushHistory(null);
    setDoc((prev) => clearNodeResponsiveOverride(prev, nodeId, targetDevice, keys));
  };

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as DragPayload | undefined;
    if (data) setActiveDrag(data);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const payload = activeDrag;
    setActiveDrag(null);
    if (!payload) return;
    const drop = event.over?.data.current as DropTarget | undefined;
    if (!drop) return;
    const result = applyDropOperation(doc, payload, drop, locale);
    if (!result.changed) return;
    pushHistory(null);
    setDoc(result.document);
    if (result.activeNodeId) setSelectedId(result.activeNodeId);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t.builder.b3.popupEditor.nameRequired);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const saved = await savePersonalPopup({
        existing,
        organizationId,
        name: trimmed,
        categoryId: categoryId || null,
        locale,
        document: doc,
        popupSettings,
      });
      pushToast(t.builder.b3.popupEditor.savedToast, 'success');
      await onSaved(saved);
    } finally {
      setSaving(false);
    }
  };

  const pageSettings = doc.settings ?? createDefaultPageSettings(name || 'Pop-up');
  const maxWidth = getPopupMaxWidthPx(popupSettings.size);
  const selectedLocation = selectedId ? locateNode(doc, selectedId) : null;

  return (
    <div
      className="fixed inset-0 z-[65] flex flex-col bg-surface-inset"
      role="dialog"
      aria-modal="true"
      aria-label={t.builder.b3.popupEditor.title}
    >
      {/* Top Bar */}
      <div className="h-14 shrink-0 border-b border-border-subtle bg-surface-elevated px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t.common.close}</span>
          </Button>
          <span className="h-4 w-px bg-border-subtle shrink-0" />
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder={t.builder.b3.popupEditor.nameLabel}
            className="h-8 rounded-[6px] border border-border-default bg-surface-card px-2.5 text-[13px] font-semibold text-text-primary w-[200px] sm:w-[260px] focus:outline-none focus:border-border-strong"
          />
          {error && <span className="text-[11px] text-danger hidden md:inline">{error}</span>}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-[6px] bg-surface-inset p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.past.length === 0}
              title={t.builder.b25.undo}
              className="h-7 w-7 inline-flex items-center justify-center rounded-[5px] text-text-primary hover:bg-surface-elevated disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={history.future.length === 0}
              title={t.builder.b25.redo}
              className="h-7 w-7 inline-flex items-center justify-center rounded-[5px] text-text-primary hover:bg-surface-elevated disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>

          <Button variant="secondary" size="sm" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t.builder.b3.popupEditor.previewButton}</span>
          </Button>
          <Button size="sm" loading={saving} disabled={saving} onClick={() => void handleSave()}>
            <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{t.builder.b3.popupEditor.saveButton}</span>
          </Button>
        </div>
      </div>

      {/* Main 3-panel reduced editor */}
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveDrag(null)}
      >
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)_256px] gap-3 p-3 overflow-hidden">
          {/* Left Panel */}
          <aside className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring flex flex-col min-h-0 overflow-hidden">
            <div className="p-2 border-b border-border-subtle grid grid-cols-3 gap-1 bg-surface-header shrink-0">
              {(['add', 'inspector', 'settings'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLeftTab(key)}
                  className={cn(
                    'h-8 rounded-[6px] text-[12px] font-semibold transition-colors cursor-pointer',
                    leftTab === key
                      ? 'bg-surface-elevated text-text-primary shadow-sm'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {key === 'add'
                    ? t.builder.b24.leftTabs.add
                    : key === 'inspector'
                      ? t.builder.b24.leftTabs.inspector
                      : t.builder.b24.leftTabs.page}
                </button>
              ))}
            </div>

            {leftTab === 'add' && (
              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
                <p className="text-[11px] text-text-muted leading-snug">
                  {t.builder.b3.popupEditor.elementsHint}
                </p>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                    {t.builder.b24.categories.structure}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([1, 2] as ColumnCount[]).map((cols) => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => handleAddSection(cols)}
                        className="h-8 px-2 rounded-[6px] border border-border-subtle bg-surface-card hover:bg-state-hover text-[11px] font-medium text-text-primary inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Layers className="h-3 w-3" style={{ color: 'var(--editor-select-section)' }} strokeWidth={1.5} />
                        <span>{cols} col</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                    {t.builder.b3.popupEditor.elementsTitle}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {POPUP_ALLOWED_ELEMENT_TYPES.map((elType) => {
                      const label = t.builder.b24.elementLabels[elType];
                      return (
                        <CatalogDraggableItem
                          key={elType}
                          id={`popup-catalog:${elType}`}
                          payload={{
                            source: 'catalog',
                            itemKind: 'element',
                            elementType: elType,
                            label,
                          }}
                          onClick={() => handleAddElement(elType)}
                          className="h-8 px-2 rounded-[6px] border border-border-subtle bg-surface-card hover:bg-state-hover text-[11px] font-medium text-text-primary inline-flex items-center gap-1.5 text-left truncate"
                        >
                          <Plus className="h-3 w-3 shrink-0 text-text-muted" strokeWidth={1.75} />
                          <span className="truncate">{label}</span>
                        </CatalogDraggableItem>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'inspector' && (
              <NodeInspector
                doc={doc}
                location={selectedLocation}
                device={device}
                siblingPages={[]}
                refs={refs}
                onUpdateProps={handleUpdateProps}
                onResetDeviceOverrides={handleResetDeviceOverrides}
                onUpdateVisibility={handleUpdateVisibility}
                onUpdateColumnWidths={handleUpdateColumnWidths}
                onMove={handleMove}
                onDuplicate={handleDuplicate}
                onDelete={handleDelete}
              />
            )}

            {leftTab === 'settings' && (
              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
                <p className="text-[11px] text-text-muted rounded-[6px] bg-surface-panel px-2.5 py-2 leading-snug">
                  {t.builder.b3.popupEditor.triggerHint}
                </p>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-text-secondary">
                    {t.builder.b3.popupEditor.categoryLabel}
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="h-8 rounded-[6px] border border-border-subtle bg-surface-card px-2 text-[12px] text-text-primary"
                  >
                    <option value="">{t.builder.b3.emptyCategory}</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-text-secondary">
                    {t.builder.b3.popupEditor.sizeLabel}
                  </label>
                  <select
                    value={popupSettings.size}
                    onChange={(e) =>
                      setPopupSettings((prev) => ({
                        ...prev,
                        size: e.target.value as PopupSize,
                      }))
                    }
                    className="h-8 rounded-[6px] border border-border-subtle bg-surface-card px-2 text-[12px] text-text-primary"
                  >
                    <option value="sm">{t.builder.b3.popupEditor.sizes.sm}</option>
                    <option value="md">{t.builder.b3.popupEditor.sizes.md}</option>
                    <option value="lg">{t.builder.b3.popupEditor.sizes.lg}</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-text-secondary">
                    {t.builder.b3.popupEditor.backgroundLabel}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={popupSettings.background_color}
                      onChange={(e) =>
                        setPopupSettings((prev) => ({
                          ...prev,
                          background_color: e.target.value,
                        }))
                      }
                      className="h-8 w-10 rounded border border-border-subtle cursor-pointer"
                    />
                    <input
                      type="text"
                      value={popupSettings.background_color}
                      onChange={(e) =>
                        setPopupSettings((prev) => ({
                          ...prev,
                          background_color: e.target.value,
                        }))
                      }
                      className="flex-1 h-8 rounded-[6px] border border-border-subtle bg-surface-card px-2 text-[12px] text-text-primary"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-text-secondary">
                    {t.builder.b3.popupEditor.backdropLabel}
                  </label>
                  <input
                    type="text"
                    value={popupSettings.backdrop_color}
                    onChange={(e) =>
                      setPopupSettings((prev) => ({
                        ...prev,
                        backdrop_color: e.target.value,
                      }))
                    }
                    className="h-8 rounded-[6px] border border-border-subtle bg-surface-card px-2 text-[12px] text-text-primary"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-text-secondary">
                    {t.builder.b3.popupEditor.radiusLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={32}
                    value={popupSettings.border_radius}
                    onChange={(e) =>
                      setPopupSettings((prev) => ({
                        ...prev,
                        border_radius: Math.max(0, Math.min(32, Number(e.target.value) || 0)),
                      }))
                    }
                    className="h-8 rounded-[6px] border border-border-subtle bg-surface-card px-2 text-[12px] text-text-primary"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-1 border-t border-border-subtle">
                  {(
                    [
                      ['close_on_backdrop', t.builder.b3.popupEditor.closeOnBackdrop],
                      ['close_on_escape', t.builder.b3.popupEditor.closeOnEscape],
                      ['show_close_button', t.builder.b3.popupEditor.showCloseButton],
                    ] as const
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="flex items-center justify-between gap-2 text-[12px] text-text-primary cursor-pointer"
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={popupSettings[field]}
                        onChange={(e) =>
                          setPopupSettings((prev) => ({
                            ...prev,
                            [field]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-[var(--color-accent)]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Center Canvas (framed as the pop-up dialog over a soft overlay) */}
          <div
            className="rounded-[var(--radius-card)] p-6 overflow-auto flex items-start justify-center"
            style={{ backgroundColor: popupSettings.backdrop_color }}
          >
            <div
              className="w-full relative shadow-2xl overflow-hidden my-auto"
              style={{
                maxWidth: `${maxWidth}px`,
                borderRadius: `${popupSettings.border_radius}px`,
                backgroundColor: popupSettings.background_color,
                colorScheme: 'light',
              }}
            >
              <EditableCanvas
                document={doc}
                settings={pageSettings}
                device={device}
                locale={locale}
                refs={refs}
                selectedId={selectedId}
                activeDrag={activeDrag}
                onSelect={(id) => handleSelect(id)}
                onMove={handleMove}
                onDuplicate={handleDuplicate}
                onRequestDelete={handleDelete}
              />
            </div>
          </div>

          {/* Right Structure Tree */}
          <aside className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring flex flex-col min-h-0 overflow-hidden">
            <StructureTree
              pageName={name || t.builder.b3.popupEditor.newTitle}
              document={doc}
              selectedId={selectedId}
              activeDrag={activeDrag}
              onSelect={handleSelect}
              onMove={handleMove}
              onDuplicate={handleDuplicate}
              onRequestDelete={handleDelete}
            />
          </aside>
        </div>

        <DragOverlay dropAnimation={null}>
          {activeDrag ? (
            <div
              className="pointer-events-none inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white shadow-lg"
              style={{
                backgroundColor:
                  getDraggedKind(activeDrag) === 'element'
                    ? 'var(--editor-select-element)'
                    : 'var(--editor-select-section)',
              }}
            >
              <span>{activeDrag.label}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Live Preview Overlay */}
      <PopupRuntimeModal
        open={previewOpen}
        locale={locale}
        documentOverride={doc}
        settingsOverride={popupSettings}
        refs={refs}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}

/**
 * Editor visual reducido de pop-ups (Anexo C §15).
 */
export function PopupEditorModal({ open, ...rest }: PopupEditorModalProps) {
  if (!open) return null;
  const key = rest.existing?.id ?? `new-${rest.locale}`;
  return <PopupEditorSession key={key} {...rest} />;
}
