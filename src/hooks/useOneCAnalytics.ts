import { useEffect, useState } from 'react';

const DEFAULT_ENDPOINT =
  import.meta.env.VITE_ONE_C_ANALYTICS_URL ||
  'https://fiendishly-touched-vireo.cloudpub.ru/InfoBase13/hs/api/analytics';

export interface AppealAggregate {
  date: string;
  category: string;
  status: string;
  rating: string | number | null;
  count: number;
}

export interface BotQueryAggregate {
  date: string;
  outcome: string;
  count: number;
}

export interface SlaAggregate {
  date: string;
  category: string;
  status: string;
  state: 'resolved' | 'unresolved' | null;
  count: number;
  responseCount: number | null;
  sumResponseMinutes: number | null;
  avgResponseMinutes: number | null;
  medianResponseMinutes: number | null;
  resolutionCount: number | null;
  avgResolutionMinutes: number | null;
  medianResolutionMinutes: number | null;
}

export interface QualityAggregate {
  date: string;
  category: string;
  rating: string | number | null;
  count: number;
}

export interface SlaSummary {
  resolvedCount: number | null;
  unresolvedCount: number | null;
  unclassifiedStatusCount: number | null;
  responseCount: number | null;
  avgResponseMinutes: number | null;
  medianResponseMinutes: number | null;
  resolutionCount: number | null;
  avgResolutionMinutes: number | null;
  medianResolutionMinutes: number | null;
}

export interface OneCAnalytics {
  appeals: AppealAggregate[];
  botQueries: BotQueryAggregate[];
  sla?: SlaAggregate[];
  quality?: QualityAggregate[];
  slaSummary?: SlaSummary;
}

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

function parseOptionalCount(
  value: unknown,
  field: string,
  index: number
): number | null {
  if (value === null || value === undefined) return null;
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    throw new Error(`Некорректное поле ${field} в SLA-агрегате №${index + 1}.`);
  }
  return value;
}

function parseSlaAggregate(value: unknown, index: number): SlaAggregate {
  if (
    !isRecord(value) ||
    typeof value.count !== 'number' ||
    !Number.isFinite(value.count) ||
    value.count < 0
  ) {
    throw new Error(`Некорректная запись SLA №${index + 1}.`);
  }

  const state =
    value.state === 'resolved' || value.state === 'unresolved'
      ? value.state
      : null;

  return {
    date: typeof value.date === 'string' ? value.date : '',
    category: typeof value.category === 'string' ? value.category : '',
    status: typeof value.status === 'string' ? value.status : '',
    state,
    count: value.count,
    responseCount: parseOptionalCount(value.responseCount, 'responseCount', index),
    sumResponseMinutes: parseOptionalCount(
      value.sumResponseMinutes,
      'sumResponseMinutes',
      index
    ),
    avgResponseMinutes: parseOptionalCount(
      value.avgResponseMinutes,
      'avgResponseMinutes',
      index
    ),
    medianResponseMinutes: parseOptionalCount(
      value.medianResponseMinutes,
      'medianResponseMinutes',
      index
    ),
    resolutionCount: parseOptionalCount(
      value.resolutionCount,
      'resolutionCount',
      index
    ),
    avgResolutionMinutes: parseOptionalCount(
      value.avgResolutionMinutes,
      'avgResolutionMinutes',
      index
    ),
    medianResolutionMinutes: parseOptionalCount(
      value.medianResolutionMinutes,
      'medianResolutionMinutes',
      index
    ),
  };
}

function parseQualityAggregate(value: unknown, index: number): QualityAggregate {
  if (
    !isRecord(value) ||
    typeof value.count !== 'number' ||
    !Number.isFinite(value.count) ||
    value.count < 0 ||
    (value.rating !== undefined &&
      value.rating !== null &&
      typeof value.rating !== 'string' &&
      typeof value.rating !== 'number')
  ) {
    throw new Error(`Некорректная запись качества №${index + 1}.`);
  }

  return {
    date: typeof value.date === 'string' ? value.date : '',
    category: typeof value.category === 'string' ? value.category : '',
    rating: value.rating ?? null,
    count: value.count,
  };
}

function parseSlaSummary(value: unknown): SlaSummary {
  if (!isRecord(value)) {
    throw new Error('Поле slaSummary должно быть объектом.');
  }
  return {
    resolvedCount: parseOptionalCount(value.resolvedCount, 'resolvedCount', 0),
    unresolvedCount: parseOptionalCount(value.unresolvedCount, 'unresolvedCount', 0),
    unclassifiedStatusCount: parseOptionalCount(
      value.unclassifiedStatusCount,
      'unclassifiedStatusCount',
      0
    ),
    responseCount: parseOptionalCount(value.responseCount, 'responseCount', 0),
    avgResponseMinutes: parseOptionalCount(
      value.avgResponseMinutes,
      'avgResponseMinutes',
      0
    ),
    medianResponseMinutes: parseOptionalCount(
      value.medianResponseMinutes,
      'medianResponseMinutes',
      0
    ),
    resolutionCount: parseOptionalCount(value.resolutionCount, 'resolutionCount', 0),
    avgResolutionMinutes: parseOptionalCount(
      value.avgResolutionMinutes,
      'avgResolutionMinutes',
      0
    ),
    medianResolutionMinutes: parseOptionalCount(
      value.medianResolutionMinutes,
      'medianResolutionMinutes',
      0
    ),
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

  if (value.sla !== undefined && value.sla !== null && !Array.isArray(value.sla)) {
    throw new Error('Поле sla должно быть массивом.');
  }
  if (
    value.quality !== undefined &&
    value.quality !== null &&
    !Array.isArray(value.quality)
  ) {
    throw new Error('Поле quality должно быть массивом.');
  }

  return {
    appeals: value.appeals.map(parseAppeal),
    botQueries: value.botQueries.map(parseBotQuery),
    ...(Array.isArray(value.sla)
      ? { sla: value.sla.map(parseSlaAggregate) }
      : {}),
    ...(Array.isArray(value.quality)
      ? { quality: value.quality.map(parseQualityAggregate) }
      : {}),
    ...(value.slaSummary !== undefined && value.slaSummary !== null
      ? { slaSummary: parseSlaSummary(value.slaSummary) }
      : {}),
  };
}

export function useOneCAnalytics() {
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

  return {
    endpoint,
    setEndpoint,
    analytics,
    loading,
    error,
    lastUpdated,
    refresh: () => loadAnalytics(endpoint),
  };
}
