'use client';

import React from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  Filter,
  Globe,
  Link2,
  Mail,
  MessageCircle,
  Phone,
  Share2,
  Sparkles,
} from 'lucide-react';
import type {
  CardBlockType,
  CardLink,
  Funnel,
  FunnelPage,
  VirtualCard,
} from '@/types/database';
import {
  getInitials,
  normalizeCardTheme,
  resolveCardBlockHref,
  resolveCardVideoEmbed,
  sanitizeCardImageSource,
  sortCardLinks,
  type CardThemeSettings,
} from '@/domain/virtual-card';
import { cn } from '@/lib/utils';

interface CardRendererProps {
  card: VirtualCard;
  links: CardLink[];
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  showBadge: boolean;
  promoBadgeText: string;
  interactive?: boolean;
  onBlockClick?: (block: CardLink) => void;
  className?: string;
}

function getBlockIcon(type: CardBlockType) {
  switch (type) {
    case 'funnel':
      return Filter;
    case 'whatsapp':
      return MessageCircle;
    case 'cta':
      return Sparkles;
    case 'social':
      return Share2;
    case 'web':
      return Globe;
    case 'email':
      return Mail;
    case 'phone':
      return Phone;
    default:
      return Link2;
  }
}

function hexToRgba(hex: string, alpha: number): string | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean) && !/^[0-9a-fA-F]{3}$/.test(clean)) {
    return null;
  }
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => `${ch}${ch}`)
          .join('')
      : clean;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getButtonStyles(
  theme: CardThemeSettings,
  blockConfig: Record<string, unknown>,
): React.CSSProperties {
  const customBg =
    typeof blockConfig.button_bg === 'string' && blockConfig.button_bg.trim()
      ? blockConfig.button_bg.trim()
      : null;
  const customText =
    typeof blockConfig.button_text === 'string' && blockConfig.button_text.trim()
      ? blockConfig.button_text.trim()
      : null;

  const baseBg = customBg ?? theme.button_bg;
  const baseText = customText ?? theme.button_text;
  const radius = theme.button_radius >= 999 ? '9999px' : `${theme.button_radius}px`;

  if (theme.button_style === 'outline') {
    return {
      backgroundColor: 'transparent',
      color: customText ?? baseBg,
      border: `1.5px solid ${baseBg}`,
      borderRadius: radius,
    };
  }

  if (theme.button_style === 'soft') {
    const softBg = hexToRgba(baseBg, 0.14) ?? theme.surface;
    return {
      backgroundColor: softBg,
      color: customText ?? baseBg,
      border: `1px solid ${hexToRgba(baseBg, 0.22) ?? 'transparent'}`,
      borderRadius: radius,
    };
  }

  return {
    backgroundColor: baseBg,
    color: baseText,
    border: '1px solid transparent',
    borderRadius: radius,
  };
}

