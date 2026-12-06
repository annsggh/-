import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  X,
} from 'lucide-react';
import { SupportTicket } from '../types/support';
import { exportTicketsToCsv } from '../utils/fileImport';

interface TicketsTableSectionProps {
  tickets: SupportTicket[];
  pinnedTicketIds: string[] | null;
  pinnedLabel: string | null;
  onClearPinned: () => void;
}

type SortKey = 'createdAt' | 'category' | 'role' | 'status' | 'botOutcome';

export function TicketsTableSection({
  tickets,
  pinnedTicketIds,
  pinnedLabel,
  onClearPinned,
}: TicketsTableSectionProps) {
  const [searchText, setSearchText] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const pageSize = 15;

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase().replace(/ё/g, 'е');
    const pinSet = pinnedTicketIds ? new Set(pinnedTicketIds) : null;

    return tickets
      .filter((t) => {
        if (pinSet && !pinSet.has(t.id)) return false;
        if (!q) return true;
        return (
          t.question.toLowerCase().replace(/ё/g, 'е').includes(q) ||
          t.id.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.role.toLowerCase().includes(q) ||
          t.answerSummary.toLowerCase().replace(/ё/g, 'е').includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'createdAt') {
          cmp = `${a.createdAt} ${a.time}`.localeCompare(`${b.createdAt} ${b.time}`);
        } else {
          cmp = String(a[sortKey]).localeCompare(String(b[sortKey]), 'ru');
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [tickets, searchText, sortKey, sortDir, pinnedTicketIds]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'createdAt' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {pinnedTicketIds && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-blue-900">
            <span className="font-semibold">Выборка по группе FAQ:</span>{' '}
            <span>{pinnedLabel}</span>
          </div>
          <button
            type="button"
            onClick={onClearPinned}
            className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Показать все отфильтрованные</span>
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setPage(1);
              }}
              placeholder="Поиск по тексту вопроса, ID или комментарию..."
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 tabular-nums">
              Найдено записей: <strong className="text-slate-900">{filtered.length}</strong>
            </span>
            <button
              type="button"
              onClick={() => exportTicketsToCsv(filtered)}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Выгрузить CSV</span>
            </button>
          </div>
        </div>

        {/* Data table */}
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Обращения по заданным фильтрам и поисковому запросу не найдены.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                  <th className="py-3 px-4 whitespace-nowrap">ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('createdAt')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Дата и время</span>
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('category')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Категория</span>
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('role')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Роль пользователя</span>
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Вопрос</th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('botOutcome')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Чат-бот</span>
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Статус</span>
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageItems.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTicket(t)}
                    className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                      {t.id}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700 whitespace-nowrap">
                      {t.createdAt} · {t.time}
                    </td>
                    <td className="py-3 px-4 text-slate-800 whitespace-nowrap">
                      {t.category}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {t.role}
                    </td>
                    <td className="py-3 px-4 text-slate-900 max-w-sm truncate" title={t.question}>
                      {t.question}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium">
                      <span
                        className={
                          t.botOutcome === 'Найден ответ'
                            ? 'text-emerald-700'
                            : t.botOutcome === 'Передано администратору'
                              ? 'text-blue-700'
                              : 'text-orange-700'
                        }
                      >
                        {t.botOutcome}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium">
                      <span
                        className={
                          t.status === 'Обработано'
                            ? 'text-emerald-700'
                            : 'text-orange-700'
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

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">
              Страница {safePage} из {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                aria-label="Предыдущая страница"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage === totalPages}
                className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                aria-label="Следующая страница"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Ticket detail drawer */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setSelectedTicket(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 p-6 overflow-y-auto flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="font-mono-tabular text-xs text-slate-500">
                    {selectedTicket.id} · {selectedTicket.createdAt} {selectedTicket.time}
                  </div>
                  <h3 className="mt-1 font-display font-semibold text-base text-slate-900">
                    Карточка обращения
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Закрыть карточку"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-slate-500">Категория</div>
                    <div className="mt-0.5 font-medium text-slate-900">
                      {selectedTicket.category}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Роль пользователя</div>
                    <div className="mt-0.5 font-medium text-slate-900">
                      {selectedTicket.role}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Статус</div>
                    <div
                      className={`mt-0.5 font-semibold ${
                        selectedTicket.status === 'Обработано'
                          ? 'text-emerald-700'
                          : 'text-orange-700'
                      }`}
                    >
                      {selectedTicket.status}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Результат чат-бота</div>
                    <div
                      className={`mt-0.5 font-semibold ${
                        selectedTicket.botOutcome === 'Найден ответ'
                          ? 'text-emerald-700'
                          : selectedTicket.botOutcome === 'Передано администратору'
                            ? 'text-blue-700'
                            : 'text-orange-700'
                      }`}
                    >
                      {selectedTicket.botOutcome}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Канал поступления</div>
                    <div className="mt-0.5 font-medium text-slate-900">
                      {selectedTicket.channel}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Время ответа</div>
                    <div className="mt-0.5 font-mono-tabular font-medium text-slate-900">
                      {selectedTicket.responseTimeSec !== null
                        ? `${selectedTicket.responseTimeSec} сек.`
                        : 'Не зафиксировано'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="text-xs font-medium text-slate-500">
                  Текст вопроса пользователя
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 leading-relaxed">
                  {selectedTicket.question}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-500">
                  Резюме ответа / обработки
                </div>
                <div className="p-3.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                  {selectedTicket.answerSummary}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="w-full py-2.5 px-4 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                Закрыть просмотр
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
