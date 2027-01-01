import React, { useId, useMemo, useState } from 'react';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { ActivityRecord, Project } from '../types';
import { getTimestampMs } from '../utils/validation';

export interface WeeklyTrendPoint {
  weekStartMs: number;
  weekEndMs: number;
  label: string;
  count: number;
}

interface CompletionTrendSparklineProps {
  projects: Project[];
  activities: ActivityRecord[];
  weeks?: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseLocalIsoDateMs(iso?: string): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) return null;
  const [y, m, d] = iso.trim().split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt.getTime();
}

function formatShortWeekLabel(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function buildWeeklyCompletionTrend(
  projects: Project[],
  activities: ActivityRecord[],
  weeks = 8,
  nowMs = Date.now()
): WeeklyTrendPoint[] {
  const safeWeeks = Math.max(2, weeks);
  const today = new Date(nowMs);
  const endOfTodayMs = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
    23,
    59,
    59,
    999
  ).getTime();

  const buckets: WeeklyTrendPoint[] = [];
  for (let i = safeWeeks - 1; i >= 0; i--) {
    const weekEndMs = endOfTodayMs - i * 7 * MS_PER_DAY;
    const weekStartMs = weekEndMs - 7 * MS_PER_DAY + 1;
    buckets.push({
      weekStartMs,
      weekEndMs,
      label: i === 0 ? 'This wk' : formatShortWeekLabel(weekStartMs),
      count: 0,
    });
  }

  // Deduplicate completion timestamps per project so each completed project counts once
  const completionTsByProject = new Map<string, number>();

  for (const act of activities) {
    if (act.entityType !== 'project' || act.activityType !== 'project_completed') {
      continue;
    }
    const ts = getTimestampMs(act.createdAt);
    if (ts <= 0) continue;
    const prev = completionTsByProject.get(act.entityId);
    if (prev === undefined || ts > prev) {
      completionTsByProject.set(act.entityId, ts);
    }
  }

  for (const proj of projects) {
    const actualMs = parseLocalIsoDateMs(proj.actualCompletionDate);
    if (actualMs !== null) {
      completionTsByProject.set(proj.id, actualMs);
      continue;
    }
    if (proj.status === 'completed' && !completionTsByProject.has(proj.id)) {
      const fallbackMs = getTimestampMs(proj.updatedAt ?? proj.createdAt);
      if (fallbackMs > 0) {
        completionTsByProject.set(proj.id, fallbackMs);
      }
    }
  }

  const windowStartMs = buckets[0].weekStartMs;
  for (const ts of completionTsByProject.values()) {
    if (ts < windowStartMs || ts > endOfTodayMs) continue;
    const bucketIndex = Math.floor((ts - windowStartMs) / (7 * MS_PER_DAY));
    if (bucketIndex >= 0 && bucketIndex < buckets.length) {
      buckets[bucketIndex].count += 1;
    }
  }

  return buckets;
}

