'use client';

import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Monitor,
  Plus,
  RotateCcw,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import type { FunnelPage } from '@/types/database';
import {
  ICON_CHOICES,
  PAGE_FONT_OPTIONS,
  makeElementId,
  type AllowedIconName,
  type BulletListItem,
  type FaqItem,
  type RichTextBlock,
  type SocialLinkItem,
  type SocialNetworkKey,
} from '@/domain/builder/catalog';
import {
  canReorderOrDelete,
  type NodeLocation,
} from '@/domain/builder/operations';
import {
  resolveResponsiveProps,
  type ButtonAction,
  type ColumnNode,
  type DeviceMode,
  type ElementNode,
  type InnerColumnNode,
  type InnerColumnsNode,
  type PageDocument,
  type ResponsiveOverrides,
  type SectionNode,
  type VisibilityConfig,
} from '@/domain/builder/schema';
import type { BuilderReferences } from '@/services/builder';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';
import {
  ColorField,
  CompactInput,
  CompactSelect,
  CompactTextarea,
  FieldRow,
  InspectorSection,
  SpacingInputs,
  ToggleRow,
} from './inspector-controls';
import { cn } from '@/lib/utils';

type InspectorTab = 'content' | 'style' | 'advanced';

interface NodeInspectorProps {
  doc: PageDocument;
  location: NodeLocation | null;
  device: DeviceMode;
  siblingPages: FunnelPage[];
  refs: BuilderReferences;
  onUpdateProps: (nodeId: string, patch: Record<string, unknown>) => void;
  onResetDeviceOverrides: (
    nodeId: string,
    targetDevice: 'tablet' | 'mobile',
    keys?: string[],
  ) => void;
  onUpdateVisibility: (nodeId: string, vis: VisibilityConfig) => void;
  onUpdateColumnWidths: (containerId: string, widths: number[]) => void;
  onMove: (id: string, dir: 'up' | 'down') => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

export function NodeInspector({
  doc,
  location,
  device,
  siblingPages,
  refs,
  onUpdateProps,
  onResetDeviceOverrides,
  onUpdateVisibility,
  onUpdateColumnWidths,
  onMove,
  onDuplicate,
  onDelete,
}: NodeInspectorProps) {
  const { t } = useApp();
  const ft = t.builder.b24.fields;
  const elLabels = t.builder.b24.elementLabels;
  const rText = t.builder.b25;
  const [tab, setTab] = useState<InspectorTab>('content');

  if (!location) {
    return (
      <div className="flex-1 overflow-y-auto p-4 flex flex-col items-center justify-center text-center gap-2">
        <span className="text-[13px] font-semibold text-text-primary">
          {t.builder.b22.selection.emptyTitle}
        </span>
        <p className="text-[12px] text-text-secondary leading-relaxed">
          {t.builder.b24.inspectorEmpty}
        </p>
      </div>
    );
  }

  const node = location.node;
  const responsiveOverrides =
    'responsive' in node ? (node.responsive as ResponsiveOverrides | undefined) : undefined;
  const baseProps = (node.props ?? {}) as Record<string, unknown>;
  const rawProps = resolveResponsiveProps(baseProps, responsiveOverrides, device);
  const activeDeviceOverrideKeys =
    device === 'desktop'
      ? []
      : Object.keys(responsiveOverrides?.[device] ?? {});
  const deviceLabel = t.builder.b21.devices[device];
  const vis: VisibilityConfig = {
    desktop: true,
    tablet: true,
    mobile: true,
    ...('visibility' in node && node.visibility ? node.visibility : {}),
  };

  const setProp = (key: string, value: unknown) => {
    onUpdateProps(location.id, { [key]: value });
  };

  const displayTitle =
    location.kind === 'element'
      ? elLabels[(node as ElementNode).type as keyof typeof elLabels] ?? (node as ElementNode).type
      : t.builder.b22.nodeNames[location.kind];

  const renderAlignSelect = (fallback = 'left', withJustify = false) => (
    <FieldRow label={ft.align}>
      <CompactSelect
        value={typeof rawProps.align === 'string' ? rawProps.align : fallback}
        onChange={(e) => setProp('align', e.target.value)}
      >
        <option value="left">{ft.alignLeft}</option>
        <option value="center">{ft.alignCenter}</option>
        <option value="right">{ft.alignRight}</option>
        {withJustify && <option value="justify">{ft.alignJustify}</option>}
      </CompactSelect>
    </FieldRow>
  );

  const renderCommonAdvanced = () => (
    <>
      <InspectorSection title={ft.padding}>
        <SpacingInputs
          label={ft.padding}
          value={rawProps.padding as { top?: number; right?: number; bottom?: number; left?: number } | undefined}
          labels={ft.sides}
          onChange={(padding) => setProp('padding', padding)}
        />
        <SpacingInputs
          label={ft.margin}
          value={rawProps.margin as { top?: number; right?: number; bottom?: number; left?: number } | undefined}
          labels={ft.sides}
          onChange={(margin) => setProp('margin', margin)}
        />
      </InspectorSection>

      <InspectorSection title={ft.visibilityTitle}>
        <ToggleRow
          label={ft.showDesktop}
          checked={vis.desktop !== false}
          onChange={(desktop) => onUpdateVisibility(location.id, { ...vis, desktop })}
        />
        <ToggleRow
          label={ft.showTablet}
          checked={vis.tablet !== false}
          onChange={(tablet) => onUpdateVisibility(location.id, { ...vis, tablet })}
        />
        <ToggleRow
          label={ft.showMobile}
          checked={vis.mobile !== false}
          onChange={(mobile) => onUpdateVisibility(location.id, { ...vis, mobile })}
        />
      </InspectorSection>

      {canReorderOrDelete(location.kind) && (
        <InspectorSection title={t.builder.b22.selection.actionsTitle}>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              disabled={location.index === 0}
              onClick={() => onMove(location.id, 'up')}
            >
              <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.builder.b22.ribbon.moveUp}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={location.index === location.siblingCount - 1}
              onClick={() => onMove(location.id, 'down')}
            >
              <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.builder.b22.ribbon.moveDown}</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onDuplicate(location.id)}>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.builder.b22.ribbon.duplicate}</span>
            </Button>
            <Button variant="danger" size="sm" onClick={() => onDelete(location.id)}>
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.builder.b22.ribbon.delete}</span>
            </Button>
          </div>
        </InspectorSection>
      )}

      <div className="flex flex-col gap-0.5 text-[11px] text-text-muted">
        <span>{t.builder.b22.selection.nodeIdLabel}</span>
        <code className="font-mono bg-surface-inset px-2 py-1 rounded text-text-primary break-all">
          {location.id}
        </code>
      </div>
    </>
  );

  const renderSectionOrInnerContent = (container: SectionNode | InnerColumnsNode) => {
    const widths = container.columns.map((c) => c.props.width || Math.round(100 / container.columns.length));
    return (
      <>
        <InspectorSection title={ft.columnProportions}>
          {widths.map((w, idx) => (
            <FieldRow key={container.columns[idx].id} label={formatMessage(ft.colWidth, { n: idx + 1 })}>
              <CompactInput
                type="number"
                min={10}
                max={100}
                value={w}
                onChange={(e) => {
                  const next = [...widths];
                  next[idx] = Math.max(10, Math.min(100, Number(e.target.value) || 25));
                  onUpdateColumnWidths(container.id, next);
                }}
              />
            </FieldRow>
          ))}
          {container.columns.length === 2 && (
            <div className="grid grid-cols-3 gap-1">
              {[
                [50, 50],
                [60, 40],
                [40, 60],
              ].map(([a, b]) => (
                <button
                  key={`${a}-${b}`}
                  type="button"
                  onClick={() => onUpdateColumnWidths(container.id, [a, b])}
                  className="h-7 rounded-[6px] border border-border-subtle bg-surface-card hover:bg-state-hover text-[11px] text-text-secondary cursor-pointer"
                >
                  {a}/{b}
                </button>
              ))}
            </div>
          )}
        </InspectorSection>
        <InspectorSection title={ft.gap}>
          {location.kind === 'section' && (
            <>
              <FieldRow label={ft.widthMode}>
                <CompactSelect
                  value={rawProps.width_mode === 'full' ? 'full' : 'boxed'}
                  onChange={(e) => setProp('width_mode', e.target.value)}
                >
                  <option value="boxed">{ft.widthBoxed}</option>
                  <option value="full">{ft.widthFull}</option>
                </CompactSelect>
              </FieldRow>
              <FieldRow label={ft.maxWidth}>
                <CompactInput
                  type="number"
                  min={320}
                  max={1800}
                  value={typeof rawProps.max_width === 'number' ? rawProps.max_width : 1040}
                  onChange={(e) => setProp('max_width', Number(e.target.value) || 1040)}
                />
              </FieldRow>
            </>
          )}
          <FieldRow label={ft.gap}>
            <CompactInput
              type="number"
              min={0}
              max={120}
              value={typeof rawProps.gap === 'number' ? rawProps.gap : 24}
              onChange={(e) => setProp('gap', Math.max(0, Number(e.target.value) || 0))}
            />
          </FieldRow>
          <ToggleRow
            label={rText.stackOnMobile}
            checked={rawProps.stack_on_mobile !== false}
            onChange={(v) => setProp('stack_on_mobile', v)}
          />
        </InspectorSection>
      </>
    );
  };

  const renderColumnContent = (col: ColumnNode | InnerColumnNode) => (
    <InspectorSection title={t.builder.b22.nodeNames.column}>
      <FieldRow label={ft.widthPercent}>
        <CompactInput
          type="number"
          min={10}
          max={100}
          value={typeof rawProps.width === 'number' ? rawProps.width : col.props.width || 100}
          onChange={(e) => setProp('width', Math.max(10, Math.min(100, Number(e.target.value) || 100)))}
        />
      </FieldRow>
      {renderAlignSelect('left')}
      <FieldRow label={ft.verticalAlign}>
        <CompactSelect
          value={
            typeof rawProps.vertical_align === 'string'
              ? rawProps.vertical_align
              : col.props.vertical_align ?? 'top'
          }
          onChange={(e) => setProp('vertical_align', e.target.value)}
        >
          <option value="top">{ft.top}</option>
          <option value="center">{ft.middle}</option>
          <option value="bottom">{ft.bottom}</option>
        </CompactSelect>
      </FieldRow>
      <FieldRow label={ft.gap}>
        <CompactInput
          type="number"
          min={0}
          max={96}
          value={typeof rawProps.gap === 'number' ? rawProps.gap : 16}
          onChange={(e) => setProp('gap', Math.max(0, Number(e.target.value) || 0))}
        />
      </FieldRow>
    </InspectorSection>
  );

  const renderElementContent = (el: ElementNode) => {
    switch (el.type) {
      case 'heading':
        return (
          <InspectorSection title={elLabels.heading}>
            <FieldRow label={ft.text}>
              <CompactTextarea
                value={typeof rawProps.text === 'string' ? rawProps.text : ''}
                onChange={(e) => setProp('text', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.headingLevel}>
              <CompactSelect
                value={String(rawProps.level ?? 2)}
                onChange={(e) => setProp('level', Number(e.target.value) as 1 | 2 | 3 | 4)}
              >
                <option value="1">H1</option>
                <option value="2">H2</option>
                <option value="3">H3</option>
                <option value="4">H4</option>
              </CompactSelect>
            </FieldRow>
            {renderAlignSelect('left', true)}
          </InspectorSection>
        );
      case 'paragraph':
        return (
          <InspectorSection title={elLabels.paragraph}>
            <FieldRow label={ft.text}>
              <CompactTextarea
                rows={4}
                value={typeof rawProps.text === 'string' ? rawProps.text : ''}
                onChange={(e) => setProp('text', e.target.value)}
              />
            </FieldRow>
            {renderAlignSelect('left', true)}
          </InspectorSection>
        );
      case 'bullet_list': {
        const items = Array.isArray(rawProps.items) ? (rawProps.items as BulletListItem[]) : [];
        return (
          <InspectorSection title={elLabels.bullet_list}>
            <FieldRow label={ft.markerType}>
              <CompactSelect
                value={typeof rawProps.marker === 'string' ? rawProps.marker : 'check'}
                onChange={(e) => setProp('marker', e.target.value)}
              >
                <option value="check">Check</option>
                <option value="dot">Dot</option>
                <option value="arrow">Arrow</option>
                <option value="star">Star</option>
                <option value="number">1, 2, 3</option>
              </CompactSelect>
            </FieldRow>
            {items.map((item, idx) => (
              <div key={item.id || idx} className="flex items-center gap-1">
                <CompactInput
                  value={item.text}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, text: e.target.value };
                    setProp('items', next);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setProp('items', items.filter((_, i) => i !== idx))}
                  className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-[6px] text-danger hover:bg-[var(--danger-bg)] cursor-pointer"
                  aria-label={ft.removeItem}
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </div>
            ))}
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setProp('items', [...items, { id: makeElementId('li'), text: '' }])
              }
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{ft.addItem}</span>
            </Button>
          </InspectorSection>
        );
      }
      case 'rich_text': {
        const blocks = Array.isArray(rawProps.blocks) ? (rawProps.blocks as RichTextBlock[]) : [];
        return (
          <InspectorSection title={elLabels.rich_text}>
            {blocks.map((block, bIdx) => {
              const seg = block.segments[0] ?? { id: makeElementId('rts'), text: '' };
              const updateBlock = (patch: Partial<RichTextBlock>) => {
                const next = [...blocks];
                next[bIdx] = { ...block, ...patch };
                setProp('blocks', next);
              };
              const updateSeg = (patch: Partial<typeof seg>) => {
                const nextSegs = [...block.segments];
                nextSegs[0] = { ...seg, ...patch };
                updateBlock({ segments: nextSegs });
              };
              return (
                <div key={block.id || bIdx} className="rounded-[6px] bg-surface-panel p-2 flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <CompactSelect
                      value={block.kind}
                      onChange={(e) => updateBlock({ kind: e.target.value as 'p' | 'h3' | 'ul' })}
                    >
                      <option value="p">P</option>
                      <option value="h3">H3</option>
                      <option value="ul">UL</option>
                    </CompactSelect>
                    <button
                      type="button"
                      onClick={() => setProp('blocks', blocks.filter((_, i) => i !== bIdx))}
                      className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-[6px] text-danger hover:bg-[var(--danger-bg)] cursor-pointer"
                      aria-label={ft.removeItem}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                  <CompactTextarea
                    value={block.segments.map((s) => s.text).join('')}
                    onChange={(e) =>
                      updateBlock({
                        segments: [{ ...seg, text: e.target.value }],
                      })
                    }
                  />
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <ToggleRow label={ft.bold} checked={Boolean(seg.bold)} onChange={(bold) => updateSeg({ bold })} />
                    <ToggleRow label={ft.italic} checked={Boolean(seg.italic)} onChange={(italic) => updateSeg({ italic })} />
                    <ToggleRow label={ft.underline} checked={Boolean(seg.underline)} onChange={(underline) => updateSeg({ underline })} />
                    <ToggleRow label={ft.strike} checked={Boolean(seg.strike)} onChange={(strike) => updateSeg({ strike })} />
                  </div>
                  <CompactInput
                    type="url"
                    placeholder={ft.richBlockLink}
                    value={seg.link ?? ''}
                    onChange={(e) => updateSeg({ link: e.target.value })}
                  />
                </div>
              );
            })}
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setProp('blocks', [
                  ...blocks,
                  {
                    id: makeElementId('rtb'),
                    kind: 'p',
                    align: 'left',
                    segments: [{ id: makeElementId('rts'), text: '' }],
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{ft.addItem}</span>
            </Button>
          </InspectorSection>
        );
      }
      case 'image':
        return (
          <InspectorSection title={elLabels.image}>
            <FieldRow label={ft.imageUrl}>
              <CompactInput
                type="url"
                placeholder="https://..."
                value={typeof rawProps.src === 'string' ? rawProps.src : ''}
                onChange={(e) => setProp('src', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.imageAlt}>
              <CompactInput
                type="text"
                value={typeof rawProps.alt === 'string' ? rawProps.alt : ''}
                onChange={(e) => setProp('alt', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.linkUrl}>
              <CompactInput
                type="url"
                placeholder="https://..."
                value={typeof rawProps.link_url === 'string' ? rawProps.link_url : ''}
                onChange={(e) => setProp('link_url', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.aspectRatio}>
              <CompactSelect
                value={typeof rawProps.aspect_ratio === 'string' ? rawProps.aspect_ratio : '16/9'}
                onChange={(e) => setProp('aspect_ratio', e.target.value)}
              >
                <option value="16/9">16:9</option>
                <option value="4/3">4:3</option>
                <option value="1/1">1:1</option>
                <option value="auto">Auto</option>
              </CompactSelect>
            </FieldRow>
            <FieldRow label={ft.objectFit}>
              <CompactSelect
                value={typeof rawProps.object_fit === 'string' ? rawProps.object_fit : 'cover'}
                onChange={(e) => setProp('object_fit', e.target.value)}
              >
                <option value="cover">Cover</option>
                <option value="contain">Contain</option>
                <option value="fill">Fill</option>
              </CompactSelect>
            </FieldRow>
            {renderAlignSelect('center')}
          </InspectorSection>
        );
      case 'video':
        return (
          <InspectorSection title={elLabels.video}>
            <FieldRow label={ft.videoProvider}>
              <CompactSelect
                value={typeof rawProps.provider === 'string' ? rawProps.provider : 'youtube'}
                onChange={(e) => setProp('provider', e.target.value)}
              >
                <option value="youtube">YouTube</option>
                <option value="vimeo">Vimeo</option>
                <option value="wistia">Wistia</option>
                <option value="bitturbo">BitTurbo</option>
                <option value="panda_video">Panda Video</option>
              </CompactSelect>
            </FieldRow>
            <FieldRow label={ft.videoUrl}>
              <CompactInput
                type="url"
                placeholder="https://..."
                value={typeof rawProps.url === 'string' ? rawProps.url : ''}
                onChange={(e) => setProp('url', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.aspectRatio}>
              <CompactSelect
                value={typeof rawProps.aspect_ratio === 'string' ? rawProps.aspect_ratio : '16/9'}
                onChange={(e) => setProp('aspect_ratio', e.target.value)}
              >
                <option value="16/9">16:9</option>
                <option value="4/3">4:3</option>
                <option value="9/16">9:16</option>
              </CompactSelect>
            </FieldRow>
            <ToggleRow
              label={ft.controls}
              checked={rawProps.controls !== false}
              onChange={(v) => setProp('controls', v)}
            />
            <ToggleRow
              label={ft.autoplay}
              checked={Boolean(rawProps.autoplay)}
              onChange={(v) => setProp('autoplay', v)}
            />
          </InspectorSection>
        );
      case 'audio':
        return (
          <InspectorSection title={elLabels.audio}>
            <FieldRow label={ft.audioTitle}>
              <CompactInput
                type="text"
                value={typeof rawProps.title === 'string' ? rawProps.title : ''}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.audioUrl}>
              <CompactInput
                type="url"
                placeholder="https://...mp3"
                value={typeof rawProps.url === 'string' ? rawProps.url : ''}
                onChange={(e) => setProp('url', e.target.value)}
              />
            </FieldRow>
            <ToggleRow
              label={ft.controls}
              checked={rawProps.controls !== false}
              onChange={(v) => setProp('controls', v)}
            />
            {renderAlignSelect('left')}
          </InspectorSection>
        );
      case 'icon':
        return (
          <InspectorSection title={elLabels.icon}>
            <FieldRow label={ft.iconName}>
              <CompactSelect
                value={typeof rawProps.icon_name === 'string' ? rawProps.icon_name : 'star'}
                onChange={(e) => setProp('icon_name', e.target.value as AllowedIconName)}
              >
                {ICON_CHOICES.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </CompactSelect>
            </FieldRow>
            <FieldRow label={ft.iconSize}>
              <CompactInput
                type="number"
                min={12}
                max={96}
                value={typeof rawProps.size === 'number' ? rawProps.size : 32}
                onChange={(e) => setProp('size', Math.max(12, Number(e.target.value) || 32))}
              />
            </FieldRow>
            <FieldRow label={ft.iconShape}>
              <CompactSelect
                value={typeof rawProps.shape === 'string' ? rawProps.shape : 'circle'}
                onChange={(e) => setProp('shape', e.target.value)}
              >
                <option value="none">{ft.shapeNone}</option>
                <option value="circle">{ft.shapeCircle}</option>
                <option value="square">{ft.shapeSquare}</option>
              </CompactSelect>
            </FieldRow>
            <FieldRow label={ft.linkUrl}>
              <CompactInput
                type="url"
                placeholder="https://..."
                value={typeof rawProps.link_url === 'string' ? rawProps.link_url : ''}
                onChange={(e) => setProp('link_url', e.target.value)}
              />
            </FieldRow>
            {renderAlignSelect('left')}
          </InspectorSection>
        );
      case 'button': {
        const action = (rawProps.action as ButtonAction | undefined) ?? { type: 'next_page' };
        return (
          <InspectorSection title={elLabels.button}>
            <FieldRow label={ft.text}>
              <CompactInput
                value={typeof rawProps.text === 'string' ? rawProps.text : ''}
                onChange={(e) => setProp('text', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.subtext}>
              <CompactInput
                value={typeof rawProps.subtext === 'string' ? rawProps.subtext : ''}
                onChange={(e) => setProp('subtext', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.buttonAction}>
              <CompactSelect
                value={action.type}
                onChange={(e) => {
                  const nextType = e.target.value as ButtonAction['type'];
                  if (nextType === 'next_page') setProp('action', { type: 'next_page' });
                  else if (nextType === 'specific_page') {
                    setProp('action', {
                      type: 'specific_page',
                      page_id: siblingPages[0]?.id ?? '',
                    });
                  } else if (nextType === 'external_url') {
                    setProp('action', { type: 'external_url', url: '', new_tab: true });
                  } else {
                    setProp('action', {
                      type: 'anchor',
                      section_id: doc.sections[0]?.id ?? '',
                    });
                  }
                }}
              >
                <option value="next_page">{ft.actionNextPage}</option>
                <option value="specific_page">{ft.actionSpecificPage}</option>
                <option value="external_url">{ft.actionExternalUrl}</option>
                <option value="anchor">{ft.actionAnchor}</option>
              </CompactSelect>
            </FieldRow>
            {action.type === 'specific_page' && (
              <FieldRow label={ft.targetPage}>
                <CompactSelect
                  value={action.page_id}
                  onChange={(e) =>
                    setProp('action', { type: 'specific_page', page_id: e.target.value })
                  }
                >
                  {siblingPages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </CompactSelect>
              </FieldRow>
            )}
            {action.type === 'external_url' && (
              <>
                <FieldRow label={ft.linkUrl}>
                  <CompactInput
                    type="url"
                    placeholder="https://..."
                    value={action.url}
                    onChange={(e) =>
                      setProp('action', { ...action, url: e.target.value })
                    }
                  />
                </FieldRow>
                <ToggleRow
                  label={ft.openNewTab}
                  checked={Boolean(action.new_tab)}
                  onChange={(new_tab) =>
                    setProp('action', { ...action, new_tab })
                  }
                />
              </>
            )}
            {action.type === 'anchor' && (
              <FieldRow label={ft.targetSection}>
                <CompactSelect
                  value={action.section_id}
                  onChange={(e) =>
                    setProp('action', { type: 'anchor', section_id: e.target.value })
                  }
                >
                  {doc.sections.map((s, idx) => (
                    <option key={s.id} value={s.id}>
                      {t.builder.b22.nodeNames.section} {idx + 1}
                    </option>
                  ))}
                </CompactSelect>
              </FieldRow>
            )}
            <FieldRow label={ft.iconPosition}>
              <CompactSelect
                value={typeof rawProps.icon_position === 'string' ? rawProps.icon_position : 'none'}
                onChange={(e) => setProp('icon_position', e.target.value)}
              >
                <option value="none">{ft.iconNone}</option>
                <option value="left">{ft.iconLeft}</option>
                <option value="right">{ft.iconRight}</option>
              </CompactSelect>
            </FieldRow>
            {renderAlignSelect('left')}
            <ToggleRow
              label={ft.fullWidth}
              checked={Boolean(rawProps.full_width)}
              onChange={(v) => setProp('full_width', v)}
            />
          </InspectorSection>
        );
      }
      case 'popup_button':
        return (
          <InspectorSection title={elLabels.popup_button}>
            <FieldRow label={ft.text}>
              <CompactInput
                value={typeof rawProps.text === 'string' ? rawProps.text : ''}
                onChange={(e) => setProp('text', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.subtext}>
              <CompactInput
                value={typeof rawProps.subtext === 'string' ? rawProps.subtext : ''}
                onChange={(e) => setProp('subtext', e.target.value)}
              />
            </FieldRow>
            <FieldRow label={ft.popupSelect} hint={ft.popupHint}>
              <CompactSelect
                value={typeof rawProps.popup_id === 'string' ? rawProps.popup_id : ''}
                onChange={(e) => setProp('popup_id', e.target.value)}
              >
                <option value="">{ft.popupNone}</option>
                {refs.popups.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </CompactSelect>
            </FieldRow>
            {renderAlignSelect('left')}
            <ToggleRow
              label={ft.fullWidth}
              checked={Boolean(rawProps.full_width)}
              onChange={(v) => setProp('full_width', v)}
            />
          </InspectorSection>
        );
      case 'form':
      case 'form_inline':
      case 'form_two_step':
      case 'form_ssp':
        return (
          <InspectorSection title={elLabels[el.type]}>
            <FieldRow label={ft.formSelect} hint={ft.formCreatedHint}>
              <CompactSelect
                value={typeof rawProps.form_id === 'string' ? rawProps.form_id : ''}
                onChange={(e) => setProp('form_id', e.target.value)}
              >
                <option value="">{ft.formNone}</option>
                {refs.forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </CompactSelect>
            </FieldRow>
            <FieldRow label={ft.submitLabel}>
              <CompactInput
                value={typeof rawProps.submit_label === 'string' ? rawProps.submit_label : ''}
                onChange={(e) => setProp('submit_label', e.target.value)}
              />
            </FieldRow>
            <ToggleRow
              label={ft.showTitle}
              checked={rawProps.show_title !== false}
              onChange={(v) => setProp('show_title', v)}
            />
          </InspectorSection>
        );
      case 'calendar_ssp':
        return (
          <InspectorSection title={elLabels.calendar_ssp}>
            <FieldRow label={ft.calendarSelect} hint={ft.calendarHint}>
              <CompactSelect
                value={typeof rawProps.appointment_type_id === 'string' ? rawProps.appointment_type_id : ''}
                onChange={(e) => setProp('appointment_type_id', e.target.value)}
              >
                <option value="">{ft.calendarNone}</option>
                {refs.appointmentTypes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.duration_minutes} min)
                  </option>
                ))}
              </CompactSelect>
            </FieldRow>
            <ToggleRow
              label={ft.showTitle}
              checked={rawProps.show_title !== false}
              onChange={(v) => setProp('show_title', v)}
            />
          </InspectorSection>
        );
      case 'divider':
        return (
          <InspectorSection title={elLabels.divider}>
            <FieldRow label={ft.thickness}>
              <CompactInput
                type="number"
                min={1}
                max={12}
                value={typeof rawProps.thickness === 'number' ? rawProps.thickness : 1}
                onChange={(e) => setProp('thickness', Math.max(1, Number(e.target.value) || 1))}
              />
            </FieldRow>
            <FieldRow label={ft.lineStyle}>
              <CompactSelect
                value={typeof rawProps.line_style === 'string' ? rawProps.line_style : 'solid'}
                onChange={(e) => setProp('line_style', e.target.value)}
              >
                <option value="solid">{ft.solid}</option>
                <option value="dashed">{ft.dashed}</option>
                <option value="dotted">{ft.dotted}</option>
              </CompactSelect>
            </FieldRow>
            <FieldRow label={ft.widthPercent}>
              <CompactInput
                type="number"
                min={10}
                max={100}
                value={typeof rawProps.width_percent === 'number' ? rawProps.width_percent : 100}
                onChange={(e) =>
                  setProp('width_percent', Math.max(10, Math.min(100, Number(e.target.value) || 100)))
                }
              />
            </FieldRow>
            {renderAlignSelect('center')}
          </InspectorSection>
        );
      case 'spacer':
        return (
          <InspectorSection title={elLabels.spacer}>
            <FieldRow label={ft.height}>
              <CompactInput
                type="number"
                min={4}
                max={320}
                value={typeof rawProps.height === 'number' ? rawProps.height : 32}
                onChange={(e) => setProp('height', Math.max(4, Number(e.target.value) || 32))}
              />
            </FieldRow>
          </InspectorSection>
        );
      case 'countdown':
        return (
          <InspectorSection title={elLabels.countdown}>
            <FieldRow label={ft.countdownMode}>
              <CompactSelect
                value={rawProps.mode === 'fixed' ? 'fixed' : 'evergreen'}
                onChange={(e) => setProp('mode', e.target.value)}
              >
                <option value="evergreen">{ft.countdownEvergreen}</option>
                <option value="fixed">{ft.countdownFixed}</option>
              </CompactSelect>
            </FieldRow>
            {rawProps.mode === 'fixed' ? (
              <>
                <FieldRow label={ft.countdownTarget}>
                  <CompactInput
                    type="datetime-local"
                    value={typeof rawProps.target_datetime === 'string' ? rawProps.target_datetime : ''}
                    onChange={(e) => setProp('target_datetime', e.target.value)}
                  />
                </FieldRow>
                <FieldRow label={ft.countdownTimezone}>
                  <CompactInput
                    type="text"
                    value={typeof rawProps.timezone === 'string' ? rawProps.timezone : 'America/Bogota'}
                    onChange={(e) => setProp('timezone', e.target.value)}
                  />
                </FieldRow>
              </>
            ) : (
              <>
                <FieldRow label={ft.countdownMinutes}>
                  <CompactInput
                    type="number"
                    min={1}
                    max={10080}
                    value={typeof rawProps.duration_minutes === 'number' ? rawProps.duration_minutes : 30}
                    onChange={(e) =>
                      setProp('duration_minutes', Math.max(1, Number(e.target.value) || 30))
                    }
                  />
                </FieldRow>
                <p className="text-[11px] leading-snug rounded-[6px] bg-[var(--warning-bg)] warning-readable p-2">
                  {ft.countdownHonestNote}
                </p>
              </>
            )}
            <FieldRow label={ft.countdownLabel}>
              <CompactInput
                value={typeof rawProps.label === 'string' ? rawProps.label : ''}
                onChange={(e) => setProp('label', e.target.value)}
              />
            </FieldRow>
            <ToggleRow
              label={ft.countdownDays}
              checked={Boolean(rawProps.show_days)}
              onChange={(v) => setProp('show_days', v)}
            />
            <ToggleRow
              label={ft.countdownHours}
              checked={rawProps.show_hours !== false}
              onChange={(v) => setProp('show_hours', v)}
            />
            <ToggleRow
              label={ft.countdownMinutesShow}
              checked={rawProps.show_minutes !== false}
              onChange={(v) => setProp('show_minutes', v)}
            />
            <ToggleRow
              label={ft.countdownSeconds}
              checked={rawProps.show_seconds !== false}
              onChange={(v) => setProp('show_seconds', v)}
            />
            <FieldRow label={ft.countdownExpire}>
              <CompactSelect
                value={typeof rawProps.on_expire === 'string' ? rawProps.on_expire : 'none'}
                onChange={(e) => setProp('on_expire', e.target.value)}
              >
                <option value="none">{ft.expireNone}</option>
                <option value="external_url">{ft.expireUrl}</option>
                <option value="specific_page">{ft.expirePage}</option>
              </CompactSelect>
            </FieldRow>
            {rawProps.on_expire === 'external_url' && (
              <FieldRow label={ft.linkUrl}>
                <CompactInput
                  type="url"
                  placeholder="https://..."
                  value={typeof rawProps.expire_url === 'string' ? rawProps.expire_url : ''}
                  onChange={(e) => setProp('expire_url', e.target.value)}
                />
              </FieldRow>
            )}
            {rawProps.on_expire === 'specific_page' && (
              <FieldRow label={ft.targetPage}>
                <CompactSelect
                  value={typeof rawProps.expire_page_id === 'string' ? rawProps.expire_page_id : ''}
                  onChange={(e) => setProp('expire_page_id', e.target.value)}
                >
                  {siblingPages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </CompactSelect>
              </FieldRow>
            )}
            {renderAlignSelect('center')}
          </InspectorSection>
        );
      case 'faq': {
        const items = Array.isArray(rawProps.items) ? (rawProps.items as FaqItem[]) : [];
        return (
          <InspectorSection title={elLabels.faq}>
            <ToggleRow
              label={ft.openByDefault}
              checked={rawProps.default_open_first !== false}
              onChange={(v) => setProp('default_open_first', v)}
            />
            {items.map((item, idx) => (
              <div key={item.id || idx} className="rounded-[6px] bg-surface-panel p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-text-muted">#{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => setProp('items', items.filter((_, i) => i !== idx))}
                    className="h-6 w-6 inline-flex items-center justify-center rounded text-danger hover:bg-[var(--danger-bg)] cursor-pointer"
                    aria-label={ft.removeItem}
                  >
                    <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </div>
                <CompactInput
                  placeholder={ft.question}
                  value={item.question}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, question: e.target.value };
                    setProp('items', next);
                  }}
                />
                <CompactTextarea
                  placeholder={ft.answer}
                  value={item.answer}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, answer: e.target.value };
                    setProp('items', next);
                  }}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setProp('items', [
                  ...items,
                  { id: makeElementId('faq'), question: '', answer: '' },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{ft.addItem}</span>
            </Button>
          </InspectorSection>
        );
      }
      case 'social_links': {
        const items = Array.isArray(rawProps.items) ? (rawProps.items as SocialLinkItem[]) : [];
        return (
          <InspectorSection title={elLabels.social_links}>
            <FieldRow label={ft.socialMode}>
              <CompactSelect
                value={rawProps.mode === 'share' ? 'share' : 'profile'}
                onChange={(e) => setProp('mode', e.target.value)}
              >
                <option value="profile">{ft.socialProfile}</option>
                <option value="share">{ft.socialShare}</option>
              </CompactSelect>
            </FieldRow>
            {rawProps.mode === 'share' && (
              <p className="text-[11px] text-text-muted leading-snug rounded-[6px] bg-surface-panel p-2">
                {ft.socialInstagramNote}
              </p>
            )}
            <FieldRow label={ft.socialStyle}>
              <CompactSelect
                value={typeof rawProps.style === 'string' ? rawProps.style : 'outline'}
                onChange={(e) => setProp('style', e.target.value)}
              >
                <option value="outline">Outline</option>
                <option value="solid">Solid</option>
                <option value="ghost">Ghost</option>
              </CompactSelect>
            </FieldRow>
            {items.map((item, idx) => (
              <div key={item.id || idx} className="rounded-[6px] bg-surface-panel p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <ToggleRow
                    label={item.network === 'custom' ? item.label || 'Custom' : item.network}
                    checked={item.enabled !== false}
                    onChange={(enabled) => {
                      const next = [...items];
                      next[idx] = { ...item, enabled };
                      setProp('items', next);
                    }}
                  />
                  {item.network === 'custom' && (
                    <button
                      type="button"
                      onClick={() => setProp('items', items.filter((_, i) => i !== idx))}
                      className="h-6 w-6 inline-flex items-center justify-center rounded text-danger hover:bg-[var(--danger-bg)] cursor-pointer"
                      aria-label={ft.removeItem}
                    >
                      <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                    </button>
                  )}
                </div>
                {item.network === 'custom' && (
                  <CompactInput
                    placeholder="Label"
                    value={item.label ?? ''}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...item, label: e.target.value };
                      setProp('items', next);
                    }}
                  />
                )}
                <CompactInput
                  type="url"
                  placeholder="https://..."
                  value={item.url}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, url: e.target.value };
                    setProp('items', next);
                  }}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setProp('items', [
                  ...items,
                  {
                    id: makeElementId('soc'),
                    network: 'custom' satisfies SocialNetworkKey,
                    label: 'Website',
                    url: '',
                    custom_icon: 'star',
                    enabled: true,
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{ft.addItem}</span>
            </Button>
            {renderAlignSelect('center')}
          </InspectorSection>
        );
      }
      default:
        return (
          <p className="text-[12px] text-text-muted">
            {t.builder.b21.rendererLabels.unknownNode}: <strong>{el.type}</strong>
          </p>
        );
    }
  };

  const renderStyleTab = () => {
    const isTextNode =
      location.kind === 'element' &&
      ['heading', 'paragraph', 'bullet_list', 'rich_text'].includes((node as ElementNode).type);
    const isButtonNode =
      location.kind === 'element' &&
      ['button', 'popup_button'].includes((node as ElementNode).type);
    const isContainer =
      location.kind === 'section' ||
      location.kind === 'column' ||
      location.kind === 'inner_columns' ||
      location.kind === 'inner_column';
    const isFormOrCalendar =
      location.kind === 'element' &&
      ['form', 'form_inline', 'form_two_step', 'form_ssp', 'calendar_ssp'].includes(
        (node as ElementNode).type,
      );

    return (
      <>
        {isTextNode && (
          <InspectorSection title={ft.font}>
            <FieldRow label={ft.font}>
              <CompactSelect
                value={typeof rawProps.font === 'string' ? rawProps.font : ''}
                onChange={(e) => setProp('font', e.target.value || undefined)}
              >
                <option value="">{ft.inheritPlaceholder}</option>
                {PAGE_FONT_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </CompactSelect>
            </FieldRow>
            <div className="grid grid-cols-2 gap-1.5">
              <FieldRow label={ft.fontSize}>
                <CompactInput
                  type="number"
                  placeholder={ft.inheritPlaceholder}
                  value={typeof rawProps.font_size === 'number' ? rawProps.font_size : ''}
                  onChange={(e) =>
                    setProp('font_size', e.target.value ? Number(e.target.value) : undefined)
                  }
                />
              </FieldRow>
              <FieldRow label={ft.lineHeight}>
                <CompactInput
                  type="number"
                  step="0.05"
                  placeholder="1.5"
                  value={typeof rawProps.line_height === 'number' ? rawProps.line_height : ''}
                  onChange={(e) =>
                    setProp('line_height', e.target.value ? Number(e.target.value) : undefined)
                  }
                />
              </FieldRow>
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <ToggleRow
                label={ft.bold}
                checked={Boolean(rawProps.bold)}
                onChange={(v) => setProp('bold', v)}
              />
              <ToggleRow
                label={ft.italic}
                checked={Boolean(rawProps.italic)}
                onChange={(v) => setProp('italic', v)}
              />
              <ToggleRow
                label={ft.underline}
                checked={Boolean(rawProps.underline)}
                onChange={(v) => setProp('underline', v)}
              />
            </div>
            <ColorField
              label={ft.color}
              value={typeof rawProps.color === 'string' ? rawProps.color : ''}
              fallback="#0D0D0D"
              onChange={(v) => setProp('color', v)}
            />
          </InspectorSection>
        )}

        {isButtonNode && (
          <InspectorSection title={ft.bgColor}>
            <ColorField
              label={ft.bgColor}
              value={typeof rawProps.background_color === 'string' ? rawProps.background_color : ''}
              fallback="#181818"
              onChange={(v) => setProp('background_color', v)}
            />
            <ColorField
              label={ft.color}
              value={typeof rawProps.text_color === 'string' ? rawProps.text_color : ''}
              fallback="#FFFFFF"
              onChange={(v) => setProp('text_color', v)}
            />
            <div className="grid grid-cols-2 gap-1.5">
              <FieldRow label={ft.paddingX}>
                <CompactInput
                  type="number"
                  min={8}
                  max={64}
                  value={typeof rawProps.padding_x === 'number' ? rawProps.padding_x : 24}
                  onChange={(e) => setProp('padding_x', Number(e.target.value) || 24)}
                />
              </FieldRow>
              <FieldRow label={ft.paddingY}>
                <CompactInput
                  type="number"
                  min={6}
                  max={40}
                  value={typeof rawProps.padding_y === 'number' ? rawProps.padding_y : 12}
                  onChange={(e) => setProp('padding_y', Number(e.target.value) || 12)}
                />
              </FieldRow>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <FieldRow label={ft.borderRadius}>
                <CompactInput
                  type="number"
                  min={0}
                  max={48}
                  value={typeof rawProps.radius === 'number' ? rawProps.radius : 8}
                  onChange={(e) => setProp('radius', Number(e.target.value) || 0)}
                />
              </FieldRow>
              <FieldRow label={ft.borderWidth}>
                <CompactInput
                  type="number"
                  min={0}
                  max={6}
                  value={typeof rawProps.border_width === 'number' ? rawProps.border_width : 0}
                  onChange={(e) => setProp('border_width', Number(e.target.value) || 0)}
                />
              </FieldRow>
            </div>
            <ToggleRow
              label={ft.shadow}
              checked={Boolean(rawProps.shadow)}
              onChange={(v) => setProp('shadow', v)}
            />
          </InspectorSection>
        )}

        {isContainer && (
          <InspectorSection title={ft.bgColor}>
            <ColorField
              label={ft.bgColor}
              value={typeof rawProps.background_color === 'string' ? rawProps.background_color : ''}
              fallback="#FFFFFF"
              onChange={(v) => setProp('background_color', v)}
            />
            {location.kind === 'section' && (
              <>
                <FieldRow label={ft.bgImage}>
                  <CompactInput
                    type="url"
                    placeholder="https://..."
                    value={typeof rawProps.background_image === 'string' ? rawProps.background_image : ''}
                    onChange={(e) => setProp('background_image', e.target.value || null)}
                  />
                </FieldRow>
                <FieldRow label={ft.bgOverlay}>
                  <CompactInput
                    type="text"
                    placeholder="rgba(0,0,0,0.35)"
                    value={typeof rawProps.background_overlay === 'string' ? rawProps.background_overlay : ''}
                    onChange={(e) => setProp('background_overlay', e.target.value)}
                  />
                </FieldRow>
                <div className="grid grid-cols-2 gap-1.5">
                  <FieldRow label={ft.borderRadius}>
                    <CompactInput
                      type="number"
                      min={0}
                      max={48}
                      value={typeof rawProps.border_radius === 'number' ? rawProps.border_radius : 0}
                      onChange={(e) => setProp('border_radius', Number(e.target.value) || 0)}
                    />
                  </FieldRow>
                  <FieldRow label={ft.borderWidth}>
                    <CompactInput
                      type="number"
                      min={0}
                      max={8}
                      value={typeof rawProps.border_width === 'number' ? rawProps.border_width : 0}
                      onChange={(e) => setProp('border_width', Number(e.target.value) || 0)}
                    />
                  </FieldRow>
                </div>
                <FieldRow label={ft.shadow}>
                  <CompactSelect
                    value={typeof rawProps.shadow === 'string' ? rawProps.shadow : 'none'}
                    onChange={(e) => setProp('shadow', e.target.value)}
                  >
                    <option value="none">{ft.shadowNone}</option>
                    <option value="sm">{ft.shadowSm}</option>
                    <option value="md">{ft.shadowMd}</option>
                    <option value="lg">{ft.shadowLg}</option>
                  </CompactSelect>
                </FieldRow>
              </>
            )}
          </InspectorSection>
        )}

        {isFormOrCalendar && (
          <InspectorSection title={ft.borderRadius}>
            <FieldRow label={ft.borderRadius}>
              <CompactInput
                type="number"
                min={0}
                max={32}
                value={typeof rawProps.radius === 'number' ? rawProps.radius : 8}
                onChange={(e) => setProp('radius', Number(e.target.value) || 0)}
              />
            </FieldRow>
            {(node as ElementNode).type !== 'calendar_ssp' && (
              <ColorField
                label={ft.bgColor}
                value={typeof rawProps.button_color === 'string' ? rawProps.button_color : ''}
                fallback="#181818"
                onChange={(v) => setProp('button_color', v)}
              />
            )}
          </InspectorSection>
        )}

        {location.kind === 'element' && (node as ElementNode).type === 'bullet_list' && (
          <InspectorSection title={ft.markerColor}>
            <ColorField
              label={ft.markerColor}
              value={typeof rawProps.marker_color === 'string' ? rawProps.marker_color : '#181818'}
              fallback="#181818"
              onChange={(v) => setProp('marker_color', v)}
            />
            <FieldRow label={ft.gap}>
              <CompactInput
                type="number"
                min={0}
                max={32}
                value={typeof rawProps.gap === 'number' ? rawProps.gap : 10}
                onChange={(e) => setProp('gap', Number(e.target.value) || 0)}
              />
            </FieldRow>
            <FieldRow label={ft.indent}>
              <CompactInput
                type="number"
                min={0}
                max={48}
                value={typeof rawProps.indent === 'number' ? rawProps.indent : 0}
                onChange={(e) => setProp('indent', Number(e.target.value) || 0)}
              />
            </FieldRow>
          </InspectorSection>
        )}

        {location.kind === 'element' &&
          ((node as ElementNode).type === 'image' || (node as ElementNode).type === 'video') && (
            <InspectorSection title={ft.borderRadius}>
              <FieldRow label={ft.widthPercent}>
                <CompactInput
                  type="number"
                  min={20}
                  max={100}
                  value={typeof rawProps.width_percent === 'number' ? rawProps.width_percent : 100}
                  onChange={(e) =>
                    setProp('width_percent', Math.max(20, Math.min(100, Number(e.target.value) || 100)))
                  }
                />
              </FieldRow>
              <FieldRow label={ft.borderRadius}>
                <CompactInput
                  type="number"
                  min={0}
                  max={48}
                  value={typeof rawProps.radius === 'number' ? rawProps.radius : 8}
                  onChange={(e) => setProp('radius', Number(e.target.value) || 0)}
                />
              </FieldRow>
              <FieldRow label={ft.shadow}>
                <CompactSelect
                  value={typeof rawProps.shadow === 'string' ? rawProps.shadow : 'none'}
                  onChange={(e) => setProp('shadow', e.target.value)}
                >
                  <option value="none">{ft.shadowNone}</option>
                  <option value="sm">{ft.shadowSm}</option>
                  <option value="md">{ft.shadowMd}</option>
                  <option value="lg">{ft.shadowLg}</option>
                </CompactSelect>
              </FieldRow>
            </InspectorSection>
          )}

        {location.kind === 'element' && (node as ElementNode).type === 'countdown' && (
          <InspectorSection title={ft.bgColor}>
            <ColorField
              label={ft.color}
              value={typeof rawProps.number_color === 'string' ? rawProps.number_color : '#0D0D0D'}
              fallback="#0D0D0D"
              onChange={(v) => setProp('number_color', v)}
            />
            <ColorField
              label={ft.bgColor}
              value={typeof rawProps.card_background === 'string' ? rawProps.card_background : '#F3F3F3'}
              fallback="#F3F3F3"
              onChange={(v) => setProp('card_background', v)}
            />
            <FieldRow label={ft.borderRadius}>
              <CompactInput
                type="number"
                min={0}
                max={32}
                value={typeof rawProps.radius === 'number' ? rawProps.radius : 8}
                onChange={(e) => setProp('radius', Number(e.target.value) || 0)}
              />
            </FieldRow>
          </InspectorSection>
        )}

        {location.kind === 'element' && (node as ElementNode).type === 'divider' && (
          <InspectorSection title={ft.borderColor}>
            <ColorField
              label={ft.borderColor}
              value={typeof rawProps.color === 'string' ? rawProps.color : '#DFDFDF'}
              fallback="#DFDFDF"
              onChange={(v) => setProp('color', v)}
            />
          </InspectorSection>
        )}

        {location.kind === 'element' && (node as ElementNode).type === 'icon' && (
          <InspectorSection title={ft.color}>
            <ColorField
              label={ft.color}
              value={typeof rawProps.color === 'string' ? rawProps.color : '#181818'}
              fallback="#181818"
              onChange={(v) => setProp('color', v)}
            />
            <ColorField
              label={ft.bgColor}
              value={typeof rawProps.background_color === 'string' ? rawProps.background_color : '#F3F3F3'}
              fallback="#F3F3F3"
              onChange={(v) => setProp('background_color', v)}
            />
          </InspectorSection>
        )}
      </>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="px-3 pt-2.5 pb-2 border-b border-border-subtle flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-text-primary truncate">
            {displayTitle}
          </span>
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-surface-inset text-text-muted shrink-0">
            {t.builder.b22.nodeNames[location.kind]}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-[6px] bg-surface-inset p-0.5">
          {(['content', 'style', 'advanced'] as const).map((tKey) => (
            <button
              key={tKey}
              type="button"
              onClick={() => setTab(tKey)}
              className={cn(
                'h-7 rounded-[4px] text-[11px] font-semibold transition-colors cursor-pointer',
                tab === tKey
                  ? 'bg-surface-elevated text-text-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {t.builder.b24.inspectorTabs[tKey]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-4">
        {/* Active device cascade indicator (Anexo C §12) */}
        <div
          className={cn(
            'rounded-[6px] p-2 flex flex-col gap-1.5 border',
            device === 'desktop'
              ? 'bg-surface-panel border-border-subtle'
              : 'bg-[var(--info-bg)] border-border-default',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-text-primary">
              {device === 'desktop' && <Monitor className="h-3.5 w-3.5" strokeWidth={1.5} />}
              {device === 'tablet' && <Tablet className="h-3.5 w-3.5" strokeWidth={1.5} />}
              {device === 'mobile' && <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} />}
              <span>{formatMessage(rText.editingDevice, { device: deviceLabel })}</span>
            </span>
            <span className="text-[10px] font-mono text-text-secondary tabular-nums">
              {rText.breakpointHints[device]}
            </span>
          </div>
          <p className="text-[10px] leading-snug text-text-secondary">
            {device === 'desktop' ? rText.cascadeHint : rText.sharedContentNote}
          </p>

          {device !== 'desktop' && activeDeviceOverrideKeys.length > 0 && (
            <div className="pt-1.5 border-t border-border-subtle flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-text-primary">
                  {formatMessage(rText.overrideCount, {
                    count: activeDeviceOverrideKeys.length,
                    device: deviceLabel,
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => onResetDeviceOverrides(location.id, device)}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-text-primary hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
                  <span>{formatMessage(rText.resetDeviceOverrides, { device: deviceLabel })}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {activeDeviceOverrideKeys.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onResetDeviceOverrides(location.id, device, [key])}
                    title={`${rText.resetFieldOverride}: ${key}`}
                    className="inline-flex items-center gap-1 rounded-[4px] bg-surface-elevated border border-border-subtle px-1.5 py-0.5 text-[10px] font-mono text-text-primary hover:bg-state-hover cursor-pointer"
                  >
                    <span>{key}</span>
                    <RotateCcw className="h-2.5 w-2.5 text-text-muted" strokeWidth={1.75} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {tab === 'content' &&
          (location.kind === 'section' || location.kind === 'inner_columns'
            ? renderSectionOrInnerContent(node as SectionNode | InnerColumnsNode)
            : location.kind === 'column' || location.kind === 'inner_column'
              ? renderColumnContent(node as ColumnNode | InnerColumnNode)
              : renderElementContent(node as ElementNode))}

        {tab === 'style' && renderStyleTab()}
        {tab === 'advanced' && renderCommonAdvanced()}
      </div>
    </div>
  );
}
