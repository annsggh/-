import { useEffect, useState } from 'react';
import { AlertCircle, Database, RefreshCw } from 'lucide-react';

const DEFAULT_ENDPOINT =
  import.meta.env.VITE_ONE_C_ANALYTICS_URL ||
  'https://fiendishly-touched-vireo.cloudpub.ru/InfoBase13/hs/api/analytics';

interface AppealAggregate {
  date: string;
  category: string;
  status: string;
  rating: string | number | null;
  count: number;
}

interface BotQueryAggregate {
  date: string;
  outcome: string;
  count: number;
}

interface OneCAnalytics {
  appeals: AppealAggregate[];
  botQueries: BotQueryAggregate[];
}

interface CountGroup {
  label: string;
  count: number;
}

interface CategoryTrendSeries {
  label: string;
  counts: number[];
  color: string;
  dashArray?: string;
}

type AccentTone = 'green' | 'orange';

const ACCENT_COLORS: Record<AccentTone, string> = {
  green: '#2ECC71',
  orange: '#E67E22',
};

const TREND_SERIES_STYLES = [
  { color: '#2ECC71' },
  { color: '#E67E22' },
  { color: '#B0B5C0' },
  { color: '#2ECC71', dashArray: '7 4' },
  { color: '#E67E22', dashArray: '7 4' },
  { color: '#B0B5C0', dashArray: '7 4' },
  { color: '#2ECC71', dashArray: '2 4' },
  { color: '#E67E22', dashArray: '2 4' },
  { color: '#B0B5C0', dashArray: '2 4' },
];

const numberFormatter = new Intl.NumberFormat('ru-RU');
const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseAppeal(value: unknown, index: number): AppealAggregate {
  if (
    !isRecord(value) ||
    typeof value.date !== 'string' ||
    typeof value.category !== 'string' ||
    typeof value.status !== 'string' ||
    (value.rating !== null &&
      value.rating !== undefined &&
      typeof value.rating !== 'string' &&
      typeof value.rating !== 'number') ||
    typeof value.count !== 'number' ||
    !Number.isFinite(value.count) ||
    value.count < 0
  ) {
    throw new Error(`Некорректная запись обращений №${index + 1}.`);
  }

  return {
    date: value.date,
    category: value.category,
    status: value.status,
    rating: value.rating ?? null,
    count: value.count,
  };
}

function parseBotQuery(value: unknown, index: number): BotQueryAggregate {
  if (
    !isRecord(value) ||
    typeof value.date !== 'string' ||
    typeof value.outcome !== 'string' ||
    typeof value.count !== 'number' ||
    !Number.isFinite(value.count) ||
    value.count < 0
  ) {
    throw new Error(`Некорректная запись запросов бота №${index + 1}.`);
  }

  return {
    date: value.date,
    outcome: value.outcome,
    count: value.count,
  };
}

function parseAnalytics(value: unknown): OneCAnalytics {
  if (
    !isRecord(value) ||
    !Array.isArray(value.appeals) ||
    !Array.isArray(value.botQueries)
  ) {
    throw new Error('Ответ должен содержать массивы appeals и botQueries.');
  }

  return {
    appeals: value.appeals.map(parseAppeal),
    botQueries: value.botQueries.map(parseBotQuery),
  };
}

function groupCounts<T extends { count: number }>(
  rows: T[],
  getLabel: (row: T) => string
): CountGroup[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = getLabel(row);
    counts.set(label, (counts.get(label) ?? 0) + row.count);
  }
  return [...counts].map(([label, count]) => ({ label, count }));
}

function labelOrUnknown(value: string, unknownLabel: string): string {
  return value.trim() ? value : unknownLabel;
}

function dateGroupKey(value: string): string | null {
  const date = value.trim();
  if (!date) return null;
  return /^(\d{4}-\d{2}-\d{2})(?:$|[ T])/.exec(date)?.[1] ?? date;
}

function formatDateLabel(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : value;
}

function sumCounts(rows: Array<{ count: number }>): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

