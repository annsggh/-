import { useMemo, useState } from 'react';
import { FileSpreadsheet, Info, Menu, RotateCcw } from 'lucide-react';
import { DEMO_TICKETS } from './data/demoTickets';
import {
  ActiveSection,
  BotOutcome,
  DatasetMeta,
  FilterState,
  SupportCategory,
  SupportTicket,
  UserRole,
} from './types/support';
import { applyTicketFilters, getDateBounds } from './utils/analytics';
import { Sidebar } from './components/Sidebar';
import { FilterBar } from './components/FilterBar';
import { OverviewSection } from './components/OverviewSection';
import { CategoriesSection } from './components/CategoriesSection';
import { UsersSection } from './components/UsersSection';
import { FaqSection } from './components/FaqSection';
import { BotEfficiencySection } from './components/BotEfficiencySection';
import { TicketsTableSection } from './components/TicketsTableSection';
import { ImportSection } from './components/ImportSection';
import { OneCAnalyticsSection } from './components/OneCAnalyticsSection';
import { OneCBotEfficiencySection } from './components/OneCBotEfficiencySection';
import {
  DatasetSlaQualitySection,
  OneCSlaQualitySection,
} from './components/SlaQualitySection';

const SECTION_TITLES: Record<ActiveSection, string> = {
  overview: 'Главная панель',
  categories: 'Категории обращений',
  users: 'Пользователи и роли',
  faq: 'Часто задаваемые вопросы',
  bot: 'Эффективность чат-бота',
  sla: 'Качество ответов и SLA',
  tickets: 'Таблица обращений',
  import: 'Импорт данных из Excel и CSV',
};

const SECTION_DESCRIPTIONS: Record<ActiveSection, string> = {
  overview: 'Живые агрегаты 1С — без превращения групп endpoint в отдельные обращения.',
  categories: 'Темы обращений, распределение результатов и точки роста базы знаний.',
  users: 'Кто обращается, с какими вопросами и как работает чат-бот.',
  faq: 'Похожие формулировки и повторяющиеся вопросы в одной аналитике.',
  bot: 'Фактические исходы запросов чат-бота без подмены агрегатов отдельными обращениями.',
  sla: 'Статусы, фактические оценки полезности и временные показатели только при наличии данных.',
  tickets: 'Реестр обращений с быстрым поиском, фильтрами и детализацией.',
  import: 'Подключите собственный файл — обработка остаётся в браузере.',
};

const INITIAL_DEMO_META: DatasetMeta = {
  isDemo: true,
  sourceName: 'Демонстрационный набор (тестовые данные)',
  loadedAt: '—',
  totalRows: DEMO_TICKETS.length,
  skippedRows: 0,
};

function createDefaultFilters(tickets: SupportTicket[]): FilterState {
  const { minDate, maxDate } = getDateBounds(tickets);
  return {
    periodPreset: 'all',
    dateFrom: minDate,
    dateTo: maxDate,
    category: 'all',
    role: 'all',
    status: 'all',
    botOutcome: 'all',
  };
}

