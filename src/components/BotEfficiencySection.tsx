import { AlertTriangle, ArrowUpRight, CheckCircle2, UserCheck } from 'lucide-react';
import { BotOutcome, SupportTicket } from '../types/support';
import { computeCategoryStats, computeOverviewStats } from '../utils/analytics';

interface BotEfficiencySectionProps {
  tickets: SupportTicket[];
  onFilterByOutcomeAndViewTickets: (outcome: BotOutcome) => void;
}

export function BotEfficiencySection({
  tickets,
  onFilterByOutcomeAndViewTickets,
}: BotEfficiencySectionProps) {
  const stats = computeOverviewStats(tickets);
  const categoryStats = computeCategoryStats(tickets);

  const unresolvedQuestions = tickets
    .filter((t) => t.botOutcome === 'Без ответа' || t.botOutcome === 'Передано администратору')
    .slice(0, 12);

  return (
    <div className="space-y-6">
      {/* 3 core chatbot outcome KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Найденные ответы (чат-бот)</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="text-3xl font-display font-bold text-slate-900 tabular-nums">
                {stats.botResolved}
              </span>
              <span className="text-sm font-mono-tabular font-semibold text-emerald-700">
                {stats.botResolvedRate}%
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {stats.avgBotResponseSec !== null
                ? `Среднее время ответа бота: ${stats.avgBotResponseSec} сек.`
                : 'Решено автоматически без участия оператора'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFilterByOutcomeAndViewTickets('Найден ответ')}
            disabled={stats.botResolved === 0}
            className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 disabled:text-slate-300"
          >
            <span>Открыть решённые ботом</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Передано администратору</span>
              <UserCheck className="w-4 h-4 text-blue-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="text-3xl font-display font-bold text-slate-900 tabular-nums">
                {stats.escalated}
              </span>
              <span className="text-sm font-mono-tabular font-semibold text-blue-700">
                {stats.escalatedRate}%
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Вопросы, потребовавшие участия сотрудника организации
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFilterByOutcomeAndViewTickets('Передано администратору')}
            disabled={stats.escalated === 0}
            className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 disabled:text-slate-300"
          >
            <span>Открыть переданные</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Обращения без ответа</span>
              <AlertTriangle className="w-4 h-4 text-orange-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="text-3xl font-display font-bold text-slate-900 tabular-nums">
                {stats.unanswered}
              </span>
              <span className="text-sm font-mono-tabular font-semibold text-orange-700">
                {stats.unansweredRate}%
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Пробелы базы знаний, где ответ не был предоставлен
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFilterByOutcomeAndViewTickets('Без ответа')}
            disabled={stats.unanswered === 0}
            className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-orange-700 hover:text-orange-800 disabled:text-slate-300"
          >
            <span>Открыть без ответа</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Category efficiency comparison */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-display font-semibold text-base text-slate-900">
          Успешность чат-бота в разрезе категорий
        </h2>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Категории с низкой долей автоматических ответов требуют пополнения базы знаний
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
          {categoryStats.map((cat) => (
            <div key={cat.category} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">{cat.category}</span>
                <span className="font-mono-tabular text-slate-600">
                  Бот: <strong className="text-slate-900">{cat.botSuccessRate}%</strong> ({cat.botResolved}/{cat.total})
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                {cat.total > 0 && (
                  <>
                    <div
                      className="h-full bg-emerald-600"
                      style={{ width: `${(cat.botResolved / cat.total) * 100}%` }}
                    />
                    <div
                      className="h-full bg-blue-600"
                      style={{ width: `${(cat.escalated / cat.total) * 100}%` }}
                    />
                    <div
                      className="h-full bg-orange-500"
                      style={{ width: `${(cat.unanswered / cat.total) * 100}%` }}
                    />
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Priority list of unanswered & escalated questions */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-semibold text-base text-slate-900">
              Вопросы без ответа и переданные администратору
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Актуальные обращения для расширения сценариев консультационного чат-бота
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            Показано до 12 последних записей
          </span>
        </div>

        {unresolvedQuestions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            В текущей выборке нет обращений без ответа или переданных администратору.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                  <th className="py-3 px-4">Дата</th>
                  <th className="py-3 px-4">Категория</th>
                  <th className="py-3 px-4">Роль</th>
                  <th className="py-3 px-4">Текст вопроса</th>
                  <th className="py-3 px-4">Результат бота</th>
                  <th className="py-3 px-4">Статус</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unresolvedQuestions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                      {t.createdAt}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {t.category}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {t.role}
                    </td>
                    <td className="py-3 px-4 text-slate-900 max-w-md">
                      {t.question}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium">
                      <span
                        className={
                          t.botOutcome === 'Без ответа'
                            ? 'text-orange-700'
                            : 'text-blue-700'
                        }
                      >
                        {t.botOutcome}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={
                          t.status === 'Обработано'
                            ? 'text-emerald-700 font-medium'
                            : 'text-orange-700 font-medium'
                        }
                      >
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