function buildCategoryTrends(rows: AppealAggregate[]) {
  const countsByDate = new Map<string, Map<string, number>>();
  const totalsByCategory = new Map<string, number>();
  const dates = new Set<string>();
  let undatedCount = 0;
  let uncategorizedCount = 0;

  for (const row of rows) {
    const date = dateGroupKey(row.date);
    if (date === null) {
      undatedCount += row.count;
    }

    if (!row.category.trim()) {
      uncategorizedCount += row.count;
      continue;
    }
    if (date === null) continue;

    const category = labelOrUnknown(row.category, 'Категория не указана');
    dates.add(date);
    totalsByCategory.set(
      category,
      (totalsByCategory.get(category) ?? 0) + row.count
    );
    const categoryCounts = countsByDate.get(date) ?? new Map<string, number>();
    categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + row.count);
    countsByDate.set(date, categoryCounts);
  }

  const orderedDates = [...dates].sort((a, b) =>
    a.localeCompare(b, 'ru', { numeric: true })
  );
  const categories = [...totalsByCategory].sort(
    ([, countA], [, countB]) => countB - countA
  );

  return {
    dates: orderedDates,
    undatedCount,
    uncategorizedCount,
    series: categories.map(([label], index) => {
      const style = TREND_SERIES_STYLES[index % TREND_SERIES_STYLES.length];
      return {
        label,
        counts: orderedDates.map(
          (date) => countsByDate.get(date)?.get(label) ?? 0
        ),
        ...style,
      };
    }),
  };
}

function CountBreakdown({
  title,
  groups,
  emptyMessage,
  tone,
  className = '',
}: {
  title: string;
  groups: CountGroup[];
  emptyMessage: string;
  tone: AccentTone;
  className?: string;
}) {
  const maxCount = Math.max(0, ...groups.map((group) => group.count));
  const tickStep = Math.max(1, Math.ceil(maxCount / 4));
  const axisMax = tickStep * 4;
  const ticks = Array.from({ length: 5 }, (_, index) => index * tickStep);

  return (
    <section className={`${className} bg-white border border-slate-200 rounded-xl p-5`}>
      <h3 className="font-display font-semibold text-base text-slate-900">{title}</h3>
      {groups.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">{emptyMessage}</p>
      ) : (
        <figure className="mt-4" aria-label={title}>
          <figcaption className="mb-3 text-[11px] text-slate-500">
            Количество записей · сумма поля count
          </figcaption>
          <div
            aria-hidden="true"
            className="hidden grid-cols-[minmax(0,180px)_minmax(0,1fr)_auto] items-end gap-x-3 text-[10px] text-slate-500 sm:grid"
          >
            <span>Группа</span>
            <div className="grid grid-cols-5">
              {ticks.map((tick, index) => (
                <span
                  key={tick}
                  className={
                    index === 0
                      ? 'text-left'
                      : index === ticks.length - 1
                        ? 'text-right'
                        : 'text-center'
                  }
                >
                  {numberFormatter.format(tick)}
                </span>
              ))}
            </div>
            <span className="text-right">count</span>
          </div>
          <div
            aria-hidden="true"
            className="mt-3 flex justify-between text-[10px] text-slate-500 sm:hidden"
          >
            {ticks.map((tick) => (
              <span key={tick}>{numberFormatter.format(tick)}</span>
            ))}
          </div>
          <ul className="mt-1">
            {groups.map((group) => (
              <li
                key={group.label}
                className="grid grid-cols-2 items-center gap-x-3 gap-y-1.5 border-b border-slate-100 py-2.5 last:border-0 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)_auto] sm:gap-y-0"
              >
                <span className="min-w-0 break-words text-xs font-medium text-slate-700">
                  {group.label}
                </span>
                <span className="justify-self-end font-mono-tabular text-xs font-semibold text-slate-900 sm:col-start-3">
                  {numberFormatter.format(group.count)}
                </span>
                <svg
                  viewBox="0 0 500 24"
                  preserveAspectRatio="none"
                  className="col-span-2 h-5 w-full sm:col-span-1 sm:col-start-2 sm:row-start-1"
                  role="img"
                  aria-label={`${group.label}: ${numberFormatter.format(group.count)}`}
                >
                  <title>{`${group.label}: ${numberFormatter.format(group.count)} по count`}</title>
                  {ticks.map((tick) => {
                    const x = (tick / axisMax) * 500;
                    return (
                      <line
                        key={tick}
                        x1={x}
                        y1="0"
                        x2={x}
                        y2="24"
                        stroke="#B0B5C0"
                        strokeOpacity="0.28"
                        strokeDasharray="2 3"
                      />
                    );
                  })}
                  <rect
                    x="0"
                    y="4"
                    width={(group.count / axisMax) * 500}
                    height="16"
                    rx="4"
                    fill={ACCENT_COLORS[tone]}
                  />
                </svg>
              </li>
            ))}
          </ul>
        </figure>
      )}
    </section>
  );
}