export default function App() {
  const [tickets, setTickets] = useState<SupportTicket[]>(DEMO_TICKETS);
  const [datasetMeta, setDatasetMeta] = useState<DatasetMeta>(INITIAL_DEMO_META);
  const [activeSection, setActiveSection] = useState<ActiveSection>('overview');
  const [dashboardSource, setDashboardSource] = useState<'onec' | 'dataset'>('onec');
  const [botSource, setBotSource] = useState<'onec' | 'dataset'>('onec');
  const [slaSource, setSlaSource] = useState<'onec' | 'dataset'>('onec');
  const [filters, setFilters] = useState<FilterState>(() =>
    createDefaultFilters(DEMO_TICKETS)
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Used when jumping from FAQ cluster to exact tickets in table
  const [pinnedTicketIds, setPinnedTicketIds] = useState<string[] | null>(null);
  const [pinnedLabel, setPinnedLabel] = useState<string | null>(null);

  const dateBounds = useMemo(() => getDateBounds(tickets), [tickets]);

  const filteredTickets = useMemo(
    () => applyTicketFilters(tickets, filters),
    [tickets, filters]
  );
  const activeSectionUsesOneC =
    (activeSection === 'overview' && dashboardSource === 'onec') ||
    (activeSection === 'bot' && botSource === 'onec') ||
    (activeSection === 'sla' && slaSource === 'onec');

  const handleResetFilters = () => {
    setFilters(createDefaultFilters(tickets));
    setPinnedTicketIds(null);
    setPinnedLabel(null);
  };

  const handleImportSuccess = (
    importedTickets: SupportTicket[],
    meta: DatasetMeta
  ) => {
    setTickets(importedTickets);
    setDatasetMeta(meta);
    setDashboardSource('dataset');
    setBotSource('dataset');
    setSlaSource('dataset');
    setFilters(createDefaultFilters(importedTickets));
    setPinnedTicketIds(null);
    setPinnedLabel(null);
    setActiveSection('overview');
  };

  const handleResetToDemo = () => {
    setTickets(DEMO_TICKETS);
    setDatasetMeta(INITIAL_DEMO_META);
    setDashboardSource('dataset');
    setBotSource('dataset');
    setSlaSource('dataset');
    setFilters(createDefaultFilters(DEMO_TICKETS));
    setPinnedTicketIds(null);
    setPinnedLabel(null);
  };

  const handleSelectCategoryFilter = (cat: SupportCategory) => {
    setFilters((prev) => ({ ...prev, category: cat }));
    setPinnedTicketIds(null);
    setPinnedLabel(null);
    setActiveSection('tickets');
  };

  const handleSelectRoleFilter = (role: UserRole) => {
    setFilters((prev) => ({ ...prev, role }));
    setPinnedTicketIds(null);
    setPinnedLabel(null);
    setActiveSection('tickets');
  };

  const handleSelectOutcomeFilter = (outcome: BotOutcome) => {
    setFilters((prev) => ({ ...prev, botOutcome: outcome }));
    setPinnedTicketIds(null);
    setPinnedLabel(null);
    setActiveSection('tickets');
  };

  const handleInspectClusterTickets = (ticketIds: string[], label: string) => {
    setPinnedTicketIds(ticketIds);
    setPinnedLabel(label);
    setActiveSection('tickets');
  };

  return (
    <div className="app-shell min-h-screen flex text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(section) => {
          if (section !== 'tickets') {
            setPinnedTicketIds(null);
            setPinnedLabel(null);
          }
          setActiveSection(section);
        }}
        datasetMeta={datasetMeta}
        activeSectionUsesOneC={activeSectionUsesOneC}
        onResetToDemo={handleResetToDemo}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="app-topbar sticky top-0 z-30 h-16 px-4 sm:px-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="app-menu-button lg:hidden p-2 -ml-2 rounded-lg"
              aria-label="Открыть навигацию"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <span className="hidden sm:block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Консультационная поддержка
              </span>
              <span className="block text-sm font-semibold text-slate-800 truncate">
                {SECTION_TITLES[activeSection]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="source-pill hidden md:flex items-center gap-2">
              <span className="source-pill__dot" />
              <span>
                {activeSectionUsesOneC
                  ? 'Живые данные 1С'
                  : datasetMeta.isDemo
                    ? 'Демо-режим'
                    : 'Ваши данные'}
              </span>
            </div>
            {!datasetMeta.isDemo && (
              <button
                type="button"
                onClick={handleResetToDemo}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Тестовые данные</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveSection('import')}
              className="app-import-button inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white rounded-lg transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Импорт Excel / CSV</span>
            </button>
          </div>
        </header>

        {/* Main content viewport */}
        <main className="app-main flex-1 p-4 sm:p-7 max-w-[1600px] w-full mx-auto space-y-5">
          <div className="page-intro">
            <div className="page-intro__eyebrow">ПАНЕЛЬ АНАЛИТИКИ</div>
            <h1>{SECTION_TITLES[activeSection]}</h1>
            <p>
              {(activeSection === 'overview' ||
                activeSection === 'bot' ||
                activeSection === 'sla') &&
              !activeSectionUsesOneC
                ? datasetMeta.isDemo
                  ? 'Учебный пример для демонстрации возможностей аналитики.'
                  : `Данные из файла «${datasetMeta.sourceName}» обработаны в браузере.`
                : SECTION_DESCRIPTIONS[activeSection]}
            </p>
          </div>

          {(activeSection === 'overview' ||
            activeSection === 'bot' ||
            activeSection === 'sla') && (
            <div
              className="flex flex-wrap items-center gap-2"
              aria-label={
                activeSection === 'bot'
                  ? 'Источник аналитики бота'
                  : activeSection === 'sla'
                    ? 'Источник отчёта SLA'
                    : 'Источник главной панели'
              }
            >
              <span className="mr-1 text-xs font-medium text-slate-500">
                {activeSection === 'overview'
                  ? 'Источник панели'
                  : 'Источник аналитики'}
              </span>
              <button
                type="button"
                aria-pressed={
                  activeSection === 'bot'
                    ? botSource === 'onec'
                    : activeSection === 'sla'
                      ? slaSource === 'onec'
                      : dashboardSource === 'onec'
                }
                onClick={() => {
                  if (activeSection === 'bot') setBotSource('onec');
                  else if (activeSection === 'sla') setSlaSource('onec');
                  else setDashboardSource('onec');
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  activeSectionUsesOneC
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {activeSection === 'overview'
                  ? 'Живая сводка 1С'
                  : activeSection === 'bot'
                    ? 'Исходы бота 1С'
                    : 'Качество и SLA 1С'}
              </button>
              <button
                type="button"
                aria-pressed={
                  activeSection === 'bot'
                    ? botSource === 'dataset'
                    : activeSection === 'sla'
                      ? slaSource === 'dataset'
                      : dashboardSource === 'dataset'
                }
                onClick={() => {
                  if (activeSection === 'bot') setBotSource('dataset');
                  else if (activeSection === 'sla') setSlaSource('dataset');
                  else setDashboardSource('dataset');
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  !activeSectionUsesOneC
                    ? 'border-orange-500 bg-orange-50 text-orange-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="block max-w-[260px] truncate">
                  {datasetMeta.isDemo
                    ? 'Тестовые данные'
                    : `Файл · ${datasetMeta.sourceName}`}
                </span>
              </button>
            </div>
          )}

          {/* Explicit demo / custom dataset notice */}
          {!activeSectionUsesOneC && activeSection !== 'import' && (datasetMeta.isDemo ? (
            <div className="bg-orange-50/80 border border-orange-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-start sm:items-center gap-2.5 text-orange-950">
                <Info className="w-4 h-4 text-orange-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  <strong className="font-semibold">Тестовые демонстрационные данные:</strong>{' '}
                  показатели сформированы на учебном примере ({datasetMeta.totalRows} обращений) и не являются реальной отчётностью.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('import')}
                className="font-medium text-orange-800 hover:text-orange-950 underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                Загрузить реальный файл
              </button>
            </div>
          ) : (
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-start sm:items-center gap-2.5 text-emerald-950">
                <Info className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  <strong className="font-semibold">Загружены данные пользователя:</strong>{' '}
                  файл «{datasetMeta.sourceName}» · обработано записей: {datasetMeta.totalRows}. Все графики и таблицы пересчитаны.
                </span>
              </div>
              <button
                type="button"
                onClick={handleResetToDemo}
                className="font-medium text-emerald-800 hover:text-emerald-950 underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                Вернуться к тестовым данным
              </button>
            </div>
          ))}

          {/* Global filter bar across analytical views */}
          {activeSection !== 'import' && !activeSectionUsesOneC && (
            <FilterBar
              filters={filters}
              minDate={dateBounds.minDate}
              maxDate={dateBounds.maxDate}
              totalCount={tickets.length}
              filteredCount={filteredTickets.length}
              onChangeFilters={(next) => {
                setFilters(next);
                setPinnedTicketIds(null);
                setPinnedLabel(null);
              }}
              onResetFilters={handleResetFilters}
            />
          )}

          {/* Active section */}
          {activeSection === 'overview' && dashboardSource === 'dataset' && (
            <OverviewSection
              tickets={filteredTickets}
              onNavigate={setActiveSection}
              onSelectCategoryFilter={handleSelectCategoryFilter}
            />
          )}

          {activeSection === 'overview' && dashboardSource === 'onec' && (
            <OneCAnalyticsSection />
          )}

          {activeSection === 'categories' && (
            <CategoriesSection
              tickets={filteredTickets}
              onFilterByCategoryAndViewTickets={handleSelectCategoryFilter}
            />
          )}

          {activeSection === 'users' && (
            <UsersSection
              tickets={filteredTickets}
              onFilterByRoleAndViewTickets={handleSelectRoleFilter}
            />
          )}

          {activeSection === 'faq' && (
            <FaqSection
              tickets={filteredTickets}
              onInspectClusterTickets={handleInspectClusterTickets}
            />
          )}

          {activeSection === 'bot' && (
            botSource === 'onec' ? (
              <OneCBotEfficiencySection />
            ) : (
            <BotEfficiencySection
              tickets={filteredTickets}
              onFilterByOutcomeAndViewTickets={handleSelectOutcomeFilter}
            />
            )
          )}

          {activeSection === 'sla' &&
            (slaSource === 'onec' ? (
              <OneCSlaQualitySection />
            ) : (
              <DatasetSlaQualitySection tickets={filteredTickets} />
            ))}

          {activeSection === 'tickets' && (
            <TicketsTableSection
              tickets={filteredTickets}
              pinnedTicketIds={pinnedTicketIds}
              pinnedLabel={pinnedLabel}
              onClearPinned={() => {
                setPinnedTicketIds(null);
                setPinnedLabel(null);
              }}
            />
          )}

          {activeSection === 'import' && (
            <ImportSection
              datasetMeta={datasetMeta}
              onImportSuccess={handleImportSuccess}
              onResetToDemo={handleResetToDemo}
            />
          )}
        </main>
      </div>
    </div>
  );
}
