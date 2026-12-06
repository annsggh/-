import { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronRight, Repeat, Search } from 'lucide-react';
import { FaqCluster, SupportTicket } from '../types/support';
import { clusterFrequentQuestions, searchSimilarQuestions } from '../utils/faqClustering';

interface FaqSectionProps {
  tickets: SupportTicket[];
  onInspectClusterTickets: (ticketIds: string[], label: string) => void;
}

export function FaqSection({
  tickets,
  onInspectClusterTickets,
}: FaqSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sensitivity, setSensitivity] = useState<'strict' | 'balanced' | 'broad'>('balanced');
  const [onlyRepeats, setOnlyRepeats] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const threshold =
    sensitivity === 'strict' ? 0.42 : sensitivity === 'balanced' ? 0.28 : 0.18;

  const clusters = useMemo(
    () => clusterFrequentQuestions(tickets, threshold),
    [tickets, threshold]
  );

  const searchResults = useMemo(() => {
    const matched = searchSimilarQuestions(searchQuery, clusters);
    if (onlyRepeats) {
      return matched.filter((m) => m.cluster.count >= 2);
    }
    return matched;
  }, [searchQuery, clusters, onlyRepeats]);

  const repeatClusterCount = clusters.filter((c) => c.count >= 2).length;
  const repeatTicketShare = useMemo(() => {
    if (tickets.length === 0) return 0;
    const repeatedSum = clusters
      .filter((c) => c.count >= 2)
      .reduce((acc, c) => acc + c.count, 0);
    return Math.round((repeatedSum / tickets.length) * 1000) / 10;
  }, [clusters, tickets.length]);

  const topTopics = clusters.slice(0, 6);
  const maxTopicCount = Math.max(1, ...topTopics.map((c) => c.count));

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Top summary & popular topics ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900">
              Группировка и повторы вопросов
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Алгоритм автоматически объединяет близкие по смыслу и формулировкам
              вопросы пользователей в единые тематические группы.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-100">
                <div className="text-xs text-slate-500">Выявлено групп тем</div>
                <div className="mt-1 text-2xl font-display font-bold text-slate-900 tabular-nums">
                  {clusters.length}
                </div>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-100">
                <div className="text-xs text-slate-500">Повторяющихся тем</div>
                <div className="mt-1 text-2xl font-display font-bold text-blue-700 tabular-nums">
                  {repeatClusterCount}
                </div>
              </div>
            </div>

            <div className="mt-3 p-3.5 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-600">Доля повторяющихся обращений</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {repeatTicketShare}%
              </span>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
            <div className="text-xs font-medium text-slate-700">
              Точность объединения похожих вопросов
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'strict', label: 'Точная' },
                  { id: 'balanced', label: 'Средняя' },
                  { id: 'broad', label: 'Широкая' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setSensitivity(mode.id)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    sensitivity === mode.id
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Popular topics ranking */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display font-semibold text-base text-slate-900">
            Рейтинг популярных тем
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Наиболее частые группы обращений и уровень их закрытия чат-ботом
          </p>

          {topTopics.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Недостаточно данных для формирования рейтинга тем.
            </div>
          ) : (
            <div className="space-y-3.5">
              {topTopics.map((topic: FaqCluster, index) => {
                const widthPct = Math.round((topic.count / maxTopicCount) * 100);
                return (
                  <div key={topic.id} className="space-y-1.5">
                    <div className="flex items-start justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono-tabular font-semibold text-slate-400 mr-2">
                          0{index + 1}.
                        </span>
                        <span className="font-medium text-slate-900">
                          {topic.representativeQuestion}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-0.5 pl-6">
                          {topic.category} · {topic.variants.length} вар. формулировки
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="font-mono-tabular font-semibold text-slate-900">
                          {topic.count} ({topic.sharePercent}%)
                        </div>
                        <div
                          className={`text-[11px] font-medium ${
                            topic.botSuccessRate >= 70
                              ? 'text-emerald-700'
                              : topic.botSuccessRate >= 40
                                ? 'text-blue-700'
                                : 'text-orange-700'
                          }`}
                        >
                          Бот: {topic.botSuccessRate}%
                        </div>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          topic.botSuccessRate >= 70
                            ? 'bg-blue-600'
                            : 'bg-orange-500'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Search duplicates & interactive grouped FAQ explorer */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-semibold text-base text-slate-900">
              Поиск повторов и реестр сгруппированных вопросов
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Введите ключевые слова или фразу, чтобы найти повторяющиеся обращения и их варианты
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOnlyRepeats((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              onlyRepeats
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>Только с повторами (≥ 2)</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Например: справка об обучении, пароль от дневника, расписание второй смены..."
            className="w-full h-10 pl-9 pr-4 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          />
        </div>

        {searchResults.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            Похожие вопросы по вашему запросу не найдены. Попробуйте изменить запрос или режим точности.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            {searchResults.map(({ cluster, score }) => {
              const isExpanded = !!expandedIds[cluster.id];
              return (
                <div key={cluster.id} className="bg-white">
                  <div className="p-4 flex flex-wrap items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleExpand(cluster.id)}
                        className="mt-0.5 p-1 rounded hover:bg-slate-200/70 text-slate-500 shrink-0"
                        aria-label={isExpanded ? 'Свернуть варианты' : 'Развернуть варианты'}
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleExpand(cluster.id)}
                          className="text-left text-sm font-medium text-slate-900 hover:text-blue-700 transition-colors"
                        >
                          {cluster.representativeQuestion}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          <span>{cluster.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{cluster.dominantRole}</span>
                          <span aria-hidden="true">·</span>
                          <span>Вариантов формулировок: {cluster.variants.length}</span>
                          {searchQuery.trim() && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-blue-700 font-medium tabular-nums">
                                Совпадение: {Math.round(score * 100)}%
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-xs tabular-nums">
                      <div className="text-right">
                        <div className="font-mono-tabular font-semibold text-slate-900">
                          {cluster.count} обращ.
                        </div>
                        <div
                          className={
                            cluster.botSuccessRate >= 70
                              ? 'text-emerald-700 font-medium'
                              : 'text-orange-700 font-medium'
                          }
                        >
                          Бот ответил: {cluster.botSuccessRate}%
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onInspectClusterTickets(
                            cluster.ticketIds,
                            cluster.representativeQuestion
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                      >
                        <span>Список</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-11 pb-4 pt-1 bg-slate-50/60 border-t border-slate-100 space-y-2">
                      <div className="text-xs font-medium text-slate-600">
                        Сгруппированные формулировки пользователей:
                      </div>
                      <ul className="space-y-1.5">
                        {cluster.variants.map((v) => (
                          <li
                            key={v.text}
                            className="flex items-center justify-between gap-4 text-xs text-slate-700 py-1 border-b border-slate-100 last:border-b-0"
                          >
                            <span>{v.text}</span>
                            <span className="font-mono-tabular font-medium text-slate-500 shrink-0">
                              {v.count} раз
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
