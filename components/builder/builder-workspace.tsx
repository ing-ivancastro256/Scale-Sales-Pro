'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AppWindow,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  Columns2,
  ExternalLink,
  Eye,
  EyeOff,
  Heading,
  HelpCircle,
  History,
  Image as ImageIcon,
  Layers,
  List,
  ListChecks,
  Loader2,
  Minus,
  Monitor,
  MousePointerClick,
  MoveVertical,
  PanelRight,
  Pilcrow,
  PlayCircle,
  Plus,
  Redo2,
  Rocket,
  RotateCcw,
  Save,
  Search,
  Share2,
  Smartphone,
  Sparkles,
  Square,
  Tablet,
  TextCursorInput,
  Type,
  Undo2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  Funnel,
  FunnelPage,
  LibraryCategory,
  LibraryResource,
  PageVersion,
  StylePreset,
} from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  FULL_CATALOG_ELEMENT_TYPES,
  validatePageDocument,
  type ColumnCount,
  type DeviceMode,
  type PageDocument,
  type PageSettings,
  type VisibilityConfig,
} from '@/domain/builder/schema';
import {
  CATALOG_CATEGORIES,
  CATALOG_ELEMENTS,
  STRUCTURE_VARIANTS,
  type CatalogCategoryId,
  type CatalogElementType,
} from '@/domain/builder/catalog';
import { migratePageDocument } from '@/domain/builder/migrations';
import {
  canReorderOrDelete,
  clearNodeResponsiveOverride,
  countDocumentNodes,
  createBaseElement,
  deleteNode,
  duplicateNode,
  insertElementIntoSelection,
  insertInnerColumnsIntoSelection,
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
  applyDropOperation,
  getDraggedKind,
  type DragPayload,
  type DropTarget,
} from '@/domain/builder/dnd';
import {
  createLinkedFormForBuilder,
  loadBuilderReferences,
  saveGlobalStylePreset,
  type BuilderReferences,
} from '@/services/builder';
import {
  AUTOSAVE_DEBOUNCE_MS,
  hasUnpublishedDraftChanges,
  validateBeforePublish,
  type PublishWarning,
} from '@/domain/builder/publishing';
import {
  clearLocalRecoveryCopy,
  loadPagePublicationInfo,
  publishPageSnapshot,
  readNewerRecoveryCopy,
  restorePageVersion,
  saveLocalRecoveryCopy,
  savePageDraftAndVersion,
} from '@/services/publishing';
import type { LocalRecoveryDraft } from '@/lib/db/local-storage';
import {
  clonePageDocumentForInsert,
  cloneSectionBlockForInsert,
  extractBlockSection,
  extractPageDocumentFromResource,
} from '@/domain/builder/library';
import {
  loadLibrarySnapshot,
  savePageAsPersonalTemplate,
  saveSectionAsPersonalBlock,
} from '@/services/library';
import { PageRenderer } from '@/renderer/page-renderer';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CatalogDraggableItem } from './dnd-slots';
import { EditableCanvas } from './editable-canvas';
import { StructureTree } from './structure-tree';
import { PageSettingsPanel } from './page-settings-panel';
import { NodeInspector } from './node-inspector';
import { B21PreviewWorkbench } from './b21-preview-workbench';
import { LibraryBrowser } from './library-browser';
import { SaveLibraryResourceModal } from './save-library-resource-modal';
import { PopupRuntimeModal } from './popup-runtime-modal';
import { CreateFunnelModal } from './create-funnel-modal';
import { PublishConfirmModal } from './publish-confirm-modal';
import { VersionHistoryModal } from './version-history-modal';
import { ShareFunnelModal } from './share-funnel-modal';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

function CatalogElementIcon({ type }: { type: CatalogElementType }) {
  const cls = 'h-3.5 w-3.5 shrink-0';
  const style = { color: 'var(--editor-select-element)' };
  switch (type) {
    case 'heading':
      return <Heading className={cls} style={style} strokeWidth={1.5} />;
    case 'paragraph':
      return <Pilcrow className={cls} style={style} strokeWidth={1.5} />;
    case 'bullet_list':
      return <List className={cls} style={style} strokeWidth={1.5} />;
    case 'rich_text':
      return <Type className={cls} style={style} strokeWidth={1.5} />;
    case 'image':
      return <ImageIcon className={cls} style={style} strokeWidth={1.5} />;
    case 'video':
      return <PlayCircle className={cls} style={style} strokeWidth={1.5} />;
    case 'audio':
      return <Volume2 className={cls} style={style} strokeWidth={1.5} />;
    case 'icon':
      return <Sparkles className={cls} style={style} strokeWidth={1.5} />;
    case 'button':
      return <MousePointerClick className={cls} style={style} strokeWidth={1.5} />;
    case 'popup_button':
      return <AppWindow className={cls} style={style} strokeWidth={1.5} />;
    case 'form':
    case 'form_inline':
    case 'form_ssp':
      return <TextCursorInput className={cls} style={style} strokeWidth={1.5} />;
    case 'form_two_step':
      return <ListChecks className={cls} style={style} strokeWidth={1.5} />;
    case 'calendar_ssp':
      return <Calendar className={cls} style={style} strokeWidth={1.5} />;
    case 'divider':
      return <Minus className={cls} style={style} strokeWidth={1.5} />;
    case 'spacer':
      return <MoveVertical className={cls} style={style} strokeWidth={1.5} />;
    case 'countdown':
      return <Clock className={cls} style={style} strokeWidth={1.5} />;
    case 'faq':
      return <HelpCircle className={cls} style={style} strokeWidth={1.5} />;
    case 'social_links':
      return <Share2 className={cls} style={style} strokeWidth={1.5} />;
    default:
      return <Square className={cls} style={style} strokeWidth={1.5} />;
  }
}

const EMPTY_REFS: BuilderReferences = {
  forms: [],
  appointmentTypes: [],
  stylePresets: [],
  popups: [],
};

function mergePresetIntoSettings(
  current: PageSettings,
  preset: StylePreset,
): PageSettings {
  const nextColors = { ...current.colors };
  if (preset.colors && typeof preset.colors === 'object') {
    const raw = preset.colors as Record<string, unknown>;
    if (typeof raw.text === 'string' && raw.text.trim()) nextColors.text = raw.text;
    if (typeof raw.text_secondary === 'string' && raw.text_secondary.trim()) {
      nextColors.text_secondary = raw.text_secondary;
    }
    if (typeof raw.primary === 'string' && raw.primary.trim()) nextColors.primary = raw.primary;
    if (typeof raw.primary_text === 'string' && raw.primary_text.trim()) {
      nextColors.primary_text = raw.primary_text;
    }
  }

  const nextTypography = { ...current.typography };
  if (preset.type_scale && typeof preset.type_scale === 'object') {
    const rawScale = preset.type_scale as Record<string, unknown>;
    for (const key of ['body', 'h1', 'h2', 'h3', 'h4'] as const) {
      const entry = rawScale[key];
      if (entry && typeof entry === 'object') {
        const spec = entry as Record<string, unknown>;
        nextTypography[key] = {
          ...nextTypography[key],
          ...(typeof spec.font === 'string' && spec.font.trim() ? { font: spec.font } : {}),
          ...(typeof spec.size === 'number' && spec.size > 0 ? { size: spec.size } : {}),
          ...(typeof spec.weight === 'number' && spec.weight > 0 ? { weight: spec.weight } : {}),
          ...(typeof spec.line_height === 'number' && spec.line_height > 0
            ? { line_height: spec.line_height }
            : {}),
        };
      }
    }
  }

  if (preset.fonts && typeof preset.fonts === 'object') {
    const rawFonts = preset.fonts as Record<string, unknown>;
    if (typeof rawFonts.body === 'string' && rawFonts.body.trim()) {
      nextTypography.body = { ...nextTypography.body, font: rawFonts.body };
    }
    if (typeof rawFonts.heading === 'string' && rawFonts.heading.trim()) {
      for (const hKey of ['h1', 'h2', 'h3', 'h4'] as const) {
        nextTypography[hKey] = { ...nextTypography[hKey], font: rawFonts.heading };
      }
    }
  }

  return {
    ...current,
    colors: nextColors,
    typography: nextTypography,
  };
}

