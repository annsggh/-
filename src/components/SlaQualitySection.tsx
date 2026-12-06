import { useMemo, useState } from 'react';
import { AlertCircle, Gauge, RefreshCw } from 'lucide-react';
import type { SupportTicket } from '../types/support';
import {
  useOneCAnalytics,
  type QualityAggregate,
  type SlaAggregate,
  type SlaSummary,
} from '../hooks/useOneCAnalytics';
import { CountBreakdown, type CountGroup } from './OneCAnalyticsSection';
import {
  MultiSeriesTrendChart,
  type TrendSeries,
} from './charts/MultiSeriesTrendChart';

const numberFormatter = new Intl.NumberFormat('ru-RU');
const decimalFormatter = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 1,
});
const percentFormatter = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 1,
});
const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const RESOLVED_STATUSES = new Set([
  'решено',
  'решен',
  'решена',
  'закрыто',
  'закрыт',
  'закрыта',
  'обработано',
  'выполнено',
]);
const UNRESOLVED_STATUSES = new Set([
  'в работе',
  'новое',
  'открыто',
  'открыт',
  'открыта',
  'ожидает',
  'в ожидании',
]);
const RESOLVED_LABELS = new Set([
  ...RESOLVED_STATUSES,
  'помогло',
]);
const UNRESOLVED_LABELS = new Set([
  ...UNRESOLVED_STATUSES,
  'не помогло',
]);
const NEUTRAL_LABELS = new Set([
  'отвечено',
  'статус не указан',
  'оценка не указана',
]);

interface SlaReportProps {
  rows: SlaAggregate[];
  quality: QualityAggregate[];
  summary?: SlaSummary;
  sourceLabel: string;
  dateFrom: string;
  dateTo: string;
  dateFilterEnabled: boolean;
  availableDates: string[];
  onDateFromChange?: (value: string) => void;
  onDateToChange?: (value: string) => void;
}

interface TimeMetric {
  value: number | null;
  sampleCount: number;
}

function getDateKey(value: string): string | null {
  const date = /^(\d{4}-\d{2}-\d{2})(?:$|[ T])/.exec(value.trim())?.[1];
  if (!date) return null;
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === date
    ? date
    : null;
}

function sumCounts(rows: Array<{ count: number }>): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

function getStatusState(row: SlaAggregate): 'resolved' | 'unresolved' | null {
  if (row.state) return row.state;
  const status = row.status.trim().toLocaleLowerCase('ru-RU');
  if (RESOLVED_STATUSES.has(status)) return 'resolved';
  if (UNRESOLVED_STATUSES.has(status)) return 'unresolved';
  return null;
}

function getRatingLabel(rating: string | number | null): string {
  if (rating === null || String(rating).trim() === '') return 'Оценка не указана';
  return String(rating).trim();
}

function groupBy<T>(
  rows: T[],
  getLabel: (row: T) => string,
  getCount: (row: T) => number
): CountGroup[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = getLabel(row);
    counts.set(label, (counts.get(label) ?? 0) + getCount(row));
  }
  return [...counts]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

function buildTrend<T extends { date: string; count: number }>(
  rows: T[],
  getLabel: (row: T) => string
) {
  const byDateAndLabel = new Map<string, Map<string, number>>();
  const dates = new Set<string>();
  const labels = new Set<string>();

  for (const row of rows) {
    const date = getDateKey(row.date);
    if (!date) continue;
    const label = getLabel(row);
    dates.add(date);
    labels.add(label);
    const counts = byDateAndLabel.get(date) ?? new Map<string, number>();
    counts.set(label, (counts.get(label) ?? 0) + row.count);
    byDateAndLabel.set(date, counts);
  }

  const orderedDates = [...dates].sort();
  const orderedLabels = [...labels].sort((a, b) => a.localeCompare(b, 'ru'));
  const colors = ['#2ECC71', '#E67E22', '#B0B5C0'];
  const dashPatterns = [undefined, '7 4', '2 4', '8 3 2 3'];
  return {
    dates: orderedDates,
    series: orderedLabels.map(
      (label, index): TrendSeries => ({
        label,
        color: NEUTRAL_LABELS.has(label.toLocaleLowerCase('ru-RU'))
          ? '#B0B5C0'
          : RESOLVED_LABELS.has(label.toLocaleLowerCase('ru-RU'))
            ? '#2ECC71'
            : UNRESOLVED_LABELS.has(label.toLocaleLowerCase('ru-RU'))
              ? '#E67E22'
              : colors[index % colors.length],
        dashArray: dashPatterns[index % dashPatterns.length],
        counts: orderedDates.map(
          (date) => byDateAndLabel.get(date)?.get(label) ?? 0
        ),
      })
    ),
  };
}

