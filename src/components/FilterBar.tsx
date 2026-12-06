import { Calendar, Filter, RotateCcw } from 'lucide-react';
import {
  BotOutcome,
  FilterState,
  PeriodPreset,
  SUPPORT_CATEGORIES,
  SupportCategory,
  TicketStatus,
  USER_ROLES,
  UserRole,
} from '../types/support';

interface FilterBarProps {
  filters: FilterState;
  minDate: string;
  maxDate: string;
  totalCount: number;
  filteredCount: number;
  onChangeFilters: (next: FilterState) => void;
  onResetFilters: () => void;
}

function shiftDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dt = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dt}`;
}

export function FilterBar({
  filters,
  minDate,
  maxDate,
  totalCount,
  filteredCount,
  onChangeFilters,
  onResetFilters,
}: FilterBarProps) {
  const handlePreset = (preset: PeriodPreset) => {
    if (preset === 'all') {
      onChangeFilters({
        ...filters,
        periodPreset: 'all',
        dateFrom: minDate,
        dateTo: maxDate,
      });
    } else if (preset === '7d') {
      const from = shiftDays(maxDate, -6);
      onChangeFilters({
        ...filters,
        periodPreset: '7d',
        dateFrom: from < minDate ? minDate : from,
        dateTo: maxDate,
      });
    } else if (preset === '30d') {
      const from = shiftDays(maxDate, -29);
      onChangeFilters({
        ...filters,
        periodPreset: '30d',
        dateFrom: from < minDate ? minDate : from,
        dateTo: maxDate,
      });
    }
  };

  const hasActiveFilters =
    filters.periodPreset !== 'all' ||
    filters.dateFrom !== minDate ||
    filters.dateTo !== maxDate ||
    filters.category !== 'all' ||
    filters.role !== 'all' ||
    filters.status !== 'all' ||
    filters.botOutcome !== 'all';

  return (
    <section
      aria-label="Глобальные фильтры"
      className="filter-panel bg-white border border-slate-200 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
          <Filter className="w-4 h-4 text-blue-600 shrink-0" />
          <span>Фильтрация выборки</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-xs font-normal text-slate-600 tabular-nums">
            Показано <strong className="font-semibold text-slate-900">{filteredCount}</strong> из {totalCount} обращений
          </span>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Сбросить фильтры</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
        {/* Period preset + date inputs */}
        <div className="xl:col-span-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Период</span>
            </label>
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'all', label: 'Весь' },
                  { id: '7d', label: '7 дн' },
                  { id: '30d', label: '30 дн' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePreset(p.id)}
                  className={`px-2 py-0.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    filters.periodPreset === p.id
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={filters.dateFrom}
              min={minDate}
              max={filters.dateTo || maxDate}
              aria-label="Дата начала периода"
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  periodPreset: 'custom',
                  dateFrom: e.target.value,
                })
              }
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
            />
            <input
              type="date"
              value={filters.dateTo}
              min={filters.dateFrom || minDate}
              max={maxDate}
              aria-label="Дата окончания периода"
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  periodPreset: 'custom',
                  dateTo: e.target.value,
                })
              }
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 tabular-nums focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
            />
          </div>
        </div>

        {/* Category */}
        <div className="xl:col-span-2 space-y-1.5">
          <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600">
            Категория
          </label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                category: e.target.value as SupportCategory | 'all',
              })
            }
            className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          >
            <option value="all">Все категории</option>
            {SUPPORT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* User role */}
        <div className="xl:col-span-2 space-y-1.5">
          <label htmlFor="filter-role" className="block text-xs font-medium text-slate-600">
            Роль пользователя
          </label>
          <select
            id="filter-role"
            value={filters.role}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                role: e.target.value as UserRole | 'all',
              })
            }
            className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          >
            <option value="all">Все роли</option>
            {USER_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </div>

        {/* Status */}
        <div className="xl:col-span-2 space-y-1.5">
          <label htmlFor="filter-status" className="block text-xs font-medium text-slate-600">
            Статус обращения
          </label>
          <select
            id="filter-status"
            value={filters.status}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                status: e.target.value as TicketStatus | 'all',
              })
            }
            className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          >
            <option value="all">Все статусы</option>
            <option value="Обработано">Обработано</option>
            <option value="Открыто">Открыто</option>
          </select>
        </div>

        {/* Bot outcome */}
        <div className="xl:col-span-2 space-y-1.5">
          <label htmlFor="filter-outcome" className="block text-xs font-medium text-slate-600">
            Результат чат-бота
          </label>
          <select
            id="filter-outcome"
            value={filters.botOutcome}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                botOutcome: e.target.value as BotOutcome | 'all',
              })
            }
            className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          >
            <option value="all">Все результаты</option>
            <option value="Найден ответ">Найден ответ</option>
            <option value="Передано администратору">Передано администратору</option>
            <option value="Без ответа">Без ответа</option>
          </select>
        </div>
      </div>
    </section>
  );
}