type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

interface BuilderWorkspaceProps {
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  onDataChanged: () => Promise<void>;
  onGoToPlans?: () => void;
  initialSelectedPageId?: string | null;
}

interface PageEditorSessionProps {
  page: FunnelPage;
  funnel: Funnel | undefined;
  siblingPages: FunnelPage[];
  initialDoc: PageDocument;
  initialSettings: PageSettings;
  onSaveSuccess: (updated: FunnelPage) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  pageSelector: React.ReactNode;
  onOpenInspectorMode: () => void;
  onOpenNewFunnel: () => void;
}

function PageEditorSession({
  page,
  funnel,
  siblingPages,
  initialDoc,
  initialSettings,
  onSaveSuccess,
  onDirtyChange,
  pageSelector,
  onOpenInspectorMode,
  onOpenNewFunnel,
}: PageEditorSessionProps) {
  const { session, t, pushToast } = useApp();
  const [doc, setDoc] = useState<PageDocument>(initialDoc);
  const [settings, setSettings] = useState<PageSettings>(initialSettings);
  const [pageName, setPageName] = useState<string>(page.name);
  const [pageSlug, setPageSlug] = useState<string>(page.slug);
  const [refs, setRefs] = useState<BuilderReferences>(EMPTY_REFS);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDoc.sections[0]?.id ?? null,
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [lastSaveKind, setLastSaveKind] = useState<'manual' | 'autosave'>('manual');
  const [dirtyTick, setDirtyTick] = useState(0);
  const [isPublished, setIsPublished] = useState<boolean>(page.status === 'published');
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState<boolean>(
    page.status !== 'published',
  );
  const [publishing, setPublishing] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishWarnings, setPublishWarnings] = useState<PublishWarning[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [recoveryDraft, setRecoveryDraft] = useState<LocalRecoveryDraft | null>(() =>
    readNewerRecoveryCopy(page),
  );
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [previewMode, setPreviewMode] = useState(false);
  const [showStructure, setShowStructure] = useState(true);
  const [leftTab, setLeftTab] = useState<'page' | 'add' | 'inspector'>('add');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [openCategories, setOpenCategories] = useState<Set<CatalogCategoryId | 'structure'>>(
    () => new Set<CatalogCategoryId | 'structure'>(['structure', 'text', 'media', 'conversion', 'forms', 'other']),
  );
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [activeDrag, setActiveDrag] = useState<DragPayload | null>(null);
  const [history, setHistory] = useState<HistoryState>(() => createInitialHistory());
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [saveBlockSectionId, setSaveBlockSectionId] = useState<string | null>(null);
  const [libraryCategories, setLibraryCategories] = useState<LibraryCategory[]>([]);
  const [savingLibraryItem, setSavingLibraryItem] = useState(false);
  const [previewPopupId, setPreviewPopupId] = useState<string | null>(null);
  const canvasScrollRef = useRef<HTMLDivElement | null>(null);
  const snapshotRef = useRef<BuilderSnapshot>({
    doc: initialDoc,
    settings: initialSettings,
    name: page.name,
    slug: page.slug,
  });
  const currentPageRef = useRef<FunnelPage>(page);
  const latestSnapshotRef = useRef<unknown | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const saveSeqRef = useRef<number>(0);

  useEffect(() => {
    snapshotRef.current = { doc, settings, name: pageName, slug: pageSlug };
  }, [doc, settings, pageName, pageSlug]);

  useEffect(() => {
    currentPageRef.current = page;
  }, [page]);

  const locale: 'es' | 'en' = page.locale === 'en' ? 'en' : 'es';
  const publicHref = funnel ? `/preview/${funnel.slug}/${pageSlug || page.slug}` : '/preview/demo/sample-b21';
  const draftPreviewHref = `${publicHref}?mode=draft`;
  const actorUserId = session?.user.id ?? 'local';

  const refreshReferences = useCallback(async () => {
    const loaded = await loadBuilderReferences(page.organization_id, locale);
    setRefs(loaded);
  }, [page.organization_id, locale]);

  useEffect(() => {
    let active = true;
    loadBuilderReferences(page.organization_id, locale)
      .then((loaded) => {
        if (active) setRefs(loaded);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [page.organization_id, locale]);

  useEffect(() => {
    let active = true;
    const snap = snapshotRef.current;
    loadPagePublicationInfo(currentPageRef.current, snap.doc, snap.settings)
      .then((info) => {
        if (!active) return;
        latestSnapshotRef.current = info.latestSnapshot?.content ?? null;
        setIsPublished(
          currentPageRef.current.status === 'published' && info.latestSnapshot !== null,
        );
        setHasUnpublishedChanges(info.hasUnpublishedChanges);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [page.id, page.status, page.published_snapshot_id]);

  useEffect(() => {
    if (!saveTemplateOpen && !saveBlockSectionId) return;
    const userId = session?.user.id;
    if (!userId) return;
    let active = true;
    loadLibrarySnapshot(page.organization_id, userId, locale)
      .then((snap) => {
        if (active) setLibraryCategories(snap.categories);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [saveTemplateOpen, saveBlockSectionId, page.organization_id, session?.user.id, locale]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const collisionDetection = useCallback<CollisionDetection>((args) => {
    const pointerHits = pointerWithin(args);
    if (pointerHits.length > 0) return pointerHits;
    return closestCenter(args);
  }, []);

  const markDirty = useCallback(() => {
    setSaveStatus('dirty');
    setDirtyTick((tick) => tick + 1);
    onDirtyChange(true);
  }, [onDirtyChange]);

  const clearPendingAutosave = useCallback(() => {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (dirtyTick === 0) return;
    const snap = snapshotRef.current;
    saveLocalRecoveryCopy(page.id, snap.doc, snap.settings, snap.name, snap.slug);

    clearPendingAutosave();
    const seq = ++saveSeqRef.current;
    let active = true;

    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveTimerRef.current = null;
      const latest = snapshotRef.current;
      savePageDraftAndVersion({
        page: currentPageRef.current,
        document: latest.doc,
        settings: latest.settings,
        meta: { name: latest.name, slug: latest.slug },
        userId: actorUserId,
        source: 'autosave',
      })
        .then(async (res) => {
          currentPageRef.current = res.page;
          if (!active || saveSeqRef.current !== seq) return;
          setSaveStatus('saved');
          setLastSaveKind('autosave');
          setHasUnpublishedChanges(
            res.page.status !== 'published' ||
              !latestSnapshotRef.current ||
              hasUnpublishedDraftChanges(latest.doc, latest.settings, latestSnapshotRef.current),
          );
          onDirtyChange(false);
          await onSaveSuccess(res.page);
        })
        .catch(() => {
          if (!active || saveSeqRef.current !== seq) return;
          setSaveStatus('error');
        });
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => {
      active = false;
      clearPendingAutosave();
    };
  }, [dirtyTick, page.id, actorUserId, clearPendingAutosave, onDirtyChange, onSaveSuccess]);

  const pushHistory = useCallback((groupKey: string | null = null) => {
    const prevSnap = snapshotRef.current;
    const now = Date.now();
    setHistory((prev) => recordHistorySnapshot(prev, prevSnap, groupKey, now));
  }, []);

  const handleUndo = useCallback(() => {
    const current = snapshotRef.current;
    const result = undoHistory(history, current);
    if (!result.snapshot) return;
    setHistory(result.history);
    setDoc(result.snapshot.doc);
    setSettings(result.snapshot.settings);
    setPageName(result.snapshot.name);
    setPageSlug(result.snapshot.slug);
    snapshotRef.current = result.snapshot;
    markDirty();
    pushToast(t.builder.b25.undoToast, 'neutral');
  }, [history, markDirty, pushToast, t.builder.b25.undoToast]);

  const handleRedo = useCallback(() => {
    const current = snapshotRef.current;
    const result = redoHistory(history, current);
    if (!result.snapshot) return;
    setHistory(result.history);
    setDoc(result.snapshot.doc);
    setSettings(result.snapshot.settings);
    setPageName(result.snapshot.name);
    setPageSlug(result.snapshot.slug);
    snapshotRef.current = result.snapshot;
    markDirty();
    pushToast(t.builder.b25.redoToast, 'neutral');
  }, [history, markDirty, pushToast, t.builder.b25.redoToast]);

  useEffect(() => {
    if (saveStatus !== 'dirty') return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveStatus]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeDrag) return;
        if (previewMode) setPreviewMode(false);
        else setSelectedId(null);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTypingTarget || activeDrag) return;

      const isMod = e.ctrlKey || e.metaKey;
      if (!isMod) return;
      const lower = e.key.toLowerCase();
      if (lower === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (lower === 'y' || (lower === 'z' && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrag, previewMode, handleUndo, handleRedo]);

  const scrollToNode = useCallback((nodeId: string) => {
    const container = canvasScrollRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-ssp-node-id="${nodeId}"]`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const handleSelect = useCallback(
    (id: string, options?: { scroll?: boolean }) => {
      setSelectedId(id);
      if (options?.scroll) {
        window.requestAnimationFrame(() => scrollToNode(id));
      }
    },
    [scrollToNode],
  );

  const handleAddSection = (columns: ColumnCount) => {
    pushHistory(null);
    const res = insertSectionAtEnd(doc, columns);
    setDoc(res.document);
    setSelectedId(res.insertedId);
    markDirty();
    pushToast(t.builder.b22.toasts.sectionAdded, 'neutral');
    window.requestAnimationFrame(() => scrollToNode(res.insertedId));
  };

  const handleAddInnerColumns = (columns: ColumnCount) => {
    pushHistory(null);
    const res = insertInnerColumnsIntoSelection(doc, selectedId, columns);
    setDoc(res.document);
    setSelectedId(res.insertedId);
    markDirty();
    pushToast(t.builder.b22.toasts.innerColumnsAdded, 'neutral');
    window.requestAnimationFrame(() => scrollToNode(res.insertedId));
  };

  const maybeAutoCreateLinkedForm = useCallback(
    async (elementType: CatalogElementType, insertedNodeId: string) => {
      const formType =
        elementType === 'form'
          ? 'basic'
          : elementType === 'form_inline'
            ? 'inline'
            : elementType === 'form_two_step'
              ? 'two_step'
              : null;
      if (!formType) return;
      try {
        const created = await createLinkedFormForBuilder(
          page.organization_id,
          formType,
          locale,
        );
        setDoc((prev) =>
          updateNodeProps(prev, insertedNodeId, { form_id: created.id }),
        );
        setRefs((prev) => ({
          ...prev,
          forms: [...prev.forms, created],
        }));
        pushToast(t.builder.b24.formAutoCreatedToast, 'success');
      } catch {
        // Keep element inserted even if automatic form creation fails
      }
    },
    [locale, page.organization_id, pushToast, t.builder.b24.formAutoCreatedToast],
  );

  const handleAddElement = (type: CatalogElementType) => {
    pushHistory(null);
    const element = createBaseElement(type, locale);
    const res = insertElementIntoSelection(doc, selectedId, element);
    setDoc(res.document);
    setSelectedId(res.insertedId);
    markDirty();
    pushToast(t.builder.b22.toasts.elementAdded, 'neutral');
    void maybeAutoCreateLinkedForm(type, res.insertedId);
    window.requestAnimationFrame(() => scrollToNode(res.insertedId));
  };

  const handleUpdateProps = useCallback(
    (nodeId: string, patch: Record<string, unknown>) => {
      const keyList = Object.keys(patch).sort().join(',');
      pushHistory(`props:${nodeId}:${device}:${keyList}`);
      setDoc((prev) => updateNodePropsForDevice(prev, nodeId, patch, device));
      markDirty();
    },
    [device, markDirty, pushHistory],
  );

  const handleResetDeviceOverrides = useCallback(
    (nodeId: string, targetDevice: 'tablet' | 'mobile', keys?: string[]) => {
      pushHistory(null);
      setDoc((prev) =>
        clearNodeResponsiveOverride(prev, nodeId, targetDevice, keys),
      );
      markDirty();
      pushToast(
        formatMessage(t.builder.b25.resetOverridesToast, {
          device: t.builder.b21.devices[targetDevice],
        }),
        'neutral',
      );
    },
    [markDirty, pushHistory, pushToast, t.builder.b21.devices, t.builder.b25.resetOverridesToast],
  );

  const handleUpdateVisibility = useCallback(
    (nodeId: string, vis: VisibilityConfig) => {
      pushHistory(`vis:${nodeId}`);
      setDoc((prev) => updateNodeVisibility(prev, nodeId, vis));
      markDirty();
    },
    [markDirty, pushHistory],
  );

  const handleUpdateColumnWidths = useCallback(
    (containerId: string, widths: number[]) => {
      pushHistory(`widths:${containerId}`);
      setDoc((prev) => updateColumnsWidths(prev, containerId, widths));
      markDirty();
    },
    [markDirty, pushHistory],
  );

  const handleSettingsChange = useCallback(
    (next: PageSettings) => {
      pushHistory('settings');
      setSettings(next);
      markDirty();
    },
    [markDirty, pushHistory],
  );

  const handleMetaChange = useCallback(
    (patch: { name?: string; slug?: string }) => {
      pushHistory('meta');
      if (typeof patch.name === 'string') setPageName(patch.name);
      if (typeof patch.slug === 'string') setPageSlug(patch.slug);
      markDirty();
    },
    [markDirty, pushHistory],
  );

  const handleApplyPreset = useCallback(
    (preset: StylePreset) => {
      pushHistory(null);
      setSettings((prev) => mergePresetIntoSettings(prev, preset));
      markDirty();
      pushToast(t.builder.b24.pageTab.presetAppliedToast, 'success');
    },
    [markDirty, pushHistory, pushToast, t.builder.b24.pageTab.presetAppliedToast],
  );

  const handleSavePreset = useCallback(
    async (name: string) => {
      const saved = await saveGlobalStylePreset(
        page.organization_id,
        name,
        settings,
      );
      setRefs((prev) => ({
        ...prev,
        stylePresets: [...prev.stylePresets, saved],
      }));
      pushToast(t.builder.b24.pageTab.presetSavedToast, 'success');
    },
    [page.organization_id, pushToast, settings, t.builder.b24.pageTab.presetSavedToast],
  );

  const toggleCategory = (catId: CatalogCategoryId | 'structure') => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const handleDuplicate = (id: string) => {
    pushHistory(null);
    const res = duplicateNode(doc, id);
    if (!res.duplicatedId) return;
    setDoc(res.document);
    setSelectedId(res.duplicatedId);
    markDirty();
    pushToast(t.builder.b22.toasts.duplicated, 'neutral');
    window.requestAnimationFrame(() => {
      if (res.duplicatedId) scrollToNode(res.duplicatedId);
    });
  };

  const handleMove = (id: string, direction: 'up' | 'down') => {
    const next = moveNode(doc, id, direction);
    if (next === doc) return;
    pushHistory(null);
    setDoc(next);
    markDirty();
    pushToast(
      direction === 'up' ? t.builder.b22.toasts.movedUp : t.builder.b22.toasts.movedDown,
      'neutral',
    );
    window.requestAnimationFrame(() => scrollToNode(id));
  };

  const executeDelete = (id: string) => {
    pushHistory(null);
    const res = deleteNode(doc, id);
    setDoc(res.document);
    setSelectedId(res.nextSelectedId);
    setPendingDeleteId(null);
    markDirty();
    pushToast(t.builder.b22.toasts.deleted, 'neutral');
  };

  const handleRequestDelete = (id: string) => {
    const loc = locateNode(doc, id);
    if (!loc || !canReorderOrDelete(loc.kind)) return;
    if (loc.kind === 'section' || loc.kind === 'inner_columns') {
      setPendingDeleteId(id);
      return;
    }
    executeDelete(id);
  };

  const handleSave = async () => {
    clearPendingAutosave();
    const seq = ++saveSeqRef.current;
    setSaveStatus('saving');
    try {
      const res = await savePageDraftAndVersion({
        page: currentPageRef.current,
        document: doc,
        settings,
        meta: { name: pageName, slug: pageSlug },
        userId: actorUserId,
        source: 'manual',
      });
      currentPageRef.current = res.page;
      if (saveSeqRef.current !== seq) return;
      setSaveStatus('saved');
      setLastSaveKind('manual');
      setRecoveryDraft(null);
      setHasUnpublishedChanges(
        res.page.status !== 'published' ||
          !latestSnapshotRef.current ||
          hasUnpublishedDraftChanges(doc, settings, latestSnapshotRef.current),
      );
      onDirtyChange(false);
      await onSaveSuccess(res.page);
      pushToast(t.builder.b22.savedToast, 'success');
    } catch {
      if (saveSeqRef.current === seq) setSaveStatus('error');
      pushToast(t.builder.b22.saveErrorToast, 'danger');
    }
  };

  const handleOpenPublish = () => {
    const warnings = validateBeforePublish(doc, settings, {
      formIds: new Set(refs.forms.map((f) => f.id)),
      appointmentTypeIds: new Set(refs.appointmentTypes.map((a) => a.id)),
      popupIds: new Set(refs.popups.map((p) => p.id)),
      siblingPageIds: new Set(siblingPages.map((p) => p.id)),
    });
    setPublishWarnings(warnings);
    setPublishModalOpen(true);
  };

  const handleConfirmPublish = async () => {
    clearPendingAutosave();
    const seq = ++saveSeqRef.current;
    setPublishing(true);
    try {
      const res = await publishPageSnapshot({
        page: currentPageRef.current,
        funnel,
        document: doc,
        settings,
        meta: { name: pageName, slug: pageSlug },
        userId: actorUserId,
      });
      currentPageRef.current = res.page;
      latestSnapshotRef.current = res.snapshot.content;
      if (saveSeqRef.current === seq) {
        setIsPublished(true);
        setHasUnpublishedChanges(false);
        setSaveStatus('saved');
        setLastSaveKind('manual');
        setRecoveryDraft(null);
        onDirtyChange(false);
      }
      setPublishModalOpen(false);
      await onSaveSuccess(res.page);
      pushToast(t.builder.b4.publishedToast, 'success');
    } catch {
      pushToast(t.builder.b22.saveErrorToast, 'danger');
    } finally {
      setPublishing(false);
    }
  };

  const handleRestoreVersion = async (version: PageVersion) => {
    clearPendingAutosave();
    const seq = ++saveSeqRef.current;
    setRestoringVersionId(version.id);
    pushHistory(null);
    try {
      const res = await restorePageVersion({
        page: currentPageRef.current,
        version,
        userId: actorUserId,
      });
      currentPageRef.current = res.page;
      snapshotRef.current = {
        doc: res.document,
        settings: res.settings,
        name: res.page.name,
        slug: res.page.slug,
      };
      if (saveSeqRef.current === seq) {
        setDoc(res.document);
        setSettings(res.settings);
        setPageName(res.page.name);
        setPageSlug(res.page.slug);
        setSaveStatus('saved');
        setLastSaveKind('manual');
        setRecoveryDraft(null);
        setHasUnpublishedChanges(
          res.page.status !== 'published' ||
            !latestSnapshotRef.current ||
            hasUnpublishedDraftChanges(res.document, res.settings, latestSnapshotRef.current),
        );
        onDirtyChange(false);
      }
      setHistoryOpen(false);
      await onSaveSuccess(res.page);
      pushToast(
        formatMessage(t.builder.b4.versionRestoredToast, {
          num: res.newVersion.version_number,
        }),
        'success',
      );
    } catch {
      pushToast(t.builder.b22.saveErrorToast, 'danger');
    } finally {
      setRestoringVersionId(null);
    }
  };

  const handleRestoreRecovery = () => {
    if (!recoveryDraft) return;
    pushHistory(null);
    setDoc(recoveryDraft.doc);
    setSettings(recoveryDraft.settings);
    setPageName(recoveryDraft.name);
    setPageSlug(recoveryDraft.slug);
    snapshotRef.current = {
      doc: recoveryDraft.doc,
      settings: recoveryDraft.settings,
      name: recoveryDraft.name,
      slug: recoveryDraft.slug,
    };
    setRecoveryDraft(null);
    markDirty();
    pushToast(t.builder.b4.recovery.restoredToast, 'success');
  };

  const handleDiscardRecovery = () => {
    clearLocalRecoveryCopy(page.id);
    setRecoveryDraft(null);
  };

  const handleDragStart = (event: DragStartEvent) => {
    const payload = event.active.data.current as DragPayload | undefined;
    if (payload) {
      setActiveDrag(payload);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDrag(null);
    if (!event.over) return;
    const payload = event.active.data.current as DragPayload | undefined;
    const target = event.over.data.current as DropTarget | undefined;
    if (!payload || !target) return;

    const res = applyDropOperation(doc, payload, target, locale);
    if (!res.changed) return;

    pushHistory(null);
    setDoc(res.document);
    if (res.activeNodeId) {
      setSelectedId(res.activeNodeId);
    }
    markDirty();
    pushToast(
      payload.source === 'catalog'
        ? t.builder.b23.toasts.inserted
        : t.builder.b23.toasts.moved,
      'neutral',
    );
    if (res.activeNodeId) {
      const nextId = res.activeNodeId;
      if (payload.source === 'catalog' && payload.itemKind === 'element') {
        void maybeAutoCreateLinkedForm(payload.elementType, nextId);
      }
      window.requestAnimationFrame(() => scrollToNode(nextId));
    }
  };

  const handleDragCancel = () => {
    setActiveDrag(null);
    pushToast(t.builder.b23.toasts.canceled, 'neutral');
  };

  const handleInsertTemplate = (resource: LibraryResource) => {
    const sourceDoc = extractPageDocumentFromResource(resource);
    if (!sourceDoc) return;
    pushHistory(null);
    const cloned = clonePageDocumentForInsert(sourceDoc);
    setDoc(cloned);
    if (cloned.settings) setSettings(cloned.settings);
    setSelectedId(cloned.sections[0]?.id ?? null);
    setLibraryOpen(false);
    markDirty();
  };

  const handleInsertBlock = (resource: LibraryResource) => {
    const sourceSection = extractBlockSection(resource);
    if (!sourceSection) return;
    pushHistory(null);
    const clonedSection = cloneSectionBlockForInsert(sourceSection);
    setDoc((prev) => ({
      ...prev,
      sections: [...prev.sections, clonedSection],
    }));
    setSelectedId(clonedSection.id);
    setLibraryOpen(false);
    markDirty();
    window.requestAnimationFrame(() => scrollToNode(clonedSection.id));
  };

  const handleSaveTemplateSubmit = async (values: {
    name: string;
    description: string;
    categoryId: string | null;
  }) => {
    setSavingLibraryItem(true);
    try {
      await savePageAsPersonalTemplate({
        organizationId: page.organization_id,
        name: values.name,
        description: values.description,
        categoryId: values.categoryId,
        locale,
        document: doc,
        settings,
      });
      setSaveTemplateOpen(false);
      pushToast(t.builder.b3.saveModal.savedTemplateToast, 'success');
    } finally {
      setSavingLibraryItem(false);
    }
  };

  const handleSaveBlockSubmit = async (values: {
    name: string;
    description: string;
    categoryId: string | null;
  }) => {
    if (!saveBlockSectionId) return;
    const section = doc.sections.find((s) => s.id === saveBlockSectionId);
    if (!section) return;
    setSavingLibraryItem(true);
    try {
      await saveSectionAsPersonalBlock({
        organizationId: page.organization_id,
        name: values.name,
        description: values.description,
        categoryId: values.categoryId,
        locale,
        section,
      });
      setSaveBlockSectionId(null);
      pushToast(t.builder.b3.saveModal.savedBlockToast, 'success');
    } finally {
      setSavingLibraryItem(false);
    }
  };

  const selectedLoc = useMemo(
    () => (selectedId ? locateNode(doc, selectedId) : null),
    [doc, selectedId],
  );
  const pendingDeleteLoc = useMemo(
    () => (pendingDeleteId ? locateNode(doc, pendingDeleteId) : null),
    [doc, pendingDeleteId],
  );
  const stats = useMemo(() => countDocumentNodes(doc), [doc]);
  const validation = useMemo(
    () => validatePageDocument(doc, FULL_CATALOG_ELEMENT_TYPES),
    [doc],
  );
  const warningCount = validation.issues.filter((i) => i.severity === 'warning').length;

  const normalizedQuery = catalogSearch.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const filteredByCategory = useMemo(() => {
    const map = new Map<CatalogCategoryId, typeof CATALOG_ELEMENTS>();
    for (const catId of CATALOG_CATEGORIES) {
      const items = CATALOG_ELEMENTS.filter((item) => {
        if (item.category !== catId) return false;
        if (!normalizedQuery) return true;
        const label = t.builder.b24.elementLabels[item.type].toLowerCase();
        return label.includes(normalizedQuery) || item.type.includes(normalizedQuery);
      });
      map.set(catId, items);
    }
    return map;
  }, [normalizedQuery, t.builder.b24.elementLabels]);

  const totalSearchMatches = useMemo(() => {
    let count = 0;
    for (const list of filteredByCategory.values()) count += list.length;
    return count;
  }, [filteredByCategory]);

  const deviceWidthClass =
    device === 'mobile'
      ? 'max-w-[390px]'
      : device === 'tablet'
        ? 'max-w-[768px]'
        : 'max-w-full';

  return (
    <div className="flex flex-col gap-3 min-h-[calc(100vh-112px)]">
      {/* Top Builder Toolbar */}
      <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary shrink-0">
            {t.builder.b4.badge}
          </span>
          {pageSelector}

          {/* Save status indicator */}
          <span
            className={cn(
              'inline-flex items-center gap-1.5 text-[12px] font-medium px-2 py-1 rounded-[6px]',
              saveStatus === 'saved' && 'text-success bg-[var(--success-bg)]',
              saveStatus === 'dirty' && 'warning-readable bg-[var(--warning-bg)]',
              saveStatus === 'saving' && 'text-text-secondary bg-surface-inset',
              saveStatus === 'error' && 'text-danger bg-[var(--danger-bg)]',
            )}
            title={t.builder.b4.autosaveHint}
          >
            {saveStatus === 'saving' && <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />}
            {saveStatus === 'saved' && <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
            {(saveStatus === 'dirty' || saveStatus === 'error') && (
              <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>
              {saveStatus === 'saved' && lastSaveKind === 'autosave'
                ? t.builder.b4.autosaveSaved
                : t.builder.b22.saveStates[saveStatus]}
            </span>
          </span>

          {/* Publication status badge */}
          <span
            className={cn(
              'inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-[var(--radius-pill)] shrink-0',
              isPublished && hasUnpublishedChanges && 'warning-readable bg-[var(--warning-bg)]',
              isPublished && !hasUnpublishedChanges && 'text-success bg-[var(--success-bg)]',
              !isPublished && 'text-text-secondary bg-surface-inset',
            )}
          >
            {isPublished && hasUnpublishedChanges
              ? t.builder.b4.unpublishedChanges
              : isPublished
                ? t.builder.b4.publishedStatus
                : t.builder.b4.draftStatus}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Undo / Redo (session history, Ctrl+Z / Ctrl+Y) */}
          <div
            className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset p-0.5"
            aria-label={formatMessage(t.builder.b25.historyCount, {
              past: history.past.length,
              future: history.future.length,
            })}
          >
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.past.length === 0}
              title={t.builder.b25.undoShortcut}
              aria-label={t.builder.b25.undo}
              className="inline-flex items-center justify-center h-7 w-7 rounded-[6px] text-text-primary hover:bg-surface-elevated disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={history.future.length === 0}
              title={t.builder.b25.redoShortcut}
              aria-label={t.builder.b25.redo}
              className="inline-flex items-center justify-center h-7 w-7 rounded-[6px] text-text-primary hover:bg-surface-elevated disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>

          {/* Device selector */}
          <div
            className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset p-0.5"
            aria-label={t.builder.b21.deviceLabel}
          >
            {(
              [
                { id: 'desktop', icon: Monitor, label: t.builder.b21.devices.desktop },
                { id: 'tablet', icon: Tablet, label: t.builder.b21.devices.tablet },
                { id: 'mobile', icon: Smartphone, label: t.builder.b21.devices.mobile },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                title={`${label} (${t.builder.b25.breakpointHints[id]})`}
                aria-label={label}
                className={cn(
                  'inline-flex items-center justify-center h-7 w-7 rounded-[6px] transition-colors cursor-pointer',
                  device === id
                    ? 'bg-surface-elevated text-text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setLibraryOpen(true)}
          >
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t.builder.b3.libraryButton}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenNewFunnel}
            title={t.builder.b3.newFunnelButton}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden xl:inline">{t.builder.b3.newFunnelButton}</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPreviewMode((prev) => !prev)}
          >
            {previewMode ? (
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            <span className="hidden sm:inline">
              {previewMode ? t.builder.b22.exitPreview : t.builder.b22.previewToggle}
            </span>
          </Button>

          {!previewMode && (
            <Button
              variant={showStructure ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setShowStructure((prev) => !prev)}
            >
              <PanelRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden md:inline">{t.builder.b22.structureToggle}</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenInspectorMode}
            title={t.builder.b22.modes.inspector}
          >
            <Code2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden xl:inline">JSON</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setHistoryOpen(true)}
            title={t.builder.b4.historyButton}
          >
            <History className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden xl:inline">{t.builder.b4.historyButton}</span>
          </Button>

          {funnel && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShareOpen(true)}
              title={t.builder.b4.shareButton}
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden xl:inline">{t.builder.b4.shareButton}</span>
            </Button>
          )}

          <Link
            href={draftPreviewHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-control)] border border-border-subtle bg-transparent text-[12px] font-medium text-text-secondary hover:text-text-primary hover:bg-state-hover transition-colors"
            title={t.builder.b4.openDraftPreview}
          >
            <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden 2xl:inline">{t.builder.b4.openDraftPreview}</span>
          </Link>

          <Link
            href={publicHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-control)] border border-border-default bg-transparent text-[12px] font-medium text-text-primary hover:bg-state-hover transition-colors"
            title={t.builder.b4.openPublishedPage}
          >
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden lg:inline">{t.builder.b4.openPublishedPage}</span>
          </Link>

          <Button
            variant="secondary"
            size="sm"
            loading={saveStatus === 'saving'}
            disabled={saveStatus === 'saving' || publishing}
            onClick={() => void handleSave()}
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>
              {saveStatus === 'saving' ? t.builder.b22.savingButton : t.builder.b22.saveButton}
            </span>
          </Button>

          <Button
            size="sm"
            loading={publishing}
            disabled={publishing || saveStatus === 'saving'}
            onClick={handleOpenPublish}
          >
            <Rocket className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>
              {publishing ? t.builder.b4.publishingButton : t.builder.b4.publishButton}
            </span>
          </Button>
        </div>
      </div>

      {/* Local crash-recovery banner */}
      {recoveryDraft && (
        <div
          role="status"
          className="rounded-[var(--radius-card)] border border-border-default bg-[var(--warning-bg)] warning-readable px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <RotateCcw className="h-4 w-4 mt-0.5 shrink-0" strokeWidth={1.75} />
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[13px] font-semibold">
                {t.builder.b4.recovery.bannerTitle}
              </span>
              <span className="text-[12px] opacity-90">
                {formatMessage(t.builder.b4.recovery.bannerBody, {
                  date: new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(recoveryDraft.savedAt)),
                })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button type="button" variant="secondary" size="sm" onClick={handleDiscardRecovery}>
              {t.builder.b4.recovery.discardAction}
            </Button>
            <Button type="button" size="sm" onClick={handleRestoreRecovery}>
              {t.builder.b4.recovery.restoreAction}
            </Button>
          </div>
        </div>
      )}

      {/* Main Builder Area */}
      {previewMode ? (
        /* Clean Preview Mode — hides panels, ribbons, selection outlines (Anexo C criterion #26) */
        <div className="flex-1 rounded-[var(--radius-card)] bg-surface-inset border border-border-subtle p-4 sm:p-6 overflow-auto">
          <div
            className={cn(
              'mx-auto w-full rounded-[var(--radius-card)] overflow-hidden border border-border-subtle shadow-[var(--shadow-card)] transition-all duration-200',
              deviceWidthClass,
            )}
          >
            <PageRenderer
              document={doc}
              settings={settings}
              device={device}
              locale={locale}
              funnelId={page.funnel_id}
              refs={refs}
              labels={t.builder.b21.rendererLabels}
              onPopupOpen={(_elId, popupId) => setPreviewPopupId(popupId)}
            />
          </div>
          <PopupRuntimeModal
            open={previewPopupId !== null}
            locale={locale}
            resource={
              previewPopupId
                ? refs.popups.find((p) => p.id === previewPopupId) ?? null
                : null
            }
            refs={refs}
            funnelId={page.funnel_id}
            device={device}
            onClose={() => setPreviewPopupId(null)}
          />
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
        <div
          className={cn(
            'flex-1 grid grid-cols-1 gap-3 min-h-[580px]',
            showStructure
              ? 'lg:grid-cols-[276px_minmax(0,1fr)_264px]'
              : 'lg:grid-cols-[276px_minmax(0,1fr)]',
          )}
        >
          {/* Left Panel: Page Settings / Full 20-Element Catalog / Contextual Inspector */}
          <aside className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring flex flex-col min-h-0 max-h-[calc(100vh-220px)] overflow-hidden">
            <div className="p-2 border-b border-border-subtle grid grid-cols-3 gap-1 bg-surface-header shrink-0">
              {(['page', 'add', 'inspector'] as const).map((tabKey) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setLeftTab(tabKey)}
                  className={cn(
                    'h-8 rounded-[6px] text-[12px] font-semibold transition-colors cursor-pointer',
                    leftTab === tabKey
                      ? 'bg-surface-elevated text-text-primary shadow-sm'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {t.builder.b24.leftTabs[tabKey]}
                </button>
              ))}
            </div>

            {leftTab === 'page' && (
              <PageSettingsPanel
                page={page}
                funnel={funnel}
                pageName={pageName}
                pageSlug={pageSlug}
                settings={settings}
                stylePresets={refs.stylePresets}
                publicHref={publicHref}
                onMetaChange={handleMetaChange}
                onSettingsChange={handleSettingsChange}
                onApplyPreset={handleApplyPreset}
                onSavePreset={handleSavePreset}
              />
            )}

            {leftTab === 'add' && (
              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
                {/* Live Search */}
                <div className="relative">
                  <Search
                    className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.5}
                  />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder={t.builder.b24.searchPlaceholder}
                    className="w-full h-8 pl-8 pr-7 rounded-[6px] border border-border-subtle bg-surface-card text-[12px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-strong"
                  />
                  {catalogSearch && (
                    <button
                      type="button"
                      onClick={() => setCatalogSearch('')}
                      aria-label={t.common.clear}
                      className="h-5 w-5 absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      <X className="h-3 w-3" strokeWidth={1.75} />
                    </button>
                  )}
                </div>

                {!isSearching && (
                  <p className="text-[11px] text-text-muted leading-snug">
                    {t.builder.b23.catalogDragHint}
                  </p>
                )}

                {/* Collapsible Structure category (8 variants) */}
                {!isSearching && (
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleCategory('structure')}
                      className="flex items-center justify-between py-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      <span>{t.builder.b24.categories.structure}</span>
                      {openCategories.has('structure') ? (
                        <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                    </button>

                    {openCategories.has('structure') && (
                      <div className="flex flex-col gap-2 pb-1">
                        <div className="grid grid-cols-2 gap-1.5">
                          {STRUCTURE_VARIANTS.map((cols) => {
                            const label = formatMessage(t.builder.b22.sectionOption, { count: cols });
                            return (
                              <CatalogDraggableItem
                                key={`sec-${cols}`}
                                id={`catalog:section:${cols}`}
                                payload={{
                                  source: 'catalog',
                                  itemKind: 'section',
                                  columns: cols,
                                  label: `${t.builder.b22.nodeNames.section} (${label})`,
                                }}
                                onClick={() => handleAddSection(cols)}
                                title={t.builder.b23.dragHandle}
                                className="h-8 px-2 rounded-[6px] border border-border-subtle bg-surface-card hover:bg-state-hover text-[11px] font-medium text-text-primary inline-flex items-center justify-center gap-1 transition-colors"
                              >
                                <Layers
                                  className="h-3 w-3 shrink-0"
                                  style={{ color: 'var(--editor-select-section)' }}
                                  strokeWidth={1.5}
                                />
                                <span>{label}</span>
                              </CatalogDraggableItem>
                            );
                          })}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {STRUCTURE_VARIANTS.map((cols) => {
                            const label = formatMessage(t.builder.b22.innerColumnOption, { count: cols });
                            return (
                              <CatalogDraggableItem
                                key={`ic-${cols}`}
                                id={`catalog:inner_columns:${cols}`}
                                payload={{
                                  source: 'catalog',
                                  itemKind: 'inner_columns',
                                  columns: cols,
                                  label,
                                }}
                                onClick={() => handleAddInnerColumns(cols)}
                                title={t.builder.b23.dragHandle}
                                className="h-8 px-1.5 rounded-[6px] border border-border-subtle bg-surface-card hover:bg-state-hover text-[11px] font-medium text-text-primary inline-flex items-center justify-center gap-1 transition-colors"
                              >
                                <Columns2
                                  className="h-3 w-3 shrink-0 text-text-muted"
                                  strokeWidth={1.5}
                                />
                                <span className="truncate">{label}</span>
                              </CatalogDraggableItem>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Collapsible 5 Element Categories (20 elements) */}
                {CATALOG_CATEGORIES.map((catId) => {
                  const items = filteredByCategory.get(catId) ?? [];
                  if (isSearching && items.length === 0) return null;
                  const isOpen = isSearching || openCategories.has(catId);

                  return (
                    <div key={catId} className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleCategory(catId)}
                        className="flex items-center justify-between py-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted hover:text-text-primary cursor-pointer"
                      >
                        <span>
                          {t.builder.b24.categories[catId]} ({items.length})
                        </span>
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                        )}
                      </button>

                      {isOpen && (
                        <div className="flex flex-col gap-1 pb-1">
                          {items.map((def) => {
                            const label = t.builder.b24.elementLabels[def.type];
                            return (
                              <CatalogDraggableItem
                                key={def.type}
                                id={`catalog:element:${def.type}`}
                                payload={{
                                  source: 'catalog',
                                  itemKind: 'element',
                                  elementType: def.type,
                                  label,
                                }}
                                onClick={() => handleAddElement(def.type)}
                                title={t.builder.b23.dragHandle}
                                className="h-8 px-2.5 rounded-[6px] border border-border-subtle bg-surface-card hover:bg-state-hover text-[12px] font-medium text-text-primary inline-flex items-center justify-between gap-2 transition-colors"
                              >
                                <span className="inline-flex items-center gap-2 min-w-0">
                                  <CatalogElementIcon type={def.type} />
                                  <span className="truncate">{label}</span>
                                </span>
                                <Plus className="h-3 w-3 text-text-muted shrink-0" strokeWidth={1.5} />
                              </CatalogDraggableItem>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {isSearching && totalSearchMatches === 0 && (
                  <p className="py-6 text-center text-[12px] text-text-muted">
                    {formatMessage(t.builder.b24.searchEmpty, { query: catalogSearch.trim() })}
                  </p>
                )}

                <div className="mt-auto pt-3 border-t border-border-subtle flex flex-col gap-1 text-[11px] text-text-muted">
                  <span className="tabular-nums">
                    {formatMessage(t.builder.b22.statsSummary, {
                      sections: stats.sections,
                      columns: stats.columns,
                      elements: stats.elements,
                    })}
                  </span>
                  <span>
                    {t.builder.b21.schemaVersionLabel}: v{CURRENT_SCHEMA_VERSION}
                    {warningCount > 0 ? ` · ${warningCount} ${t.builder.b21.issueSeverityWarning.toLowerCase()}` : ''}
                  </span>
                </div>
              </div>
            )}

            {leftTab === 'inspector' && (
              <NodeInspector
                doc={doc}
                location={selectedLoc}
                device={device}
                siblingPages={siblingPages}
                refs={refs}
                onUpdateProps={handleUpdateProps}
                onResetDeviceOverrides={handleResetDeviceOverrides}
                onUpdateVisibility={handleUpdateVisibility}
                onUpdateColumnWidths={handleUpdateColumnWidths}
                onMove={handleMove}
                onDuplicate={handleDuplicate}
                onDelete={handleRequestDelete}
              />
            )}
          </aside>

          {/* Central Editable Canvas */}
          <div
            ref={canvasScrollRef}
            onClick={() => setSelectedId(null)}
            className="rounded-[var(--radius-card)] bg-surface-inset border border-border-subtle p-4 sm:p-6 overflow-y-auto overflow-x-auto max-h-[calc(100vh-220px)] min-h-[540px] flex flex-col gap-2.5"
          >
            {/* Editor-only active device & cascade indicator (hidden in preview mode) */}
            <div className="mx-auto w-full flex items-center justify-between gap-2 text-[11px] text-text-muted px-1">
              <span className="inline-flex items-center gap-1.5 font-medium text-text-secondary">
                {device === 'desktop' && <Monitor className="h-3.5 w-3.5" strokeWidth={1.5} />}
                {device === 'tablet' && <Tablet className="h-3.5 w-3.5" strokeWidth={1.5} />}
                {device === 'mobile' && <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} />}
                <span>
                  {t.builder.b21.devices[device]} · {t.builder.b25.breakpointHints[device]}
                </span>
              </span>
              <span className="tabular-nums hidden sm:inline">
                {formatMessage(t.builder.b25.historyCount, {
                  past: history.past.length,
                  future: history.future.length,
                })}
              </span>
            </div>

            <div
              className={cn(
                'mx-auto w-full rounded-[var(--radius-card)] overflow-visible border border-border-subtle shadow-[var(--shadow-card)] transition-all duration-200',
                deviceWidthClass,
              )}
            >
              <EditableCanvas
                document={doc}
                settings={settings}
                device={device}
                locale={locale}
                funnelId={page.funnel_id}
                refs={refs}
                selectedId={selectedId}
                activeDrag={activeDrag}
                onSelect={(id) => handleSelect(id)}
                onMove={handleMove}
                onDuplicate={handleDuplicate}
                onRequestDelete={handleRequestDelete}
                onSaveSectionAsBlock={(sectionId) => setSaveBlockSectionId(sectionId)}
              />
            </div>
          </div>

          {/* Right Panel: Synchronized Structure Browser */}
          {showStructure && (
            <aside className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring flex flex-col min-h-0 max-h-[calc(100vh-220px)] overflow-hidden">
              <StructureTree
                pageName={pageName}
                document={doc}
                selectedId={selectedId}
                activeDrag={activeDrag}
                onSelect={handleSelect}
                onMove={handleMove}
                onDuplicate={handleDuplicate}
                onRequestDelete={handleRequestDelete}
              />
            </aside>
          )}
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
              <span className="text-[10px] font-medium opacity-80">
                · {t.builder.b23.cancelHint}
              </span>
            </div>
          ) : null}
        </DragOverlay>
        </DndContext>
      )}

      {/* Quiet contextual notes */}
      <div className="flex flex-col sm:flex-row gap-2 text-[11px] text-text-muted">
        <span className="flex-1 rounded-[var(--radius-control)] bg-surface-panel px-3 py-2">
          {t.builder.b22.draftOnlyNote}
        </span>
        <span className="flex-1 rounded-[var(--radius-control)] bg-surface-panel px-3 py-2">
          {t.builder.b4.nextBlockNote}
        </span>
      </div>

      {/* Confirm delete only for container nodes (sections / inner_columns) */}
      <ConfirmDialog
        open={pendingDeleteId !== null}
        title={t.builder.b22.deleteConfirm.title}
        description={
          pendingDeleteLoc?.kind === 'section'
            ? t.builder.b22.deleteConfirm.sectionBody
            : t.builder.b22.deleteConfirm.innerColumnsBody
        }
        confirmLabel={t.builder.b22.deleteConfirm.confirm}
        cancelLabel={t.common.cancel}
        destructive
        onConfirm={() => {
          if (pendingDeleteId) executeDelete(pendingDeleteId);
        }}
        onCancel={() => setPendingDeleteId(null)}
      />

      {/* Library Modal (Templates / Blocks / Pop-ups / Favorites) */}
      {libraryOpen && session?.user.id && (
        <LibraryBrowser
          mode="modal"
          organizationId={page.organization_id}
          userId={session.user.id}
          locale={locale}
          refs={refs}
          onInsertTemplate={handleInsertTemplate}
          onInsertBlock={handleInsertBlock}
          onSaveCurrentPage={() => {
            setLibraryOpen(false);
            setSaveTemplateOpen(true);
          }}
          onOpenNewFunnel={() => {
            setLibraryOpen(false);
            onOpenNewFunnel();
          }}
          onLibraryChanged={refreshReferences}
          onClose={() => setLibraryOpen(false)}
        />
      )}

      {/* Save Page as Personal Template */}
      <SaveLibraryResourceModal
        open={saveTemplateOpen}
        mode="template"
        initialName={pageName}
        categories={libraryCategories.filter((c) => c.resource_type === 'template')}
        saving={savingLibraryItem}
        onSave={handleSaveTemplateSubmit}
        onCancel={() => setSaveTemplateOpen(false)}
      />

      {/* Save Section as Personal Block */}
      <SaveLibraryResourceModal
        open={saveBlockSectionId !== null}
        mode="block"
        initialName={t.builder.b22.nodeNames.section}
        categories={libraryCategories.filter((c) => c.resource_type === 'block')}
        saving={savingLibraryItem}
        onSave={handleSaveBlockSubmit}
        onCancel={() => setSaveBlockSectionId(null)}
      />

      {/* Publish confirmation modal (non-blocking pre-publish checks) */}
      <PublishConfirmModal
        open={publishModalOpen}
        warnings={publishWarnings}
        publishing={publishing}
        onConfirm={handleConfirmPublish}
        onCancel={() => setPublishModalOpen(false)}
      />

      {/* Version history modal (separate from session undo/redo) */}
      <VersionHistoryModal
        open={historyOpen}
        organizationId={page.organization_id}
        pageId={page.id}
        locale={locale}
        restoringId={restoringVersionId}
        onRestore={handleRestoreVersion}
        onClose={() => setHistoryOpen(false)}
      />

      {/* Share funnel modal (Anexo A §7 copy matrix) */}
      {funnel && (
        <ShareFunnelModal
          open={shareOpen}
          organizationId={page.organization_id}
          funnelId={funnel.id}
          funnelName={funnel.name}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}

export function BuilderWorkspace({
  funnels,
  funnelPages,
  onDataChanged,
  onGoToPlans,
  initialSelectedPageId,
}: BuilderWorkspaceProps) {
  const { session, locale, t } = useApp();
  const [mode, setMode] = useState<'editor' | 'inspector'>('editor');
  const [isDirty, setIsDirty] = useState(false);
  const [pendingSwitchPageId, setPendingSwitchPageId] = useState<string | null>(null);
  const [newFunnelOpen, setNewFunnelOpen] = useState(false);

  const funnelById = useMemo(() => {
    const map = new Map<string, Funnel>();
    for (const f of funnels) map.set(f.id, f);
    return map;
  }, [funnels]);

  const sortedPages = useMemo(
    () =>
      [...funnelPages].sort((a, b) => {
        const fa = funnelById.get(a.funnel_id)?.name ?? '';
        const fb = funnelById.get(b.funnel_id)?.name ?? '';
        if (fa !== fb) return fa.localeCompare(fb);
        return a.position - b.position;
      }),
    [funnelPages, funnelById],
  );

  const [selectedPageId, setSelectedPageId] = useState<string>(
    () => initialSelectedPageId || sortedPages[0]?.id || '',
  );

  const activePage =
    sortedPages.find((p) => p.id === selectedPageId) ?? sortedPages[0] ?? null;

  const migrated = useMemo(() => {
    if (!activePage) return null;
    return migratePageDocument(
      activePage.draft_content,
      activePage.settings,
      activePage.name,
    );
  }, [activePage]);

  const requestPageChange = (nextId: string) => {
    if (nextId === activePage?.id) return;
    if (isDirty) {
      setPendingSwitchPageId(nextId);
      return;
    }
    setSelectedPageId(nextId);
  };

  if (mode === 'inspector' || !activePage || !migrated?.document) {
    return (
      <div className="flex flex-col gap-4">
        {activePage && migrated?.document && (
          <div className="flex items-center justify-between gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setMode('editor')}
            >
              {t.builder.b22.modes.editor}
            </Button>
          </div>
        )}
        <B21PreviewWorkbench funnels={funnels} funnelPages={funnelPages} />
      </div>
    );
  }

  const pageSelector = (
    <div className="flex items-center gap-2 min-w-0">
      <label
        htmlFor="b22-page-select"
        className="text-[12px] font-medium text-text-secondary hidden sm:inline shrink-0"
      >
        {t.builder.b22.pageLabel}
      </label>
      <select
        id="b22-page-select"
        value={activePage.id}
        onChange={(e) => requestPageChange(e.target.value)}
        className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] font-medium text-text-primary max-w-[240px] focus:outline-none focus:border-border-strong"
      >
        {sortedPages.map((p) => {
          const f = funnelById.get(p.funnel_id);
          return (
            <option key={p.id} value={p.id}>
              {f ? `${f.name} / ` : ''}
              {p.name}
            </option>
          );
        })}
      </select>
    </div>
  );

  return (
    <>
      <PageEditorSession
        key={activePage.id}
        page={activePage}
        funnel={funnelById.get(activePage.funnel_id)}
        siblingPages={sortedPages.filter((p) => p.funnel_id === activePage.funnel_id)}
        initialDoc={migrated.document}
        initialSettings={migrated.settings}
        onSaveSuccess={async () => {
          await onDataChanged();
        }}
        onDirtyChange={setIsDirty}
        pageSelector={pageSelector}
        onOpenInspectorMode={() => setMode('inspector')}
        onOpenNewFunnel={() => setNewFunnelOpen(true)}
      />

      {session?.organization.id && session?.user.id && (
        <CreateFunnelModal
          open={newFunnelOpen}
          organizationId={session.organization.id}
          userId={session.user.id}
          locale={locale}
          onCreated={async (_funnel, pages) => {
            await onDataChanged();
            setIsDirty(false);
            if (pages[0]) setSelectedPageId(pages[0].id);
          }}
          onGoToPlans={onGoToPlans}
          onClose={() => setNewFunnelOpen(false)}
        />
      )}

      <ConfirmDialog
        open={pendingSwitchPageId !== null}
        title={t.builder.b22.unsavedSwitchWarningTitle}
        description={t.builder.b22.unsavedSwitchWarningBody}
        confirmLabel={t.builder.b22.unsavedSwitchConfirm}
        cancelLabel={t.common.cancel}
        destructive
        onConfirm={() => {
          if (pendingSwitchPageId) {
            setIsDirty(false);
            setSelectedPageId(pendingSwitchPageId);
          }
          setPendingSwitchPageId(null);
        }}
        onCancel={() => setPendingSwitchPageId(null)}
      />
    </>
  );
}
