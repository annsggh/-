import { ArrowUpRight } from 'lucide-react';
import { SUPPORT_CATEGORIES, SupportTicket, UserRole } from '../types/support';
import { computeRoleStats } from '../utils/analytics';

interface UsersSectionProps {
  tickets: SupportTicket[];
  onFilterByRoleAndViewTickets: (role: UserRole) => void;
}

const ROLE_COLORS = ['#2563EB', '#16A34A', '#EA580C'];

export function UsersSection({
  tickets,
  onFilterByRoleAndViewTickets,
}: UsersSectionProps) {
  const roleStats = computeRoleStats(tickets);
  const total = tickets.length;

  // Build SVG donut chart segments
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let accumulatedOffset = 0;

  return (
    <div className="space-y-6">
      {/* Top split: Donut + 3 role summary cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900">
              Структура аудитории
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Распределение обращений по 3 ролям
            </p>
          </div>

          <div className="my-5 flex items-center justify-center">
            <div className="relative w-40 h-40">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="16"
                />
                {total > 0 &&
                  roleStats.map((r, idx) => {
                    const segLen = (r.total / total) * circumference;
                    const offset = accumulatedOffset;
                    accumulatedOffset += segLen;
                    return (
                      <circle
                        key={r.role}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={ROLE_COLORS[idx % ROLE_COLORS.length]}
                        strokeWidth="16"
                        strokeDasharray={`${segLen} ${circumference}`}
                        strokeDashoffset={-offset}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-display font-bold text-slate-900 tabular-nums">
                  {total}
                </span>
                <span className="text-[11px] text-slate-500">обращений</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
            {roleStats.map((r, idx) => (
              <div key={r.role} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-slate-700 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: ROLE_COLORS[idx % ROLE_COLORS.length] }}
                  />
                  <span className="truncate">{r.role}</span>
                </span>
                <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
                  {r.sharePercent}%
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          {roleStats.map((r, idx) => (
            <div
              key={r.role}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: ROLE_COLORS[idx % ROLE_COLORS.length] }}
                  />
                  <span className="text-xs text-slate-500 tabular-nums">
                    {r.sharePercent}% от всех
                  </span>
                </div>
                <h3 className="mt-2 font-display font-semibold text-sm text-slate-900 leading-snug">
                  {r.role}
                </h3>
                <div className="mt-3 text-3xl font-display font-bold text-slate-900 tabular-nums">
                  {r.total}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Обработано:</span>
                    <span className="font-mono-tabular font-medium text-emerald-700">
                      {r.processed}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Открыто:</span>
                    <span className="font-mono-tabular font-medium text-orange-700">
                      {r.open}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Успех чат-бота:</span>
                    <span className="font-mono-tabular font-semibold text-blue-700">
                      {r.botSuccessRate}%
                    </span>
                  </div>
                  <div className="pt-1 text-slate-500">
                    Основная тема:{' '}
                    <span className="text-slate-800 font-medium">
                      {r.topCategory || '—'}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onFilterByRoleAndViewTickets(r.role)}
                disabled={r.total === 0}
                className="mt-4 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Показать обращения</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Role x Category cross-tabulation matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display font-semibold text-base text-slate-900">
            Матрица интересов: роли пользователей и категории вопросов
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Количество обращений каждой группы пользователей по тематическим направлениям
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <th className="py-3 px-4">Категория вопроса</th>
                {roleStats.map((r) => (
                  <th key={r.role} className="py-3 px-4 text-right whitespace-nowrap">
                    {r.role}
                  </th>
                ))}
                <th className="py-3 px-4 text-right">Итого</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SUPPORT_CATEGORIES.map((category) => {
                const rowSum = roleStats.reduce(
                  (acc, r) => acc + (r.categoryCounts[category] || 0),
                  0
                );
                return (
                  <tr key={category} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {category}
                    </td>
                    {roleStats.map((r) => {
                      const val = r.categoryCounts[category] || 0;
                      return (
                        <td
                          key={r.role}
                          className={`py-3 px-4 text-right font-mono-tabular ${
                            val > 0 ? 'text-slate-900 font-medium' : 'text-slate-300'
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-blue-700">
                      {rowSum}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
