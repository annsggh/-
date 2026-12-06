import {
  BarChart3,
  Bot,
  Gauge,
  FileSpreadsheet,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  RotateCcw,
  Table2,
  Users,
  X,
} from 'lucide-react';
import { ActiveSection, DatasetMeta } from '../types/support';

interface SidebarProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  datasetMeta: DatasetMeta;
  activeSectionUsesOneC: boolean;
  onResetToDemo: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Главная панель', icon: LayoutDashboard },
  { id: 'categories', label: 'Категории', icon: FolderKanban },
  { id: 'users', label: 'Пользователи', icon: Users },
  { id: 'faq', label: 'Частые вопросы', icon: HelpCircle },
  { id: 'bot', label: 'Эффективность бота', icon: Bot },
  { id: 'sla', label: 'Качество и SLA', icon: Gauge },
  { id: 'tickets', label: 'Таблица обращений', icon: Table2 },
  { id: 'import', label: 'Импорт Excel / CSV', icon: FileSpreadsheet },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  datasetMeta,
  activeSectionUsesOneC,
  onResetToDemo,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (id: ActiveSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="app-sidebar flex h-full flex-col">
      <div className="flex items-center justify-between px-5 h-[76px] border-b shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="app-brand-mark w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="block font-display font-bold text-sm leading-tight truncate">
              Консультации
            </span>
            <span className="app-sidebar-caption mt-0.5 block text-[10px] uppercase tracking-[0.12em]">
              Support analytics
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="app-sidebar-close lg:hidden p-1.5 rounded-md"
          aria-label="Закрыть меню"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="Разделы аналитики">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`app-nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left whitespace-nowrap ${
                isActive
                  ? 'app-nav-item--active'
                  : ''
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-emerald-300' : 'text-slate-500'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="app-sidebar-footer p-4 border-t space-y-2.5 shrink-0">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em]">
          {activeSectionUsesOneC ? 'Источник 1С' : 'Источник данных'}
        </div>
        <div
          className="text-xs font-medium truncate"
          title={activeSectionUsesOneC ? 'Публичный endpoint 1С' : datasetMeta.sourceName}
        >
          {activeSectionUsesOneC
            ? 'Публичный endpoint 1С'
            : datasetMeta.isDemo
              ? 'Тестовый набор (демо)'
              : datasetMeta.sourceName}
        </div>
        {!activeSectionUsesOneC && (
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span>Записей в базе:</span>
            <span className="font-mono-tabular font-medium">
              {datasetMeta.totalRows}
            </span>
          </div>
        )}
        {!activeSectionUsesOneC && !datasetMeta.isDemo && (
          <button
            type="button"
            onClick={onResetToDemo}
            className="app-sidebar-reset w-full mt-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Вернуть тестовые данные</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