export const CompletionTrendSparkline: React.FC<CompletionTrendSparklineProps> = ({
  projects,
  activities,
  weeks = 8,
}) => {
  const gradientId = useId();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(
    () => buildWeeklyCompletionTrend(projects, activities, weeks),
    [projects, activities, weeks]
  );

  const totalInWindow = useMemo(
    () => series.reduce((sum, pt) => sum + pt.count, 0),
    [series]
  );

  const maxCount = useMemo(
    () => Math.max(1, ...series.map((pt) => pt.count)),
    [series]
  );

  const currentWeekCount = series[series.length - 1]?.count ?? 0;
  const previousWeekCount = series[series.length - 2]?.count ?? 0;
  const weekDelta = currentWeekCount - previousWeekCount;

  const activeIndex = hoveredIdx ?? series.length - 1;
  const activePoint = series[activeIndex];

  const width = 240;
  const height = 40;
  const padX = 4;
  const padTop = 6;
  const padBottom = 5;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const coords = series.map((pt, idx) => {
    const xPct = series.length > 1 ? (idx / (series.length - 1)) * 100 : 50;
    const x =
      series.length > 1 ? padX + (idx / (series.length - 1)) * plotW : width / 2;
    const ratio = totalInWindow === 0 ? 0 : pt.count / maxCount;
    const y = padTop + plotH * (1 - ratio);
    const yPct = (y / height) * 100;
    return { x, y, xPct, yPct, pt };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${(height - padBottom).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(height - padBottom).toFixed(2)} Z`
      : '';

  const TrendIcon =
    weekDelta > 0 ? TrendingUp : weekDelta < 0 ? TrendingDown : Minus;
  const deltaTone =
    weekDelta > 0
      ? 'text-emerald-700 dark:text-emerald-400'
      : weekDelta < 0
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-slate-500 dark:text-slate-400';

  return (
    <div className="mt-2 pt-3 border-t border-slate-100 dark:border-slate-800/80 px-2 pb-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="min-w-0 flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Weekly Completion Trend
            <span className="ml-1.5 font-normal text-slate-400 dark:text-slate-500">
              ({weeks} wks)
            </span>
          </p>
          <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span>
              {activePoint.label}:{' '}
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                {activePoint.count}
              </strong>{' '}
              {activePoint.count === 1 ? 'build' : 'builds'}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className={`inline-flex items-center gap-0.5 font-medium ${deltaTone}`}>
              <TrendIcon className="w-3 h-3 shrink-0" />
              {weekDelta > 0 ? `+${weekDelta}` : weekDelta} vs last wk
            </span>
          </p>
        </div>
      </div>

      <div
        className="relative w-full sm:w-64 h-10 shrink-0 select-none"
        onMouseLeave={() => setHoveredIdx(null)}
        role="img"
        aria-label={`Weekly project completions over the last ${weeks} weeks: ${series
          .map((s) => `${s.label} ${s.count}`)
          .join(', ')}. Total ${totalInWindow}.`}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                className="text-emerald-500 dark:text-emerald-400"
                stopColor="currentColor"
                stopOpacity="0.22"
              />
              <stop
                offset="100%"
                className="text-emerald-500 dark:text-emerald-400"
                stopColor="currentColor"
                stopOpacity="0.01"
              />
            </linearGradient>
          </defs>

          {/* Subtle baseline */}
          <line
            x1={padX}
            y1={height - padBottom}
            x2={width - padX}
            y2={height - padBottom}
            className="text-slate-200 dark:text-slate-800"
            stroke="currentColor"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />

          {/* Area fill */}
          {areaPath && (
            <path d={areaPath} fill={`url(#${gradientId})`} />
          )}

          {/* Trend line */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              className="text-emerald-600 dark:text-emerald-400 transition-opacity duration-200"
              stroke="currentColor"
            />
          )}
        </svg>

        {/* Perfectly circular interactive dots positioned in container percentage space */}
        {coords.map((c, idx) => {
          const isHighlighted = idx === activeIndex;
          const isLast = idx === coords.length - 1;
          return (
            <button
              key={c.pt.weekStartMs}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              aria-label={`${c.pt.label}: ${c.pt.count} completed ${
                c.pt.count === 1 ? 'project' : 'projects'
              }`}
              style={{
                left: `calc(${((c.x / width) * 100).toFixed(3)}%)`,
              }}
              className="absolute inset-y-0 -translate-x-1/2 w-7 flex items-center justify-center cursor-pointer focus:outline-none group"
            >
              <span
                style={{ top: `${c.yPct.toFixed(3)}%` }}
                className={`absolute -translate-y-1/2 rounded-full transition-all duration-150 ${
                  isHighlighted
                    ? 'w-2.5 h-2.5 bg-emerald-600 dark:bg-emerald-400 ring-4 ring-emerald-500/20 dark:ring-emerald-400/25'
                    : isLast
                      ? 'w-2 h-2 bg-emerald-600 dark:bg-emerald-400'
                      : 'w-1.5 h-1.5 bg-emerald-600/60 dark:bg-emerald-400/60 opacity-0 group-hover:opacity-100'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
