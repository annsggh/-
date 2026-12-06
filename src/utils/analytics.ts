import {
  FilterState,
  SUPPORT_CATEGORIES,
  SupportCategory,
  SupportTicket,
  USER_ROLES,
  UserRole,
} from '../types/support';

export function getDateBounds(tickets: SupportTicket[]): {
  minDate: string;
  maxDate: string;
} {
  if (tickets.length === 0) {
    return { minDate: '2026-01-01', maxDate: '2026-12-31' };
  }
  let min = tickets[0].createdAt;
  let max = tickets[0].createdAt;
  for (const t of tickets) {
    if (t.createdAt < min) min = t.createdAt;
    if (t.createdAt > max) max = t.createdAt;
  }
  return { minDate: min, maxDate: max };
}

export function applyTicketFilters(
  tickets: SupportTicket[],
  filters: FilterState
): SupportTicket[] {
  return tickets.filter((t) => {
    if (filters.dateFrom && t.createdAt < filters.dateFrom) return false;
    if (filters.dateTo && t.createdAt > filters.dateTo) return false;
    if (filters.category !== 'all' && t.category !== filters.category) return false;
    if (filters.role !== 'all' && t.role !== filters.role) return false;
    if (filters.status !== 'all' && t.status !== filters.status) return false;
    if (filters.botOutcome !== 'all' && t.botOutcome !== filters.botOutcome) return false;
    return true;
  });
}

export interface OverviewStats {
  total: number;
  processed: number;
  open: number;
  responseRate: number; // % of tickets resolved/answered (processed or bot answered)
  botResolved: number;
  escalated: number;
  unanswered: number;
  botResolvedRate: number;
  escalatedRate: number;
  unansweredRate: number;
  avgBotResponseSec: number | null;
}

export function computeOverviewStats(tickets: SupportTicket[]): OverviewStats {
  const total = tickets.length;
  let processed = 0;
  let open = 0;
  let botResolved = 0;
  let escalated = 0;
  let unanswered = 0;
  let botTimeSum = 0;
  let botTimeCount = 0;

  for (const t of tickets) {
    if (t.status === 'Обработано') processed++;
    else open++;

    if (t.botOutcome === 'Найден ответ') {
      botResolved++;
      if (t.responseTimeSec !== null) {
        botTimeSum += t.responseTimeSec;
        botTimeCount++;
      }
    } else if (t.botOutcome === 'Передано администратору') {
      escalated++;
    } else {
      unanswered++;
    }
  }

  return {
    total,
    processed,
    open,
    responseRate: total > 0 ? Math.round((processed / total) * 1000) / 10 : 0,
    botResolved,
    escalated,
    unanswered,
    botResolvedRate: total > 0 ? Math.round((botResolved / total) * 1000) / 10 : 0,
    escalatedRate: total > 0 ? Math.round((escalated / total) * 1000) / 10 : 0,
    unansweredRate: total > 0 ? Math.round((unanswered / total) * 1000) / 10 : 0,
    avgBotResponseSec:
      botTimeCount > 0 ? Math.round((botTimeSum / botTimeCount) * 10) / 10 : null,
  };
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  total: number;
  processed: number;
  open: number;
  botResolved: number;
  escalated: number;
  unanswered: number;
}

