import { ArrowUpRight } from 'lucide-react';
import { SupportCategory, SupportTicket } from '../types/support';
import { computeCategoryStats } from '../utils/analytics';

interface CategoriesSectionProps {
  tickets: SupportTicket[];
  onFilterByCategoryAndViewTickets: (cat: SupportCategory) => void;
}

export function CategoriesSection({
  tickets,
  onFilterByCategoryAndViewTickets,
}: CategoriesSectionProps) {
  const stats = computeCategoryStats(tickets);
  const maxTotal = Math.max(1, ...stats.map((s) => s.total));

  return (
    <div className="space-y-6">
      {/* Stacked horizontal bar breakdown */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900">
              Обращения по 8 тематическим категориям
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Соотношение ответов чат-бота, передач администратору и вопросов без ответа
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
              <span>Найден ответ</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
              <span>Передано администратору</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-orange-500 inline-block" />
              <span>Без ответа</span>
            </span>
          </div>
        </div>

        <div className="space-y-3.5">
          {stats.map((row) => {
            const totalPct = (row.total / maxTotal) * 100;
            const botPct = row.total > 0 ? (row.botResolved / row.total) * totalPct : 0;
            const escPct = row.total > 0 ? (row.escalated / row.total) * totalPct : 0;
            const unansPct = row.total > 0 ? (row.unanswered / row.total) * totalPct : 0;

            return (
              <div key={row.category} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-900">{row.category}</span>
                  <div className="flex items-center gap-3 text-slate-600 tabular-nums">
                    <span>
                      Всего: <strong className="font-semibold text-slate-900">{row.total}</strong> ({row.sharePercent}%)
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-emerald-700 font-medium">
                      Бот: {row.botSuccessRate}%
                    </span>
                  </div>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-md overflow-hidden flex">
                  {row.total > 0 && (
                    <>
                      <div
                        className="h-full bg-emerald-600 transition-all duration-200"
                        style={{ width: `${botPct}%` }}
                        title={`Найден ответ: ${row.botResolved}`}
                      />
                      <div
                        className="h-full bg-blue-600 transition-all duration-200"
                        style={{ width: `${escPct}%` }}
                        title={`Передано администратору: ${row.escalated}`}
                      />
                      <div
                        className="h-full bg-orange-500 transition-all duration-200"
                        style={{ width: `${unansPct}%` }}
                        title={`Без ответа: ${row.unanswered}`}
                      />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category metrics data grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display font-semibold text-base text-slate-900">
            Детальная сводка по категориям
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <th className="py-3 px-4">Категория</th>
                <th className="py-3 px-4 text-right">Всего</th>
                <th className="py-3 px-4 text-right">Доля</th>
                <th className="py-3 px-4 text-right">Обработано</th>
                <th className="py-3 px-4 text-right">Открыто</th>
                <th className="py-3 px-4 text-right">Ответ бота</th>
                <th className="py-3 px-4 text-right">Администратору</th>
                <th className="py-3 px-4 text-right">Без ответа</th>
                <th className="py-3 px-4 text-right">Действие</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.map((row) => (
                <tr key={row.category} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {row.category}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                    {row.total}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-600">
                    {row.sharePercent}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700">
                    {row.processed}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-orange-700">
                    {row.open}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700 font-medium">
                    {row.botResolved} ({row.botSuccessRate}%)
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-blue-700">
                    {row.escalated}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-orange-700">
                    {row.unanswered}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onFilterByCategoryAndViewTickets(row.category)}
                      disabled={row.total === 0}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 disabled:text-slate-300"
                    >
                      <span>Обращения</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
