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

function dateGroupLabel(value: string): string {
  const date = value.trim();
  if (!date) return 'Дата не указана';
  return /^(\d{4}-\d{2}-\d{2})(?:$|[ T])/.exec(date)?.[1] ?? date;
}

function formatDateLabel(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : value;
}

function sumCounts(rows: Array<{ count: number }>): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

function CountBreakdown({
  title,
  groups,
  emptyMessage,
}: {
  title: string;
  groups: CountGroup[];
  emptyMessage: string;
}) {
  const maxCount = Math.max(1, ...groups.map((group) => group.count));

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <h3 className="font-display font-semibold text-base text-slate-900">{title}</h3>
      {groups.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">{emptyMessage}</p>
      ) : (
        <div className="mt-4 space-y-3">
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="flex items-start justify-between gap-3 text-xs">
                <span className="min-w-0 text-slate-700 break-words">{group.label}</span>
                <span className="shrink-0 font-mono-tabular font-semibold text-slate-900">
                  {numberFormatter.format(group.count)}
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${(group.count / maxCount) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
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

  const appealsByDate = analytics
    ? groupCounts(analytics.appeals, (row) =>
        dateGroupLabel(row.date)
      ).sort((a, b) => {
        if (a.label === 'Дата не указана') return 1;
        if (b.label === 'Дата не указана') return -1;
        return a.label.localeCompare(b.label);
      }).map((group) => ({ ...group, label: formatDateLabel(group.label) }))
    : [];
  const appealsByStatus = analytics
    ? groupCounts(analytics.appeals, (row) =>
        labelOrUnknown(row.status, 'Статус не указан')
      ).sort((a, b) => b.count - a.count)
    : [];
  const appealsByCategory = analytics
    ? groupCounts(analytics.appeals, (row) =>
        labelOrUnknown(row.category, 'Категория не указана')
      ).sort((a, b) => b.count - a.count)
    : [];
  const appealsByRating = analytics
    ? groupCounts(analytics.appeals, (row) =>
      row.rating === null ||
      (typeof row.rating === 'string' && !row.rating.trim())
          ? 'Оценка не указана'
          : String(row.rating)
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
                Сводная статистика из 1С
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Обращения (сумма count)</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(sumCounts(analytics.appeals))}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Групп в endpoint: {numberFormatter.format(analytics.appeals.length)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Запросы боту (сумма count)</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900">
                {numberFormatter.format(sumCounts(analytics.botQueries))}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Групп в endpoint: {numberFormatter.format(analytics.botQueries.length)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <CountBreakdown
              title="Обращения по датам"
              groups={appealsByDate}
              emptyMessage="В ответе нет агрегатов обращений."
            />
            <CountBreakdown
              title="Обращения по статусам"
              groups={appealsByStatus}
              emptyMessage="В ответе нет агрегатов обращений."
            />
            <CountBreakdown
              title="Обращения по категориям"
              groups={appealsByCategory}
              emptyMessage="В ответе нет агрегатов обращений."
            />
            <CountBreakdown
              title="Обращения по оценкам"
              groups={appealsByRating}
              emptyMessage="В ответе нет агрегатов обращений."
            />
            <CountBreakdown
              title="Исходы запросов бота"
              groups={botByOutcome}
              emptyMessage="В ответе нет агрегатов запросов бота."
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