function formatShare(count: number, total: number): string {
  if (total <= 0) return '—';
  return `${percentFormatter.format((count / total) * 100)}%`;
}

function formatMinutes(value: number | null): string {
  return value === null ? '—' : `${decimalFormatter.format(value)} мин`;
}

function getWeightedTimeMetric(
  rows: SlaAggregate[],
  summary: SlaSummary | undefined,
  dateFiltered: boolean,
  metric: 'response' | 'resolution'
): TimeMetric {
  const averageKey =
    metric === 'response' ? 'avgResponseMinutes' : 'avgResolutionMinutes';
  const countKey = metric === 'response' ? 'responseCount' : 'resolutionCount';

  if (!dateFiltered && summary?.[averageKey] !== null && summary?.[averageKey] !== undefined) {
    return {
      value: summary[averageKey],
      sampleCount: summary[countKey] ?? 0,
    };
  }

  const usableRows = rows.filter(
    (row) =>
      row[countKey] !== null &&
      row[countKey] > 0 &&
      (row[averageKey] !== null ||
        (metric === 'response' && row.sumResponseMinutes !== null))
  );
  if (usableRows.length === 0) {
    const aggregateValues = rows
      .map((row) => row[averageKey])
      .filter((value): value is number => value !== null);
    return aggregateValues.length === 1
      ? { value: aggregateValues[0], sampleCount: 0 }
      : { value: null, sampleCount: 0 };
  }

  const samples = usableRows.reduce((total, row) => total + (row[countKey] ?? 0), 0);
  const totalMinutes = usableRows.reduce((total, row) => {
    const sampleCount = row[countKey] ?? 0;
    const sum =
      metric === 'response' && row.sumResponseMinutes !== null
        ? row.sumResponseMinutes
        : (row[averageKey] ?? 0) * sampleCount;
    return total + sum;
  }, 0);
  return {
    value: samples > 0 ? totalMinutes / samples : null,
    sampleCount: samples,
  };
}

function getMedianTime(
  rows: SlaAggregate[],
  summary: SlaSummary | undefined,
  dateFiltered: boolean,
  metric: 'response' | 'resolution'
): number | null {
  const key =
    metric === 'response' ? 'medianResponseMinutes' : 'medianResolutionMinutes';
  if (!dateFiltered && summary?.[key] !== null && summary?.[key] !== undefined) {
    return summary[key];
  }
  const values = rows
    .map((row) => row[key])
    .filter((value): value is number => value !== null);
  return values.length === 1 ? values[0] : null;
}

function MetricCard({
  label,
  value,
  detail,
  accent,
}: {
  label: string;
  value: string;
  detail: string;
  accent: 'emerald' | 'orange' | 'muted';
}) {
  const accentClass =
    accent === 'emerald'
      ? 'metric-card--emerald'
      : accent === 'orange'
        ? 'metric-card--ochre'
        : 'metric-card--neutral';
  return (
    <div className={`metric-card metric-card--compact ${accentClass} rounded-xl border border-slate-200 bg-white p-4`}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </div>
  );
}

