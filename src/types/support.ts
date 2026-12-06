export const SUPPORT_CATEGORIES = [
  'Расписание',
  'Успеваемость',
  'Домашние задания',
  'Учебные материалы',
  'Педагоги',
  'Документы и справки',
  'Технические вопросы',
  'Прочие сведения',
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const USER_ROLES = [
  'Учащиеся',
  'Родители и законные представители',
  'Педагогические работники',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export type TicketStatus = 'Обработано' | 'Открыто';

export type BotOutcome =
  | 'Найден ответ'
  | 'Передано администратору'
  | 'Без ответа';

export interface SupportTicket {
  id: string;
  createdAt: string; // YYYY-MM-DD
  time: string; // HH:MM
  category: SupportCategory;
  role: UserRole;
  question: string;
  status: TicketStatus;
  botOutcome: BotOutcome;
  responseTimeSec: number | null;
  answerSummary: string;
  channel: string;
  userName?: string;
}

export interface DatasetMeta {
  isDemo: boolean;
  sourceName: string;
  loadedAt: string;
  totalRows: number;
  skippedRows: number;
}

export type PeriodPreset = 'all' | '7d' | '30d' | 'custom';

export interface FilterState {
  periodPreset: PeriodPreset;
  dateFrom: string;
  dateTo: string;
  category: SupportCategory | 'all';
  role: UserRole | 'all';
  status: TicketStatus | 'all';
  botOutcome: BotOutcome | 'all';
}

export type ActiveSection =
  | 'overview'
  | 'onec-analytics'
  | 'categories'
  | 'users'
  | 'faq'
  | 'bot'
  | 'tickets'
  | 'import';

export interface FaqVariant {
  text: string;
  count: number;
}

export interface FaqCluster {
  id: string;
  representativeQuestion: string;
  category: SupportCategory;
  dominantRole: UserRole;
  count: number;
  sharePercent: number;
  botResolvedCount: number;
  escalatedCount: number;
  unansweredCount: number;
  openCount: number;
  botSuccessRate: number;
  variants: FaqVariant[];
  ticketIds: string[];
}
