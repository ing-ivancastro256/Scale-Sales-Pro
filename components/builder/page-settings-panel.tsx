'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Save } from 'lucide-react';
import type { Funnel, FunnelPage, StylePreset } from '@/types/database';
import type { PageSettings } from '@/domain/builder/schema';
import { PAGE_FONT_OPTIONS } from '@/domain/builder/catalog';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import {
  ColorField,
  CompactInput,
  CompactSelect,
  CompactTextarea,
  FieldRow,
  InspectorSection,
  SpacingInputs,
} from './inspector-controls';

interface PageSettingsPanelProps {
  page: FunnelPage;
  funnel: Funnel | undefined;
  pageName: string;
  pageSlug: string;
  settings: PageSettings;
  stylePresets: StylePreset[];
  publicHref: string;
  onMetaChange: (patch: { name?: string; slug?: string }) => void;
  onSettingsChange: (next: PageSettings) => void;
  onApplyPreset: (preset: StylePreset) => void;
  onSavePreset: (name: string) => Promise<void>;
}

export function PageSettingsPanel({
  page,
  funnel,
  pageName,
  pageSlug,
  settings,
  stylePresets,
  publicHref,
  onMetaChange,
  onSettingsChange,
  onApplyPreset,
  onSavePreset,
}: PageSettingsPanelProps) {
  const { t } = useApp();
  const pt = t.builder.b24.pageTab;
  const ft = t.builder.b24.fields;
  const [presetName, setPresetName] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);

  const updateTypo = (
    key: 'body' | 'h1' | 'h2' | 'h3' | 'h4',
    patch: Partial<PageSettings['typography']['body']>,
  ) => {
    onSettingsChange({
      ...settings,
      typography: {
        ...settings.typography,
        [key]: { ...settings.typography[key], ...patch },
      },
    });
  };

  const handleSavePresetClick = async () => {
    if (!presetName.trim()) return;
    setSavingPreset(true);
    try {
      await onSavePreset(presetName.trim());
      setPresetName('');
    } finally {
      setSavingPreset(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-4">
      <InspectorSection title={pt.groups.general}>
        <FieldRow label={pt.pageName}>
          <CompactInput
            type="text"
            value={pageName}
            onChange={(e) => onMetaChange({ name: e.target.value })}
          />
        </FieldRow>
        <FieldRow label={pt.pageSlug}>
          <CompactInput
            type="text"
            value={pageSlug}
            onChange={(e) => onMetaChange({ slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })}
            className="font-mono"
          />
        </FieldRow>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-[6px] bg-surface-panel px-2 py-1.5 flex flex-col gap-0.5">
            <span className="text-text-muted">{pt.pageType}</span>
            <span className="font-medium text-text-primary capitalize">{page.page_type}</span>
          </div>
          <div className="rounded-[6px] bg-surface-panel px-2 py-1.5 flex flex-col gap-0.5">
            <span className="text-text-muted">{pt.status}</span>
            <span className="font-medium text-text-primary capitalize">{page.status}</span>
          </div>
        </div>
        {funnel && (
          <div className="rounded-[6px] bg-surface-panel px-2 py-1.5 flex flex-col gap-0.5 text-[11px]">
            <span className="text-text-muted">{pt.funnel}</span>
            <span className="font-medium text-text-primary truncate">{funnel.name}</span>
          </div>
        )}
      </InspectorSection>

      <InspectorSection title={pt.groups.seo}>
        <FieldRow label={pt.seoTitle}>
          <CompactInput
            type="text"
            value={settings.seo.title}
            onChange={(e) =>
              onSettingsChange({
                ...settings,
                seo: { ...settings.seo, title: e.target.value },
              })
            }
          />
        </FieldRow>
        <FieldRow label={pt.seoDescription}>
          <CompactTextarea
            value={settings.seo.description}
            onChange={(e) =>
              onSettingsChange({
                ...settings,
                seo: { ...settings.seo, description: e.target.value },
              })
            }
          />
        </FieldRow>
        <FieldRow label={pt.seoImage}>
          <CompactInput
            type="url"
            value={settings.seo.share_image ?? ''}
            placeholder="https://..."
            onChange={(e) =>
              onSettingsChange({
                ...settings,
                seo: {
                  ...settings.seo,
                  share_image: e.target.value.trim() ? e.target.value : null,
                },
              })
            }
          />
        </FieldRow>
      </InspectorSection>

      <InspectorSection title={pt.groups.canvas}>
        <FieldRow label={ft.widthMode}>
          <CompactSelect
            value={settings.canvas.mode}
            onChange={(e) =>
              onSettingsChange({
                ...settings,
                canvas: {
                  ...settings.canvas,
                  mode: e.target.value === 'full' ? 'full' : 'boxed',
                },
              })
            }
          >
            <option value="boxed">{ft.widthBoxed}</option>
            <option value="full">{ft.widthFull}</option>
          </CompactSelect>
        </FieldRow>
        {settings.canvas.mode === 'boxed' && (
          <FieldRow label={ft.maxWidth}>
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-3 gap-1">
                {[960, 1100, 1280].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      onSettingsChange({
                        ...settings,
                        canvas: { ...settings.canvas, max_width: preset },
                      })
                    }
                    className={`h-7 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                      settings.canvas.max_width === preset
                        ? 'border-border-strong bg-state-active text-text-primary'
                        : 'border-border-subtle bg-surface-card text-text-secondary hover:bg-state-hover'
                    }`}
                  >
                    {preset}px
                  </button>
                ))}
              </div>
              <CompactInput
                type="number"
                min={320}
                max={2000}
                value={settings.canvas.max_width}
                onChange={(e) =>
                  onSettingsChange({
                    ...settings,
                    canvas: {
                      ...settings.canvas,
                      max_width: Math.max(320, Number(e.target.value) || 1100),
                    },
                  })
                }
              />
            </div>
          </FieldRow>
        )}
        <SpacingInputs
          label={ft.padding}
          value={settings.canvas.padding}
          labels={ft.sides}
          onChange={(padding) =>
            onSettingsChange({
              ...settings,
              canvas: { ...settings.canvas, padding },
            })
          }
        />
      </InspectorSection>

      <InspectorSection title={pt.groups.colors}>
        <ColorField
          label={ft.bgColor}
          value={settings.background.color}
          fallback="#FFFFFF"
          onChange={(color) =>
            onSettingsChange({
              ...settings,
              background: { ...settings.background, color },
            })
          }
        />
        <ColorField
          label={pt.textColor}
          value={settings.colors.text}
          fallback="#0D0D0D"
          onChange={(text) =>
            onSettingsChange({
              ...settings,
              colors: { ...settings.colors, text },
            })
          }
        />
        <ColorField
          label={pt.secondaryText}
          value={settings.colors.text_secondary ?? '#5D5D5D'}
          fallback="#5D5D5D"
          onChange={(text_secondary) =>
            onSettingsChange({
              ...settings,
              colors: { ...settings.colors, text_secondary },
            })
          }
        />
        <ColorField
          label={pt.primaryColor}
          value={settings.colors.primary}
          fallback="#181818"
          onChange={(primary) =>
            onSettingsChange({
              ...settings,
              colors: { ...settings.colors, primary },
            })
          }
        />
        <ColorField
          label={pt.primaryText}
          value={settings.colors.primary_text ?? '#FFFFFF'}
          fallback="#FFFFFF"
          onChange={(primary_text) =>
            onSettingsChange({
              ...settings,
              colors: { ...settings.colors, primary_text },
            })
          }
        />
      </InspectorSection>

      <InspectorSection title={pt.groups.typography}>
        {(['body', 'h1', 'h2', 'h3', 'h4'] as const).map((key) => {
          const spec = settings.typography[key];
          return (
            <div key={key} className="rounded-[6px] bg-surface-panel p-2 flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-text-primary uppercase">
                {key === 'body' ? pt.bodyLabel : key}
              </span>
              <div className="grid grid-cols-[1fr_64px] gap-1.5">
                <CompactSelect
                  value={spec.font}
                  onChange={(e) => updateTypo(key, { font: e.target.value })}
                >
                  {PAGE_FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </CompactSelect>
                <CompactInput
                  type="number"
                  min={10}
                  max={96}
                  value={spec.size}
                  aria-label={`${key} ${ft.fontSize}`}
                  onChange={(e) =>
                    updateTypo(key, { size: Math.max(10, Number(e.target.value) || 16) })
                  }
                  className="px-1.5 text-center tabular-nums"
                />
              </div>
            </div>
          );
        })}
      </InspectorSection>

      <InspectorSection title={pt.groups.borders}>
        <FieldRow label={ft.borderRadius}>
          <CompactInput
            type="number"
            min={0}
            max={48}
            value={settings.borders.radius}
            onChange={(e) =>
              onSettingsChange({
                ...settings,
                borders: { radius: Math.max(0, Number(e.target.value) || 0) },
              })
            }
          />
        </FieldRow>
        <FieldRow label={ft.bgImage}>
          <CompactInput
            type="url"
            value={settings.background.image ?? ''}
            placeholder="https://..."
            onChange={(e) =>
              onSettingsChange({
                ...settings,
                background: {
                  ...settings.background,
                  image: e.target.value.trim() ? e.target.value : null,
                },
              })
            }
          />
        </FieldRow>
      </InspectorSection>

      <InspectorSection title={pt.groups.presets}>
        <FieldRow label={pt.presetSelect}>
          <CompactSelect
            defaultValue=""
            onChange={(e) => {
              const found = stylePresets.find((p) => p.id === e.target.value);
              if (found) onApplyPreset(found);
              e.target.value = '';
            }}
          >
            <option value="">{pt.presetNone}</option>
            {stylePresets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </CompactSelect>
        </FieldRow>
        <div className="flex gap-1.5">
          <CompactInput
            type="text"
            value={presetName}
            placeholder={pt.presetNamePlaceholder}
            onChange={(e) => setPresetName(e.target.value)}
          />
          <Button
            size="sm"
            variant="secondary"
            disabled={!presetName.trim() || savingPreset}
            onClick={() => void handleSavePresetClick()}
            title={pt.presetSave}
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Button>
        </div>
      </InspectorSection>

      <InspectorSection title={pt.groups.tracking}>
        <p className="text-[11px] leading-relaxed text-text-muted">{pt.trackingNote}</p>
      </InspectorSection>

      <InspectorSection title={pt.groups.publish}>
        <p className="text-[11px] leading-relaxed text-text-muted">{pt.publishNote}</p>
        <Link
          href={publicHref}
          className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[var(--radius-control)] border border-border-default text-[12px] font-medium text-text-primary hover:bg-state-hover transition-colors"
        >
          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>{pt.openPublic}</span>
        </Link>
      </InspectorSection>
    </div>
  );
}