function SlaQualityReport({
  rows,
  quality,
  summary,
  sourceLabel,
  dateFrom,
  dateTo,
  dateFilterEnabled,
  availableDates,
  onDateFromChange,
  onDateToChange,
}: SlaReportProps) {
  const [groupDimension, setGroupDimension] = useState<'status' | 'category'>(
    'status'
  );
  const dateFiltered = Boolean(dateFrom || dateTo);
  const filteredRows = useMemo(
    () =>
      rows.filter((row) => {
        if (!dateFiltered) return true;
        const date = getDateKey(row.date);
        return (
          date !== null &&
          (!dateFrom || date >= dateFrom) &&
          (!dateTo || date <= dateTo)
        );
      }),
    [rows, dateFrom, dateTo, dateFiltered]
  );
  const filteredQuality = useMemo(
    () =>
      quality.filter((row) => {
        if (!dateFiltered) return true;
        const date = getDateKey(row.date);
        return (
          date !== null &&
          (!dateFrom || date >= dateFrom) &&
          (!dateTo || date <= dateTo)
        );
      }),
    [quality, dateFrom, dateTo, dateFiltered]
  );

  const resolvedFromRows = sumCounts(
    filteredRows.filter((row) => getStatusState(row) === 'resolved')
  );
  const unresolvedFromRows = sumCounts(
    filteredRows.filter((row) => getStatusState(row) === 'unresolved')
  );
  const classifiedFromRows = resolvedFromRows + unresolvedFromRows;
  const resolvedCount =
    !dateFiltered && summary?.resolvedCount !== null && summary?.resolvedCount !== undefined
      ? summary.resolvedCount
      : resolvedFromRows;
  const unresolvedCount =
    !dateFiltered && summary?.unresolvedCount !== null && summary?.unresolvedCount !== undefined
      ? summary.unresolvedCount
      : unresolvedFromRows;
  const classifiedCount = resolvedCount + unresolvedCount;
  const unclassifiedStatusCount =
    !dateFiltered &&
    summary?.unclassifiedStatusCount !== null &&
    summary?.unclassifiedStatusCount !== undefined
      ? summary.unclassifiedStatusCount
      : Math.max(0, sumCounts(filteredRows) - classifiedFromRows);

  const helpfulCount = sumCounts(
    filteredQuality.filter((row) => getRatingLabel(row.rating) === 'Помогло')
  );
  const notHelpfulCount = sumCounts(
    filteredQuality.filter((row) => getRatingLabel(row.rating) === 'Не помогло')
  );
  const classifiedRatings = helpfulCount + notHelpfulCount;
  const otherRatingCount = sumCounts(
    filteredQuality.filter(
      (row) =>
        row.rating !== null &&
        String(row.rating).trim() !== '' &&
        getRatingLabel(row.rating) !== 'Помогло' &&
        getRatingLabel(row.rating) !== 'Не помогло'
    )
  );

  const responseAverage = getWeightedTimeMetric(
    filteredRows,
    summary,
    dateFiltered,
    'response'
  );
  const resolutionAverage = getWeightedTimeMetric(
    filteredRows,
    summary,
    dateFiltered,
    'resolution'
  );
  const responseMedian = getMedianTime(
    filteredRows,
    summary,
    dateFiltered,
    'response'
  );
  const resolutionMedian = getMedianTime(
    filteredRows,
    summary,
    dateFiltered,
    'resolution'
  );

  const statusGroups = useMemo(
    () =>
      groupBy(
        filteredRows,
        (row) => row.status.trim() || 'Статус не указан',
        (row) => row.count
      ),
    [filteredRows]
  );
  const categoryGroups = useMemo(
    () =>
      groupBy(
        filteredRows,
        (row) => row.category.trim() || 'Категория не указана',
        (row) => row.count
      ),
    [filteredRows]
  );
  const qualityGroups = useMemo(
    () =>
      groupBy(
        filteredQuality,
        (row) => getRatingLabel(row.rating),
        (row) => row.count
      ),
    [filteredQuality]
  );
  const trendSource =
    groupDimension === 'status'
      ? filteredRows
      : filteredRows.map((row) => ({
          date: row.date,
          category: row.category,
          status: row.status,
          count: row.count,
        }));
  const trend = buildTrend(
    trendSource,
    (row) =>
      groupDimension === 'status'
        ? row.status.trim() || 'Статус не указан'
        : row.category.trim() || 'Категория не указана'
  );
  const qualityTrend = buildTrend(
    filteredQuality.map((row) => ({
      date: row.date,
      rating: getRatingLabel(row.rating),
      count: row.count,
    })),
    (row) => row.rating
  );
  const undatedCount = sumCounts(
    rows.filter((row) => getDateKey(row.date) === null)
  );
  const undatedQualityCount = sumCounts(
    quality.filter((row) => getDateKey(row.date) === null)
  );
  const ratedTotal = sumCounts(
    filteredQuality.filter(
      (row) => row.rating !== null && String(row.rating).trim() !== ''
    )
  );
  const missingRatingValueCount = sumCounts(
    filteredQuality.filter(
      (row) => row.rating === null || String(row.rating).trim() === ''
    )
  );
  const filteredAppealCount = sumCounts(filteredRows);
  const unratedCount = Math.max(
    missingRatingValueCount,
    filteredAppealCount - ratedTotal
  );

  return (
    <div className="space-y-5">
      {dateFilterEnabled && (
        <section className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="sla-date-from" className="block text-xs font-medium text-slate-600">
                С даты
              </label>
              <input
                id="sla-date-from"
                type="date"
                min={availableDates[0]}
                max={dateTo || availableDates.at(-1)}
                value={dateFrom}
                onChange={(event) => onDateFromChange?.(event.target.value)}
                className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                disabled={availableDates.length === 0}
              />
            </div>
            <div>
              <label htmlFor="sla-date-to" className="block text-xs font-medium text-slate-600">
                По дату
              </label>
              <input
                id="sla-date-to"
                type="date"
                min={dateFrom || availableDates[0]}
                max={availableDates.at(-1)}
                value={dateTo}
                onChange={(event) => onDateToChange?.(event.target.value)}
                className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                disabled={availableDates.length === 0}
              />
            </div>
            <span className="pb-2 text-xs text-slate-500">
              {dateFiltered ? 'Фильтр применяется к агрегатам' : 'Все даты'}
            </span>
            {dateFiltered && (
              <button
                type="button"
                onClick={() => {
                  onDateFromChange?.('');
                  onDateToChange?.('');
                }}
                className="pb-2 text-xs font-medium text-emerald-700 hover:text-emerald-800"
              >
                Сбросить даты
              </button>
            )}
          </div>
        </section>
      )}

      <p className="text-xs text-slate-500">{sourceLabel}</p>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label="Обращения"
          value={numberFormatter.format(sumCounts(filteredRows))}
          detail={dateFiltered ? 'В выбранном периоде' : 'Сумма поля count'}
          accent="muted"
        />
        <MetricCard
          label="Решено"
          value={numberFormatter.format(resolvedCount)}
          detail={`${formatShare(resolvedCount, classifiedCount)} среди классифицированных`}
          accent="emerald"
        />
        <MetricCard
          label="Не решено"
          value={numberFormatter.format(unresolvedCount)}
          detail={`${formatShare(unresolvedCount, classifiedCount)} среди классифицированных`}
          accent="orange"
        />
        <MetricCard
          label="Статус не классифицирован"
          value={numberFormatter.format(unclassifiedStatusCount)}
          detail="Не включено в доли решения"
          accent="muted"
        />
        <MetricCard
          label="Ответ помог"
          value={numberFormatter.format(helpfulCount)}
          detail={`${formatShare(helpfulCount, classifiedRatings)} по оценкам`}
          accent="emerald"
        />
        <MetricCard
          label="Ответ не помог"
          value={numberFormatter.format(notHelpfulCount)}
          detail={`${formatShare(notHelpfulCount, classifiedRatings)} по оценкам`}
          accent="orange"
        />
        <MetricCard
          label="Среднее время ответа"
          value={formatMinutes(responseAverage.value)}
          detail={
            responseAverage.value === null
              ? 'Не передаётся endpoint'
              : responseAverage.sampleCount > 0
                ? `Зафиксировано ответов: ${numberFormatter.format(responseAverage.sampleCount)}`
                : 'Агрегат есть; число измерений не передано'
          }
          accent="emerald"
        />
        <MetricCard
          label="Медиана времени ответа"
          value={formatMinutes(responseMedian)}
          detail={
            responseMedian === null
              ? 'Нет единого значения для периода'
              : 'Значение из доступных данных'
          }
          accent="emerald"
        />
        <MetricCard
          label="Среднее время решения"
          value={formatMinutes(resolutionAverage.value)}
          detail={
            resolutionAverage.value === null
              ? 'Дата решения не передаётся endpoint'
              : resolutionAverage.sampleCount > 0
                ? `Решений с временем: ${numberFormatter.format(resolutionAverage.sampleCount)}`
                : 'Агрегат есть; число измерений не передано'
          }
          accent="muted"
        />
        <MetricCard
          label="Медиана времени решения"
          value={formatMinutes(resolutionMedian)}
          detail={
            resolutionMedian === null
              ? 'Дата решения не передаётся endpoint'
              : 'Значение из SLA-агрегата'
          }
          accent="muted"
        />
      </div>

      {undatedCount > 0 && (
        <p className="rounded-lg border border-slate-600 bg-slate-800/60 px-3.5 py-2.5 text-xs text-slate-300">
          Дата обращения не указана: {numberFormatter.format(undatedCount)} · исключено
          {dateFiltered ? ' из выбранного периода и временных графиков.' : ' из временных графиков.'}
        </p>
      )}
      {undatedQualityCount > 0 && (
        <p className="rounded-lg border border-slate-600 bg-slate-800/60 px-3.5 py-2.5 text-xs text-slate-300">
          Дата оценки не указана: {numberFormatter.format(undatedQualityCount)} ·
          исключено из динамики качества
          {dateFiltered ? ' и выбранного периода.' : '.'}
        </p>
      )}
      {unclassifiedStatusCount > 0 && (
        <p className="rounded-lg border border-orange-500/40 bg-orange-500/10 px-3.5 py-2.5 text-xs text-orange-200">
          {numberFormatter.format(unclassifiedStatusCount)} обращений имеют статус
          без однозначной классификации решения; они остаются в разбивке по статусам,
          но не включены в доли «Решено» и «Не решено».
        </p>
      )}
      {otherRatingCount > 0 && (
        <p className="rounded-lg border border-orange-500/40 bg-orange-500/10 px-3.5 py-2.5 text-xs text-orange-200">
          {numberFormatter.format(otherRatingCount)} оценок не совпадают с точными
          значениями «Помогло» и «Не помогло» и не включены в доли полезности.
        </p>
      )}
      {unratedCount > 0 && (
        <p className="rounded-lg border border-slate-600 bg-slate-800/60 px-3.5 py-2.5 text-xs text-slate-300">
          Оценка полезности отсутствует у {numberFormatter.format(unratedCount)} из{' '}
          {numberFormatter.format(filteredAppealCount)} обращений. Она не выводится из исхода
          чат-бота.
        </p>
      )}

      <section className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Динамика обращений: группировка по дате и выбранному измерению.
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="sla-trend-group" className="text-xs text-slate-500">
              Серии
            </label>
            <select
              id="sla-trend-group"
              value={groupDimension}
              onChange={(event) =>
                setGroupDimension(event.target.value as 'status' | 'category')
              }
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value="status">По статусу</option>
              <option value="category">По категории</option>
            </select>
          </div>
        </div>
        <MultiSeriesTrendChart
          title={
            groupDimension === 'status'
              ? 'Динамика обращений по статусам'
              : 'Динамика обращений по категориям'
          }
          description="Количество обращений по датам · сумма поля count"
          dates={trend.dates}
          series={trend.series}
          emptyMessage="Для выбранного периода нет обращений с корректной датой."
        />
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <CountBreakdown
          title="Обращения по статусам"
          groups={statusGroups}
          emptyMessage="В выбранном периоде нет агрегатов по статусам."
          tone="orange"
        />
        <CountBreakdown
          title="Обращения по категориям"
          groups={categoryGroups}
          emptyMessage="В выбранном периоде нет агрегатов по категориям."
          tone="green"
        />
      </div>

      <div className="grid grid-cols-1 gap-4">
        <MultiSeriesTrendChart
          title="Динамика оценок полезности"
          description="Количество оценок по дате и значению rating"
          dates={qualityTrend.dates}
          series={qualityTrend.series}
          emptyMessage="Endpoint или набор данных не содержит оценок с корректной датой."
        />
        <CountBreakdown
          title="Качество ответов по оценке"
          groups={qualityGroups}
          emptyMessage="Оценка полезности не передаётся в выбранном источнике."
          tone="green"
        />
      </div>
    </div>
  );
}

