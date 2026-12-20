'use client';

import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '@/components/providers/app-providers';
import type { TrendPoint } from '@/domain/dashboard';
import { formatCurrencyCents } from '@/i18n';
import { cn } from '@/lib/utils';

type ChartMetric = 'sales' | 'leads' | 'visitors';

export function DashboardTrendChart({
  series,
  currency,
}: {
  series: TrendPoint[];
  currency: string;
}) {
  const { t, locale, effectiveTheme } = useApp();
  const [metric, setMetric] = useState<ChartMetric>('sales');

  const isDark = effectiveTheme === 'dark';
  const strokePrimary = isDark ? '#EDEDED' : '#0D0D0D';
  const strokePrev = isDark ? '#767676' : '#9A9A9A';
  const gridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(13,13,13,0.07)';
  const tickColor = isDark ? '#9F9F9F' : '#5D5D5D';
  const tooltipBg = isDark ? '#FFFFFF' : '#303030';
  const tooltipText = isDark ? '#0D0D0D' : '#EDEDED';

  const chartData = series.map((pt) => ({
    label: pt.label,
    current:
      metric === 'sales' ? pt.salesCents / 100 : metric === 'leads' ? pt.leads : pt.visitors,
    previous:
      metric === 'sales'
        ? pt.prevSalesCents / 100
        : metric === 'leads'
          ? pt.prevLeads
          : pt.prevVisitors,
  }));

  const hasData = chartData.some((d) => d.current > 0 || d.previous > 0);

  const metrics: Array<{ id: ChartMetric; label: string }> = [
    { id: 'sales', label: t.dashboard.chartMetrics.sales },
    { id: 'leads', label: t.dashboard.chartMetrics.leads },
    { id: 'visitors', label: t.dashboard.chartMetrics.visitors },
  ];

  const formatValue = (val: number) => {
    if (metric === 'sales') {
      return formatCurrencyCents(Math.round(val * 100), currency, locale);
    }
    return String(val);
  };

  return (
    <div className="surface-card rounded-[var(--radius-panel)] p-5 sm:p-6 flex flex-col gap-5 h-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[18px] font-semibold text-text-primary leading-snug">
            {t.dashboard.chartTitle}
          </h2>
          <p className="text-[13px] text-text-secondary">{t.dashboard.chartSubtitle}</p>
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] bg-surface-inset p-0.5">
          {metrics.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMetric(m.id)}
              className={cn(
                'h-7 px-2.5 rounded-[6px] text-[12px] font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer',
                metric === m.id
                  ? 'bg-surface-elevated text-text-primary surface-ring'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {hasData ? (
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="sspChartFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokePrimary} stopOpacity={isDark ? 0.16 : 0.1} />
                  <stop offset="100%" stopColor={strokePrimary} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: tickColor, fontSize: 12 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: tickColor, fontSize: 12 }}
                width={metric === 'sales' ? 56 : 36}
                tickFormatter={(v: number) =>
                  metric === 'sales' ? (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`) : `${v}`
                }
              />
              <Tooltip
                cursor={{ stroke: strokePrev, strokeWidth: 1, strokeDasharray: '4 4' }}
                contentStyle={{
                  backgroundColor: tooltipBg,
                  color: tooltipText,
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '12px',
                  boxShadow: '0 10px 26px rgba(0,0,0,0.18)',
                }}
                labelStyle={{ color: tooltipText, fontWeight: 600, marginBottom: '4px' }}
                itemStyle={{ color: tooltipText, padding: 0 }}
                formatter={(value, name) => [
                  formatValue(typeof value === 'number' ? value : Number(value ?? 0)),
                  name === 'current' ? t.dashboard.chartSeriesCurrent : t.dashboard.chartSeriesPrev,
                ]}
              />
              <Area
                type="monotone"
                dataKey="previous"
                stroke={strokePrev}
                strokeWidth={1.5}
                strokeDasharray="4 4"
                fill="none"
                dot={false}
                activeDot={{ r: 3, fill: strokePrev }}
              />
              <Area
                type="monotone"
                dataKey="current"
                stroke={strokePrimary}
                strokeWidth={2}
                fill="url(#sspChartFill)"
                dot={{ r: 3, fill: strokePrimary, strokeWidth: 0 }}
                activeDot={{ r: 5, fill: strokePrimary, strokeWidth: 0 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[260px] rounded-[var(--radius-card)] bg-surface-panel flex items-center justify-center p-6 text-center">
          <p className="text-[14px] text-text-secondary">{t.dashboard.emptyChartNotice}</p>
        </div>
      )}

      <div className="flex items-center gap-5 text-[12px] text-text-secondary pt-1">
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-0.5 w-4 rounded-full"
            style={{ backgroundColor: strokePrimary }}
          />
          {t.dashboard.chartSeriesCurrent}
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-0 w-4 border-t border-dashed"
            style={{ borderColor: strokePrev }}
          />
          {t.dashboard.chartSeriesPrev}
        </span>
      </div>
    </div>
  );
}
