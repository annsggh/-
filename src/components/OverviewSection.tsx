import { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock3, MessageSquareText, TrendingUp } from 'lucide-react';
import { ActiveSection, SupportCategory, SupportTicket } from '../types/support';
import {
  computeCategoryStats,
  computeOverviewStats,
  computeRoleStats,
  computeTimeSeries,
} from '../utils/analytics';
import { DynamicsChart } from './charts/DynamicsChart';

interface OverviewSectionProps {
  tickets: SupportTicket[];
  onNavigate: (section: ActiveSection) => void;
  onSelectCategoryFilter: (cat: SupportCategory) => void;
}

export function OverviewSection({
  tickets,
  onNavigate,
  onSelectCategoryFilter,
}: OverviewSectionProps) {
  const [granularity, setGranularity] = useState<'day' | 'week'>('day');

  const stats = computeOverviewStats(tickets);
  const series = computeTimeSeries(tickets, granularity);
  const categoryStats = computeCategoryStats(tickets);
  const roleStats = computeRoleStats(tickets);

  const maxCatTotal = Math.max(1, ...categoryStats.map((c) => c.total));

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="metric-card metric-card--emerald bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Общее количество обращений</span>
            <MessageSquareText className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-3xl font-display font-bold text-slate-900 tabular-nums">
            {stats.total}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            По каналам поддержки и чат-боту
          </div>
        </div>

        <div className="metric-card metric-card--clay bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Обработанные обращения</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-display font-bold text-slate-900 tabular-nums">
            {stats.processed}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700 font-medium tabular-nums">
            <span>Закрыто ботом: {stats.botResolved}</span>
          </div>
        </div>

        <div className="metric-card metric-card--ochre bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Открытые обращения</span>
            <Clock3 className="w-4 h-4 text-orange-600" />
          </div>
          <div className="mt-2 text-3xl font-display font-bold text-slate-900 tabular-nums">
            {stats.open}
          </div>
          <div className="mt-2 text-xs text-orange-700 font-medium tabular-nums">
            Требуют ответа или решения оператора
          </div>
        </div>

        <div className="metric-card metric-card--plum bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Доля ответов</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-display font-bold text-slate-900 tabular-nums">
              {stats.responseRate}%
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            Самостоятельно ботом:{' '}
            <span className="font-semibold text-emerald-700">{stats.botResolvedRate}%</span>
          </div>
        </div>
      </div>

      {/* Main Dynamics Chart */}
      <DynamicsChart
        data={series}
        granularity={granularity}
        onChangeGranularity={setGranularity}
      />

      {/* Secondary analytical snapshots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Top categories snapshot */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Распределение по категориям
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Нажмите на категорию, чтобы отфильтровать обращения
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <span>Все 8 категорий</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3 flex-1">
            {categoryStats.map((cat) => {
              const barWidth = Math.round((cat.total / maxCatTotal) * 100);
              return (
                <button
                  key={cat.category}
                  type="button"
                  onClick={() => onSelectCategoryFilter(cat.category)}
                  className="w-full text-left group space-y-1 focus:outline-none"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 group-hover:text-blue-700 transition-colors">
                      {cat.category}
                    </span>
                    <span className="text-slate-600 tabular-nums">
                      <strong className="font-semibold text-slate-900">{cat.total}</strong> ·{' '}
                      {cat.sharePercent}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 group-hover:bg-blue-700 rounded-full transition-all duration-200"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bot efficiency + User roles summary */}
        <div className="lg:col-span-5 space-y-5">
          {/* Bot effectiveness summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display font-semibold text-base text-slate-900">
                Эффективность чат-бота
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('bot')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
              >
                <span>Подробнее</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Segmented proportion bar */}
            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex mb-4">
              {stats.total > 0 && (
                <>
                  <div
                    className="h-full bg-emerald-600"
                    style={{ width: `${stats.botResolvedRate}%` }}
                    title={`Найдены ответы: ${stats.botResolved}`}
                  />
                  <div
                    className="h-full bg-blue-600"
                    style={{ width: `${stats.escalatedRate}%` }}
                    title={`Передано администратору: ${stats.escalated}`}
                  />
                  <div
                    className="h-full bg-orange-500"
                    style={{ width: `${stats.unansweredRate}%` }}
                    title={`Без ответа: ${stats.unanswered}`}
                  />
                </>
              )}
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2 flex items-center justify-between">
                <span className="text-slate-700 font-medium">Найденные ответы (бот)</span>
                <span className="font-mono-tabular font-semibold text-emerald-700">
                  {stats.botResolved} ({stats.botResolvedRate}%)
                </span>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-slate-700 font-medium">Передано администратору</span>
                <span className="font-mono-tabular font-semibold text-blue-700">
                  {stats.escalated} ({stats.escalatedRate}%)
                </span>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-slate-700 font-medium">Обращения без ответа</span>
                <span className="font-mono-tabular font-semibold text-orange-700">
                  {stats.unanswered} ({stats.unansweredRate}%)
                </span>
              </div>
            </div>
          </div>

          {/* Roles summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h3 className="font-display font-semibold text-base text-slate-900">
                Группы пользователей
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('users')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
              >
                <span>Детализация</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {roleStats.map((r) => (
                <div key={r.role} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 truncate">{r.role}</div>
                    <div className="text-slate-500 mt-0.5 truncate">
                      Чаще всего: {r.topCategory || '—'}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="font-mono-tabular font-semibold text-slate-900">
                      {r.total}
                    </div>
                    <div className="text-slate-500">{r.sharePercent}%</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