export function OneCSlaQualitySection() {
  const {
    endpoint,
    setEndpoint,
    analytics,
    loading,
    error,
    lastUpdated,
    refresh,
  } = useOneCAnalytics();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const rows = useMemo(
    () =>
      analytics?.sla?.length
        ? analytics.sla
        : analytics?.appeals.map((row) => ({
            date: row.date,
            category: row.category,
            status: row.status,
            state: null,
            count: row.count,
            responseCount: null,
            sumResponseMinutes: null,
            avgResponseMinutes: null,
            medianResponseMinutes: null,
            resolutionCount: null,
            avgResolutionMinutes: null,
            medianResolutionMinutes: null,
          })) ?? [],
    [analytics]
  );
  const quality = useMemo(
    () =>
      analytics?.quality?.length
        ? analytics.quality
        : analytics?.appeals
            .filter((row) => row.rating !== null)
            .map((row) => ({
              date: row.date,
              category: row.category,
              rating: row.rating,
              count: row.count,
            })) ?? [],
    [analytics]
  );
  const availableDates = useMemo(
    () =>
      [...new Set(rows.map((row) => getDateKey(row.date)).filter((date) => date !== null))]
        .sort(),
    [rows]
  );

  return (
    <div className="space-y-5">
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-lg text-slate-900">
                Качество ответов и SLA · агрегаты 1С
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Показатели строятся только по данным endpoint. Неоднозначные статусы
                и отсутствующие временные поля остаются явно не классифицированными.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading || !endpoint.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Загрузка…' : analytics ? 'Обновить' : 'Загрузить данные'}
          </button>
        </div>
        <label className="mt-5 block text-xs font-medium text-slate-700" htmlFor="onec-sla-endpoint">
          Публичный endpoint
        </label>
        <input
          id="onec-sla-endpoint"
          type="url"
          value={endpoint}
          onChange={(event) => setEndpoint(event.target.value)}
          spellCheck={false}
          className="mt-1.5 min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span aria-live="polite" className={error ? 'text-red-700' : 'text-slate-500'}>
            {error ? (
              <span className="inline-flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {error}
              </span>
            ) : loading ? (
              'Загрузка данных…'
            ) : (
              'Данные загружены'
            )}
          </span>
          <span className="text-slate-500">
            Последнее обновление:{' '}
            {lastUpdated ? dateTimeFormatter.format(lastUpdated) : 'ещё не загружались'}
          </span>
        </div>
      </section>

      {loading && !analytics ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Загружаем данные SLA и оценок из 1С…
        </div>
      ) : analytics ? (
        <>
          {loading && (
            <p className="text-xs text-slate-500" role="status">
              Обновление; пока отображаются данные последней успешной загрузки.
            </p>
          )}
          <SlaQualityReport
            rows={rows}
            quality={quality}
            summary={analytics.slaSummary}
            sourceLabel={`Источник: ${analytics.sla?.length ? 'sla' : 'appeals.status fallback'} · ${analytics.quality?.length ? 'quality' : 'appeals.rating fallback'}; отсутствующие временные поля показываются как недоступные.`}
            dateFrom={dateFrom}
            dateTo={dateTo}
            dateFilterEnabled
            availableDates={availableDates}
            onDateFromChange={setDateFrom}
            onDateToChange={setDateTo}
          />
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Проверьте адрес endpoint и нажмите «Загрузить данные», чтобы открыть отчёт.
        </div>
      )}
    </div>
  );
}