function DateTrendChart({
  dates,
  series,
  uncategorizedCount,
}: {
  dates: string[];
  series: CategoryTrendSeries[];
  uncategorizedCount: number;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const width = 900;
  const height = 340;
  const padLeft = 52;
  const padRight = 20;
  const padTop = 22;
  const padBottom = 38;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const maxCount = Math.max(1, ...series.flatMap((item) => item.counts));
  const tickStep = Math.max(1, Math.ceil(maxCount / 4));
  const axisMax = tickStep * 4;
  const ticks = Array.from({ length: 5 }, (_, index) => index * tickStep);
  const labelStride = dates.length > 10 ? Math.ceil(dates.length / 8) : 1;
  const getX = (index: number) =>
    dates.length <= 1
      ? padLeft + plotWidth / 2
      : padLeft + (index / (dates.length - 1)) * plotWidth;
  const getY = (count: number) =>
    padTop + plotHeight - (count / axisMax) * plotHeight;
  const hoveredDate =
    hoveredIndex === null ? null : dates[hoveredIndex] ?? null;

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-semibold text-base text-slate-900">
            Динамика обращений по категориям
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Сумма поля count по каждой дате и категории
          </p>
        </div>
        {uncategorizedCount > 0 && (
          <div className="inline-flex flex-wrap items-center gap-x-1 rounded-lg border border-slate-600 bg-slate-800/60 px-3 py-2 text-xs text-slate-300">
            <span>Без категории ·</span>
            <span className="font-mono-tabular font-semibold text-white">
              {numberFormatter.format(uncategorizedCount)}
            </span>
            <span className="text-slate-400">не включено в линии</span>
          </div>
        )}
      </div>

      {dates.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
          Нет обращений с заполненными датой и категорией для построения динамики.
        </p>
      ) : (
        <>
          <div className="relative mt-4 overflow-x-auto">
            <div
              className="relative min-w-[760px]"
              role="group"
              tabIndex={0}
              aria-label={`График обращений по категориям, от 0 до ${numberFormatter.format(axisMax)}. Используйте стрелки влево и вправо для просмотра дат.`}
              onFocus={() => setHoveredIndex((index) => index ?? 0)}
              onBlur={() => setHoveredIndex(null)}
              onKeyDown={(event) => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                setHoveredIndex((index) => {
                  const currentIndex = index ?? 0;
                  return Math.max(
                    0,
                    Math.min(
                      dates.length - 1,
                      currentIndex + (event.key === 'ArrowRight' ? 1 : -1)
                    )
                  );
                });
              }}
            >
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="block h-auto w-full"
                aria-hidden="true"
              >
                {ticks.map((tick) => {
                  const y = getY(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={width - padRight}
                        y2={y}
                        stroke="#B0B5C0"
                        strokeOpacity="0.3"
                        strokeDasharray={tick === 0 ? undefined : '3 4'}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-500 text-[12px] font-mono-tabular"
                      >
                        {numberFormatter.format(tick)}
                      </text>
                    </g>
                  );
                })}
                {series.map((item) => {
                  const linePath = item.counts
                    .map(
                      (count, index) =>
                        `${index === 0 ? 'M' : 'L'} ${getX(index).toFixed(1)} ${getY(count).toFixed(1)}`
                    )
                    .join(' ');
                  return (
                    <g key={item.label}>
                      <path
                        d={linePath}
                        fill="none"
                        stroke={item.color}
                        strokeWidth="2.5"
                        strokeDasharray={item.dashArray}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {item.counts.map((count, index) => (
                        <circle
                          key={`${item.label}-${dates[index]}`}
                          cx={getX(index)}
                          cy={getY(count)}
                          r={hoveredIndex === index ? 4.5 : 3}
                          fill={item.color}
                          stroke="#252F47"
                          strokeWidth="1.5"
                        />
                      ))}
                    </g>
                  );
                })}
                {dates.map((date, index) => {
                  const x = getX(index);
                  const left =
                    index === 0 ? padLeft : (getX(index - 1) + x) / 2;
                  const right =
                    index === dates.length - 1
                      ? padLeft + plotWidth
                      : (x + getX(index + 1)) / 2;
                  const textAnchor =
                    dates.length === 1
                      ? 'middle'
                      : index === 0
                        ? 'start'
                        : index === dates.length - 1
                          ? 'end'
                          : 'middle';
                  const accessibleValues = series
                    .map(
                      (item) =>
                        `${item.label}: ${numberFormatter.format(item.counts[index])}`
                    )
                    .join('; ');
                  return (
                    <g key={date}>
                      {(index % labelStride === 0 || index === dates.length - 1) && (
                        <text
                          x={x}
                          y={height - 8}
                          textAnchor={textAnchor}
                          className="fill-slate-500 text-[12px] font-mono-tabular"
                        >
                          {formatDateLabel(date)}
                        </text>
                      )}
                      <rect
                        x={left}
                        y={padTop}
                        width={Math.max(1, right - left)}
                        height={plotHeight}
                        fill="transparent"
                        className="cursor-crosshair"
                        onMouseEnter={() => setHoveredIndex(index)}
                        onMouseLeave={() => setHoveredIndex(null)}
                      >
                        <title>{`${formatDateLabel(date)}: ${accessibleValues}`}</title>
                      </rect>
                    </g>
                  );
                })}
              </svg>
              {hoveredDate && hoveredIndex !== null && (
                <div
                  role="tooltip"
                  aria-live="polite"
                  className="pointer-events-none absolute top-3 z-10 max-h-56 min-w-[190px] max-w-[min(320px,90%)] overflow-y-auto rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white shadow-lg"
                  style={{
                    left:
                      hoveredIndex > dates.length * 0.65
                        ? 'auto'
                        : `${Math.min(72, (hoveredIndex / Math.max(1, dates.length - 1)) * 80 + 4)}%`,
                    right:
                      hoveredIndex > dates.length * 0.65
                        ? `${Math.min(68, ((dates.length - 1 - hoveredIndex) / Math.max(1, dates.length - 1)) * 80 + 4)}%`
                        : 'auto',
                  }}
                >
                  <div className="border-b border-slate-700 pb-1 font-medium text-slate-200">
                    {formatDateLabel(hoveredDate)}
                  </div>
                  <ul className="mt-1 space-y-1">
                    {series.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-center justify-between gap-3"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-0.5 w-3 shrink-0"
                            style={{
                              backgroundColor: item.color,
                              borderTop: item.dashArray
                                ? `1px dashed ${item.color}`
                                : undefined,
                            }}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="font-mono-tabular font-semibold">
                          {numberFormatter.format(item.counts[hoveredIndex])}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
          <ul
            className="mt-3 flex flex-wrap gap-x-4 gap-y-2"
            aria-label="Легенда категорий"
          >
            {series.map((item) => (
              <li
                key={item.label}
                className="flex items-center gap-2 text-xs text-slate-500"
              >
                <svg aria-hidden="true" viewBox="0 0 24 8" className="h-2 w-6 shrink-0">
                  <line
                    x1="0"
                    y1="4"
                    x2="24"
                    y2="4"
                    stroke={item.color}
                    strokeWidth="2.5"
                    strokeDasharray={item.dashArray}
                  />
                </svg>
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </>
      )}

    </section>
  );
}

export function OneCAnalyticsSection() {
  const [endpoint, setEndpoint] = useState(DEFAULT_ENDPOINT);
  const [analytics, setAnalytics] = useState<OneCAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadAnalytics = async (url: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Сервер ответил статусом ${response.status}.`);
      }

      const data = parseAnalytics(await response.json());
      setAnalytics(data);
      setLastUpdated(new Date());
    } catch (loadError) {
      setError(
        loadError instanceof TypeError
          ? 'Не удалось подключиться к endpoint. Проверьте адрес, интернет и настройки CORS.'
          : loadError instanceof Error
            ? loadError.message
            : 'Не удалось загрузить данные 1С.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalytics(DEFAULT_ENDPOINT);
  }, []);

  const categoryTrends = analytics
    ? buildCategoryTrends(analytics.appeals)
    : null;
  const plottedAppealsCount =
    categoryTrends?.series.reduce(
      (total, item) =>
        total + item.counts.reduce((seriesTotal, count) => seriesTotal + count, 0),
      0
    ) ?? 0;
  const appealsByStatus = analytics
    ? groupCounts(analytics.appeals, (row) =>
        labelOrUnknown(row.status, 'Статус не указан')
      ).sort((a, b) => b.count - a.count)
    : [];
  const botByOutcome = analytics
    ? groupCounts(analytics.botQueries, (row) =>
        labelOrUnknown(row.outcome, 'Исход не указан')
      ).sort((a, b) => b.count - a.count)
    : [];

  return (
    <div className="space-y-5">
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-lg text-slate-900">
                Живая сводка 1С
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Показаны агрегаты endpoint без преобразования в отдельные обращения.
                Числа учитывают поле count каждой группы.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadAnalytics(endpoint)}
            disabled={loading || !endpoint.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Загрузка…' : analytics ? 'Обновить' : 'Загрузить сводку'}
          </button>
        </div>

        <label className="mt-5 block text-xs font-medium text-slate-700" htmlFor="onec-endpoint">
          Публичный endpoint
        </label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input
            id="onec-endpoint"
            type="url"
            value={endpoint}
            onChange={(event) => setEndpoint(event.target.value)}
            spellCheck={false}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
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
          Загружаем сводку из 1С…
        </div>
      ) : analytics ? (
        <>
          {loading && (
            <p className="text-xs text-slate-500" role="status">
              Обновление; пока отображаются данные последней успешной загрузки.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            <div className="metric-card metric-card--compact metric-card--emerald rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Обращения (сумма count)</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(sumCounts(analytics.appeals))}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Групп в endpoint: {numberFormatter.format(analytics.appeals.length)}
              </p>
            </div>
            <div className="metric-card metric-card--compact metric-card--emerald rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">В графике</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(plottedAppealsCount)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Указаны дата и категория
              </p>
            </div>
            <div className="metric-card metric-card--compact metric-card--ochre rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Дата не указана</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(categoryTrends?.undatedCount ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Исключено из графика
              </p>
            </div>
            <div className="metric-card metric-card--compact metric-card--clay rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Без категории</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(categoryTrends?.uncategorizedCount ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Не включено в линии
              </p>
            </div>
            <div className="metric-card metric-card--compact metric-card--plum rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Запросы боту (сумма count)</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(sumCounts(analytics.botQueries))}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Групп в endpoint: {numberFormatter.format(analytics.botQueries.length)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <DateTrendChart
              dates={categoryTrends?.dates ?? []}
              series={categoryTrends?.series ?? []}
              uncategorizedCount={categoryTrends?.uncategorizedCount ?? 0}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <CountBreakdown
              title="Обращения по статусам"
              groups={appealsByStatus}
              emptyMessage="В ответе нет агрегатов обращений."
              tone="orange"
            />
            <CountBreakdown
              title="Исходы запросов бота"
              groups={botByOutcome}
              emptyMessage="В ответе нет агрегатов запросов бота."
              tone="green"
            />
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Проверьте адрес endpoint и нажмите «Обновить», чтобы загрузить сводку.
        </div>
      )}
    </div>
  );
}
