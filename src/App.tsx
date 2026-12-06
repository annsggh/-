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

const SECTION_TITLES: Record<ActiveSection, string> = {
  overview: 'Главная панель',
  'onec-analytics': 'Сводка 1С',
  categories: 'Категории обращений',
  users: 'Пользователи и роли',
  faq: 'Часто задаваемые вопросы',
  bot: 'Эффективность чат-бота',
  tickets: 'Таблица обращений',
  import: 'Импорт данных из Excel и CSV',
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
    setFilters(createDefaultFilters(importedTickets));
    setPinnedTicketIds(null);
    setPinnedLabel(null);
    setActiveSection('overview');
  };

  const handleResetToDemo = () => {
    setTickets(DEMO_TICKETS);
    setDatasetMeta(INITIAL_DEMO_META);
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
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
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
        onResetToDemo={handleResetToDemo}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Открыть навигацию"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                Аналитика консультационной поддержки
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Импорт Excel / CSV</span>
            </button>
          </div>
        </header>

        {/* Main content viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {/* Explicit demo / custom dataset notice */}
          {activeSection !== 'onec-analytics' && (datasetMeta.isDemo ? (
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
          {activeSection !== 'import' && activeSection !== 'onec-analytics' && (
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
          {activeSection === 'overview' && (
            <OverviewSection
              tickets={filteredTickets}
              onNavigate={setActiveSection}
              onSelectCategoryFilter={handleSelectCategoryFilter}
            />
          )}

          {activeSection === 'onec-analytics' && <OneCAnalyticsSection />}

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
            <BotEfficiencySection
              tickets={filteredTickets}
              onFilterByOutcomeAndViewTickets={handleSelectOutcomeFilter}
            />
          )}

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