export function DatasetSlaQualitySection({
  tickets,
}: {
  tickets: SupportTicket[];
}) {
  const rows: SlaAggregate[] = tickets.map((ticket) => {
    const responseMinutes =
      ticket.responseTimeSec === null ? null : ticket.responseTimeSec / 60;
    return {
      date: ticket.createdAt,
      category: ticket.category,
      status: ticket.status,
      state: ticket.status === 'Обработано' ? 'resolved' : 'unresolved',
      count: 1,
      responseCount: responseMinutes === null ? 0 : 1,
      sumResponseMinutes: responseMinutes,
      avgResponseMinutes: responseMinutes,
      medianResponseMinutes: responseMinutes,
      resolutionCount: null,
      avgResolutionMinutes: null,
      medianResolutionMinutes: null,
    };
  });
  const responseTimes = tickets
    .map((ticket) => ticket.responseTimeSec)
    .filter((value): value is number => value !== null)
    .map((value) => value / 60)
    .sort((a, b) => a - b);
  const median =
    responseTimes.length === 0
      ? null
      : responseTimes.length % 2 === 0
        ? (responseTimes[responseTimes.length / 2 - 1] +
            responseTimes[responseTimes.length / 2]) /
          2
        : responseTimes[Math.floor(responseTimes.length / 2)];
  const summary: SlaSummary = {
    resolvedCount: tickets.filter((ticket) => ticket.status === 'Обработано').length,
    unresolvedCount: tickets.filter((ticket) => ticket.status === 'Открыто').length,
    unclassifiedStatusCount: 0,
    responseCount: responseTimes.length,
    avgResponseMinutes:
      responseTimes.length > 0
        ? responseTimes.reduce((total, value) => total + value, 0) /
          responseTimes.length
        : null,
    medianResponseMinutes: median,
    resolutionCount: null,
    avgResolutionMinutes: null,
    medianResolutionMinutes: null,
  };

  return (
    <SlaQualityReport
      rows={rows}
      quality={[]}
      summary={summary}
      sourceLabel="Демо/файл: статусы и время ответа взяты из загруженных записей; оценка полезности и время решения в формате набора отсутствуют."
      dateFrom=""
      dateTo=""
      dateFilterEnabled={false}
      availableDates={[]}
    />
  );
}
