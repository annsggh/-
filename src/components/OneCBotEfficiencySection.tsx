import { useMemo, useState } from 'react';
import { AlertCircle, Bot, RefreshCw } from 'lucide-react';
import { useOneCAnalytics } from '../hooks/useOneCAnalytics';
import type { BotQueryAggregate } from '../hooks/useOneCAnalytics';
import { CountBreakdown } from './OneCAnalyticsSection';
import { MultiSeriesTrendChart, type TrendSeries } from './charts/MultiSeriesTrendChart';

const numberFormatter = new Intl.NumberFormat('ru-RU');
const percentageFormatter = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 1,
});
const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const KNOWN_OUTCOME_COLORS: Record<string, string> = {
  'Прямой ответ': '#2ECC71',
  'Список вариантов': '#E67E22',
  'Не найдено': '#B0B5C0',
};

const OTHER_OUTCOME_STYLES = [
  { color: '#2ECC71', dashArray: '7 4' },
  { color: '#E67E22', dashArray: '7 4' },
  { color: '#B0B5C0', dashArray: '7 4' },
];

function getDateKey(value: string): string | null {
  const date = /^(\d{4}-\d{2}-\d{2})(?:$|[ T])/.exec(value.trim())?.[1];
  if (!date) return null;

  const [year, month, day] = date.split('-').map(Number);
  const normalized = new Date(Date.UTC(year, month - 1, day))
    .toISOString()
    .slice(0, 10);
  return normalized === date ? date : null;
}

function formatDateLabel(value: string): string {
  return `${value.slice(8, 10)}.${value.slice(5, 7)}.${value.slice(0, 4)}`;
}

function sumCounts(rows: Array<{ count: number }>): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

function getOutcomeLabel(outcome: string): string {
  return outcome.trim() || 'Исход не указан';
}

function groupByOutcome(rows: BotQueryAggregate[]) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = getOutcomeLabel(row.outcome);
    counts.set(label, (counts.get(label) ?? 0) + row.count);
  }
  return [...counts]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

function buildOutcomeTrend(rows: BotQueryAggregate[]) {
  const countsByDate = new Map<string, Map<string, number>>();
  const outcomes = new Set<string>();
  const dates = new Set<string>();

  for (const row of rows) {
    const date = getDateKey(row.date);
    if (date === null) continue;

    const outcome = getOutcomeLabel(row.outcome);
    dates.add(date);
    outcomes.add(outcome);
    const outcomeCounts = countsByDate.get(date) ?? new Map<string, number>();
    outcomeCounts.set(outcome, (outcomeCounts.get(outcome) ?? 0) + row.count);
    countsByDate.set(date, outcomeCounts);
  }

  const orderedDates = [...dates].sort();
  const totals = new Map<string, number>();
  for (const dateCounts of countsByDate.values()) {
    for (const [outcome, count] of dateCounts) {
      totals.set(outcome, (totals.get(outcome) ?? 0) + count);
    }
  }

  const orderedOutcomes = [...outcomes].sort(
    (a, b) => (totals.get(b) ?? 0) - (totals.get(a) ?? 0)
  );
  const series: TrendSeries[] = orderedOutcomes.map((label, index) => {
    const color =
      KNOWN_OUTCOME_COLORS[label] ??
      OTHER_OUTCOME_STYLES[
        index % OTHER_OUTCOME_STYLES.length
      ].color;
    const style =
      label in KNOWN_OUTCOME_COLORS
        ? {}
        : OTHER_OUTCOME_STYLES[index % OTHER_OUTCOME_STYLES.length];
    return {
      label,
      color,
      ...style,
      counts: orderedDates.map(
        (date) => countsByDate.get(date)?.get(label) ?? 0
      ),
    };
  });

  return { dates: orderedDates, series };
}

function formatShare(count: number, total: number): string {
  if (total === 0) return '—';
  return `${percentageFormatter.format((count / total) * 100)}%`;
}