export function CardRenderer({
  card,
  links,
  funnels,
  funnelPages,
  showBadge,
  promoBadgeText,
  interactive = true,
  onBlockClick,
  className,
}: CardRendererProps) {
  const theme = normalizeCardTheme(card.theme_settings);
  const sortedLinks = sortCardLinks(links).filter((item) => item.is_visible);
  const coverSrc = sanitizeCardImageSource(card.cover_path);
  const avatarSrc = sanitizeCardImageSource(card.avatar_path);

  const spacingClass =
    theme.spacing === 'compact'
      ? 'gap-2.5'
      : theme.spacing === 'relaxed'
        ? 'gap-4.5'
        : 'gap-3.5';

  const alignClass = theme.align === 'left' ? 'items-start text-left' : 'items-center text-center';
  const radiusPx = theme.button_radius >= 999 ? 16 : Math.min(theme.button_radius, 20);
  const dividerColor = hexToRgba(theme.text, 0.14) ?? 'rgba(128,128,128,0.22)';

  return (
    <div
      className={cn('w-full min-h-full flex flex-col justify-between', className)}
      style={{
        backgroundColor: theme.background,
        color: theme.text,
        fontFamily: `${theme.font_family}, system-ui, -apple-system, sans-serif`,
      }}
    >
      <div
        className="w-full mx-auto flex flex-col"
        style={{ maxWidth: `${theme.max_width}px` }}
      >
        {/* Optional cover */}
        {coverSrc && (
          <div className="w-full h-36 sm:h-40 overflow-hidden bg-black/5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={coverSrc}
              alt={card.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div
          className={cn(
            'px-5 pb-8 flex flex-col',
            coverSrc ? '-mt-10' : 'pt-10',
            spacingClass,
          )}
        >
          {/* Identity */}
          <div className={cn('flex flex-col gap-3', alignClass)}>
            <div
              className="h-20 w-20 rounded-full overflow-hidden flex items-center justify-center text-[22px] font-bold shrink-0 shadow-sm"
              style={{
                backgroundColor: theme.button_bg,
                color: theme.button_text,
                border: `3px solid ${theme.background}`,
              }}
            >
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarSrc}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{getInitials(card.title)}</span>
              )}
            </div>

            <div className={cn('flex flex-col gap-1', alignClass)}>
              <h1
                className="text-[22px] font-bold leading-tight tracking-tight"
                style={{ color: theme.text }}
              >
                {card.title || 'Scale Sales Pro'}
              </h1>
              {card.subtitle && (
                <p
                  className="text-[14px] font-medium leading-snug"
                  style={{ color: theme.text_secondary }}
                >
                  {card.subtitle}
                </p>
              )}
              {card.bio && (
                <p
                  className="text-[13.5px] leading-relaxed mt-1 max-w-[38ch]"
                  style={{ color: theme.text_secondary }}
                >
                  {card.bio}
                </p>
              )}
            </div>
          </div>

          {/* Blocks */}
          {sortedLinks.length > 0 && (
            <div className={cn('flex flex-col mt-2', spacingClass)}>
              {sortedLinks.map((block) => {
                const config = (block.config ?? {}) as Record<string, unknown>;
                const description =
                  typeof config.description === 'string' && config.description.trim()
                    ? config.description.trim()
                    : null;

                if (block.block_type === 'separator') {
                  const hasLabel = block.label.trim().length > 0 && block.label.trim() !== '---';
                  return (
                    <div
                      key={block.id}
                      className="flex items-center gap-3 py-1"
                      aria-hidden={!hasLabel}
                    >
                      <span
                        className="h-px flex-1"
                        style={{ backgroundColor: dividerColor }}
                      />
                      {hasLabel && (
                        <span
                          className="text-[11px] font-semibold uppercase tracking-wider shrink-0"
                          style={{ color: theme.text_secondary }}
                        >
                          {block.label}
                        </span>
                      )}
                      <span
                        className="h-px flex-1"
                        style={{ backgroundColor: dividerColor }}
                      />
                    </div>
                  );
                }

                if (block.block_type === 'promo_text') {
                  return (
                    <div
                      key={block.id}
                      className={cn(
                        'w-full px-4 py-3.5 flex flex-col gap-1',
                        theme.align === 'left' ? 'text-left' : 'text-center',
                      )}
                      style={{
                        backgroundColor: theme.surface,
                        color: theme.text,
                        borderRadius: `${radiusPx}px`,
                        border: `1px solid ${dividerColor}`,
                      }}
                    >
                      {block.label && (
                        <p className="text-[13.5px] font-semibold leading-snug">
                          {block.label}
                        </p>
                      )}
                      {description && (
                        <p
                          className="text-[12.5px] leading-relaxed"
                          style={{ color: theme.text_secondary }}
                        >
                          {description}
                        </p>
                      )}
                    </div>
                  );
                }

                if (block.block_type === 'video') {
                  const embedUrl = resolveCardVideoEmbed(block);
                  return (
                    <div
                      key={block.id}
                      className="w-full overflow-hidden flex flex-col"
                      style={{
                        backgroundColor: theme.surface,
                        borderRadius: `${radiusPx}px`,
                        border: `1px solid ${dividerColor}`,
                      }}
                    >
                      {embedUrl ? (
                        <div className="relative w-full aspect-video bg-black">
                          <iframe
                            src={embedUrl}
                            title={block.label || card.title}
                            className="w-full h-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      ) : (
                        <div
                          className="w-full aspect-video flex items-center justify-center px-4 text-center text-[12px]"
                          style={{ color: theme.text_secondary }}
                        >
                          {block.url || block.label}
                        </div>
                      )}
                      {(block.label || description) && (
                        <div
                          className={cn(
                            'px-3.5 py-2.5 flex flex-col gap-0.5',
                            theme.align === 'left' ? 'text-left' : 'text-center',
                          )}
                        >
                          {block.label && (
                            <span
                              className="text-[13px] font-semibold"
                              style={{ color: theme.text }}
                            >
                              {block.label}
                            </span>
                          )}
                          {description && (
                            <span
                              className="text-[12px]"
                              style={{ color: theme.text_secondary }}
                            >
                              {description}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                const Icon = getBlockIcon(block.block_type);
                const { href, isExternal } = resolveCardBlockHref(
                  block,
                  funnels,
                  funnelPages,
                );
                const buttonStyle = getButtonStyles(theme, config);
                const isCta = block.block_type === 'cta';

                const innerContent = (
                  <>
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4.5 w-4.5 shrink-0 opacity-90" strokeWidth={1.85} />
                      <span className="flex flex-col min-w-0 text-left">
                        <span
                          className={cn(
                            'text-[14px] leading-snug truncate',
                            isCta ? 'font-bold' : 'font-semibold',
                          )}
                        >
                          {block.label}
                        </span>
                        {description && (
                          <span className="text-[11.5px] opacity-80 leading-snug truncate">
                            {description}
                          </span>
                        )}
                      </span>
                    </span>
                    <ExternalLink
                      className="h-3.5 w-3.5 shrink-0 opacity-65"
                      strokeWidth={1.75}
                    />
                  </>
                );

                const commonClass = cn(
                  'w-full px-4 flex items-center justify-between gap-3 transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99]',
                  isCta ? 'py-4 shadow-sm' : 'py-3',
                );

                if (!interactive || !href) {
                  return (
                    <a
                      key={block.id}
                      href={href ?? '#'}
                      onClick={(e) => {
                        e.preventDefault();
                        if (interactive) {
                          onBlockClick?.(block);
                        }
                      }}
                      className={cn(commonClass, !href && 'opacity-65 cursor-default')}
                      style={buttonStyle}
                    >
                      {innerContent}
                    </a>
                  );
                }

                if (!isExternal && href.startsWith('/')) {
                  return (
                    <Link
                      key={block.id}
                      href={href}
                      onClick={() => onBlockClick?.(block)}
                      className={commonClass}
                      style={buttonStyle}
                    >
                      {innerContent}
                    </Link>
                  );
                }

                return (
                  <a
                    key={block.id}
                    href={href}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    onClick={() => onBlockClick?.(block)}
                    className={commonClass}
                    style={buttonStyle}
                  >
                    {innerContent}
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mandatory brand badge on FREE plan */}
      {showBadge && (
        <div className="w-full px-5 pb-7 pt-2 flex justify-center">
          <Link
            href="/"
            onClick={(e) => {
              if (!interactive) e.preventDefault();
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium transition-opacity hover:opacity-85"
            style={{
              backgroundColor: hexToRgba(theme.text, 0.06) ?? 'rgba(128,128,128,0.1)',
              color: theme.text_secondary,
              border: `1px solid ${dividerColor}`,
            }}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>{promoBadgeText}</span>
          </Link>
        </div>
      )}
    </div>
  );
}