function formatShortRuDate(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}.${parts[1]}`;
}

function getWeekStartYMD(ymd: string): string {
  const d = new Date(`${ymd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setDate(d.getDate() + diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dt = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dt}`;
}

export function computeTimeSeries(
  tickets: SupportTicket[],
  granularity: 'day' | 'week'
): TimeSeriesPoint[] {
  const map = new Map<string, TimeSeriesPoint>();

  for (const t of tickets) {
    const key = granularity === 'day' ? t.createdAt : getWeekStartYMD(t.createdAt);
    let point = map.get(key);
    if (!point) {
      point = {
        key,
        label:
          granularity === 'day'
            ? formatShortRuDate(key)
            : `нед. ${formatShortRuDate(key)}`,
        total: 0,
        processed: 0,
        open: 0,
        botResolved: 0,
        escalated: 0,
        unanswered: 0,
      };
      map.set(key, point);
    }

    point.total++;
    if (t.status === 'Обработано') point.processed++;
    else point.open++;

    if (t.botOutcome === 'Найден ответ') point.botResolved++;
    else if (t.botOutcome === 'Передано администратору') point.escalated++;
    else point.unanswered++;
  }

  return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
}

export interface CategoryStat {
  category: SupportCategory;
  total: number;
  sharePercent: number;
  processed: number;
  open: number;
  botResolved: number;
  escalated: number;
  unanswered: number;
  botSuccessRate: number;
}

export function computeCategoryStats(tickets: SupportTicket[]): CategoryStat[] {
  const totalAll = tickets.length;
  const byCategory = new Map<SupportCategory, SupportTicket[]>();
  for (const cat of SUPPORT_CATEGORIES) {
    byCategory.set(cat, []);
  }
  for (const t of tickets) {
    byCategory.get(t.category)?.push(t);
  }

  return SUPPORT_CATEGORIES.map((category) => {
    const list = byCategory.get(category) || [];
    const total = list.length;
    const processed = list.filter((t) => t.status === 'Обработано').length;
    const open = total - processed;
    const botResolved = list.filter((t) => t.botOutcome === 'Найден ответ').length;
    const escalated = list.filter(
      (t) => t.botOutcome === 'Передано администратору'
    ).length;
    const unanswered = list.filter((t) => t.botOutcome === 'Без ответа').length;

    return {
      category,
      total,
      sharePercent: totalAll > 0 ? Math.round((total / totalAll) * 1000) / 10 : 0,
      processed,
      open,
      botResolved,
      escalated,
      unanswered,
      botSuccessRate: total > 0 ? Math.round((botResolved / total) * 100) : 0,
    };
  }).sort((a, b) => b.total - a.total);
}

export interface RoleStat {
  role: UserRole;
  total: number;
  sharePercent: number;
  processed: number;
  open: number;
  botResolved: number;
  escalated: number;
  unanswered: number;
  botSuccessRate: number;
  topCategory: SupportCategory | null;
  categoryCounts: Record<SupportCategory, number>;
}

export function computeRoleStats(tickets: SupportTicket[]): RoleStat[] {
  const totalAll = tickets.length;

  return USER_ROLES.map((role) => {
    const list = tickets.filter((t) => t.role === role);
    const total = list.length;
    const processed = list.filter((t) => t.status === 'Обработано').length;
    const open = total - processed;
    const botResolved = list.filter((t) => t.botOutcome === 'Найден ответ').length;
    const escalated = list.filter(
      (t) => t.botOutcome === 'Передано администратору'
    ).length;
    const unanswered = list.filter((t) => t.botOutcome === 'Без ответа').length;

    const categoryCounts = {} as Record<SupportCategory, number>;
    for (const cat of SUPPORT_CATEGORIES) {
      categoryCounts[cat] = 0;
    }
    for (const t of list) {
      categoryCounts[t.category] = (categoryCounts[t.category] || 0) + 1;
    }

    let topCategory: SupportCategory | null = null;
    let maxCatCount = 0;
    for (const cat of SUPPORT_CATEGORIES) {
      if (categoryCounts[cat] > maxCatCount) {
        maxCatCount = categoryCounts[cat];
        topCategory = cat;
      }
    }

    return {
      role,
      total,
      sharePercent: totalAll > 0 ? Math.round((total / totalAll) * 1000) / 10 : 0,
      processed,
      open,
      botResolved,
      escalated,
      unanswered,
      botSuccessRate: total > 0 ? Math.round((botResolved / total) * 100) : 0,
      topCategory,
      categoryCounts,
    };
  });
}