export function OneCBotEfficiencySection() {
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

  const botQueries = analytics?.botQueries ?? [];
  const availableDates = useMemo(
    () =>
      [...new Set(botQueries.map((row) => getDateKey(row.date)).filter((date) => date !== null))]
        .sort(),
    [botQueries]
  );
  const filteredQueries = useMemo(
    () =>
      botQueries.filter((row) => {
        if (!dateFrom && !dateTo) return true;
        const date = getDateKey(row.date);
        return (
          date !== null &&
          (!dateFrom || date >= dateFrom) &&
          (!dateTo || date <= dateTo)
        );
      }),
    [botQueries, dateFrom, dateTo]
  );
  const trend = useMemo(() => buildOutcomeTrend(filteredQueries), [filteredQueries]);
  const outcomeGroups = useMemo(
    () => groupByOutcome(filteredQueries),
    [filteredQueries]
  );
  const totalCount = sumCounts(filteredQueries);
  const countForOutcome = (outcome: string) =>
    outcomeGroups.find((group) => group.label === outcome)?.count ?? 0;
  const undatedCount = botQueries.reduce(
    (total, row) => total + (getDateKey(row.date) === null ? row.count : 0),
    0
  );

  return (
    <div className="space-y-5">
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-lg text-slate-900">
                Эффективность чат-бота · агрегаты 1С
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Исходы рассчитаны по группам endpoint и полю count; варианты ответов
                показаны отдельно от прямых ответов.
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

        <label
          className="mt-5 block text-xs font-medium text-slate-700"
          htmlFor="onec-bot-endpoint"
        >
          Публичный endpoint
        </label>
        <input
          id="onec-bot-endpoint"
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
          Загружаем исходы запросов бота из 1С…
        </div>
      ) : analytics ? (
        <>
          {loading && (
            <p className="text-xs text-slate-500" role="status">
              Обновление; пока отображаются данные последней успешной загрузки.
            </p>
          )}

          <section className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="bot-date-from"
                  className="block text-xs font-medium text-slate-600"
                >
                  С даты
                </label>
                <input
                  id="bot-date-from"
                  type="date"
                  min={availableDates[0]}
                  max={dateTo || availableDates.at(-1)}
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                  className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  disabled={availableDates.length === 0}
                />
              </div>
              <div>
                <label
                  htmlFor="bot-date-to"
                  className="block text-xs font-medium text-slate-600"
                >
                  По дату
                </label>
                <input
                  id="bot-date-to"
                  type="date"
                  min={dateFrom || availableDates[0]}
                  max={availableDates.at(-1)}
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                  className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  disabled={availableDates.length === 0}
                />
              </div>
              <span className="pb-2 text-xs text-slate-500">
                {dateFrom || dateTo ? 'Фильтр применяется к KPI и графикам' : 'Все даты'}
              </span>
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                  }}
                  className="pb-2 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                >
                  Сбросить даты
                </button>
              )}
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <div className="metric-card metric-card--compact metric-card--emerald rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Запросы боту</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(totalCount)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {dateFrom || dateTo ? 'В выбранном периоде' : 'Сумма поля count'}
              </p>
            </div>
            <div className="metric-card metric-card--compact metric-card--plum rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Прямой ответ</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(countForOutcome('Прямой ответ'))}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatShare(countForOutcome('Прямой ответ'), totalCount)} от запросов
              </p>
            </div>
            <div className="metric-card metric-card--compact metric-card--clay rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Список вариантов</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(countForOutcome('Список вариантов'))}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatShare(countForOutcome('Список вариантов'), totalCount)} от запросов
              </p>
            </div>
            <div className="metric-card metric-card--compact metric-card--ochre rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Не найдено</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(countForOutcome('Не найдено'))}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatShare(countForOutcome('Не найдено'), totalCount)} от запросов
              </p>
            </div>
          </div>

          {undatedCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-600 bg-slate-800/60 px-3.5 py-2.5 text-xs">
              <span className="text-slate-300">
                Дата не указана
                <span className="ml-2 text-slate-400">
                  {dateFrom || dateTo
                    ? 'вне выбранного периода'
                    : 'не включено в динамику'}
                </span>
              </span>
              <span className="font-mono-tabular font-semibold text-white">
                {numberFormatter.format(undatedCount)}
              </span>
            </div>
          )}

          <MultiSeriesTrendChart
            title="Динамика исходов запросов бота"
            description="Количество запросов по датам и исходам · сумма поля count"
            dates={trend.dates}
            series={trend.series}
            emptyMessage="Нет запросов с корректной датой для построения динамики."
          />

          <CountBreakdown
            title="Распределение запросов по исходам"
            groups={outcomeGroups}
            emptyMessage="В выбранном периоде нет агрегатов запросов бота."
            tone="green"
          />
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Проверьте адрес endpoint и нажмите «Загрузить данные», чтобы открыть аналитику
          чат-бота.
        </div>
      )}
    </div>
  );
}
