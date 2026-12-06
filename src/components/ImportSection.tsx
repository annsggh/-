import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import { DatasetMeta, SupportTicket } from '../types/support';
import {
  ColumnMapping,
  ParsedSpreadsheet,
  convertRowsToTickets,
  downloadSampleTemplate,
  parseSpreadsheetFile,
} from '../utils/fileImport';

interface ImportSectionProps {
  datasetMeta: DatasetMeta;
  onImportSuccess: (tickets: SupportTicket[], meta: DatasetMeta) => void;
  onResetToDemo: () => void;
}

const MAPPING_FIELDS: Array<{
  key: keyof ColumnMapping;
  label: string;
  required?: boolean;
}> = [
  { key: 'question', label: 'Текст вопроса / обращения', required: true },
  { key: 'date', label: 'Дата обращения' },
  { key: 'time', label: 'Время' },
  { key: 'category', label: 'Категория' },
  { key: 'role', label: 'Роль пользователя' },
  { key: 'status', label: 'Статус (Обработано / Открыто)' },
  { key: 'botOutcome', label: 'Результат чат-бота' },
  { key: 'responseTimeSec', label: 'Время ответа (сек)' },
  { key: 'answerSummary', label: 'Комментарий / ответ' },
  { key: 'channel', label: 'Канал обращения' },
  { key: 'id', label: 'Идентификатор (ID)' },
];

export function ImportSection({
  datasetMeta,
  onImportSuccess,
  onResetToDemo,
}: ImportSectionProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [parsed, setParsed] = useState<ParsedSpreadsheet | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setWarnings([]);
    setIsParsing(true);
    try {
      const result = await parseSpreadsheetFile(file);
      setParsed(result);
      setMapping(result.suggestedMapping);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Не удалось прочитать файл. Проверьте формат .xlsx, .xls или .csv.'
      );
      setParsed(null);
      setMapping(null);
    } finally {
      setIsParsing(false);
    }
  };

  const handleApplyImport = () => {
    if (!parsed || !mapping) return;
    setErrorMsg(null);
    try {
      const converted = convertRowsToTickets(parsed.rows, mapping);
      setWarnings(converted.warnings);
      onImportSuccess(converted.tickets, {
        isDemo: false,
        sourceName: parsed.fileName,
        loadedAt: new Date().toLocaleTimeString('ru-RU', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        totalRows: converted.tickets.length,
        skippedRows: converted.skippedRows,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Ошибка при преобразовании строк таблицы.'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro & Sample Templates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900">
              Загрузка файла Excel или CSV
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Поддерживаются файлы <span className="font-mono-tabular">.xlsx</span>,{' '}
              <span className="font-mono-tabular">.xls</span> и{' '}
              <span className="font-mono-tabular">.csv</span> (с разделителем запятая или
              точка с запятой, в кодировке UTF-8 или Windows-1251). Обработка выполняется
              полностью в браузере без передачи файлов на внешние серверы.
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50/50'
                : 'border-slate-200 bg-slate-50/60 hover:border-blue-300'
            }`}
          >
            <UploadCloud className="w-8 h-8 text-blue-600 mx-auto mb-3" />
            <div className="text-sm font-medium text-slate-900">
              Перетащите файл сюда или выберите на компьютере
            </div>
            <div className="text-xs text-slate-500 mt-1">
              После загрузки вы сможете проверить сопоставление столбцов перед пересчётом
            </div>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.tsv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={isParsing}
              onClick={() => inputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{isParsing ? 'Чтение файла...' : 'Выбрать файл'}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-3.5 bg-orange-50 border border-orange-200 rounded-lg flex items-start gap-2.5 text-xs text-orange-800">
              <AlertCircle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-lg space-y-1 text-xs text-blue-900">
              {warnings.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>
          )}
        </div>

        {/* Templates & Current dataset status */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-slate-900">
              Шаблоны и формат столбцов
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Скачайте готовый шаблон для быстрого тестирования импорта или подготовки
              выгрузки из вашей информационной системы.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => downloadSampleTemplate('xlsx')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Шаблон Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => downloadSampleTemplate('csv')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Шаблон CSV (.csv)</span>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2.5 text-xs">
            <div className="font-medium text-slate-700">Текущий активный набор</div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Режим:</span>
                <span
                  className={`font-medium ${
                    datasetMeta.isDemo ? 'text-orange-700' : 'text-emerald-700'
                  }`}
                >
                  {datasetMeta.isDemo ? 'Тестовые (демо) данные' : 'Пользовательский файл'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Источник:</span>
                <span className="font-medium text-slate-900 truncate">
                  {datasetMeta.sourceName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Записей:</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {datasetMeta.totalRows}
                </span>
              </div>
            </div>

            {!datasetMeta.isDemo && (
              <button
                type="button"
                onClick={onResetToDemo}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Сбросить и вернуть тестовый набор</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Column Mapping & Data Preview */}
      {parsed && mapping && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Файл прочитан: {parsed.fileName}</span>
              </div>
              <h3 className="mt-1 font-display font-semibold text-base text-slate-900">
                Настройка сопоставления столбцов ({parsed.rows.length} строк)
              </h3>
            </div>

            <button
              type="button"
              onClick={handleApplyImport}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Применить данные и пересчитать аналитику</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {MAPPING_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  {field.label}
                  {field.required && <span className="text-orange-600 ml-1">*</span>}
                </label>
                <select
                  value={mapping[field.key]}
                  onChange={(e) =>
                    setMapping({ ...mapping, [field.key]: e.target.value })
                  }
                  className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500"
                >
                  <option value="">— Не сопоставлять —</option>
                  {parsed.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {/* Raw rows preview */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">
              Предпросмотр первых строк файла (до 5 строк)
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                    {parsed.headers.map((h) => (
                      <th key={h} className="py-2.5 px-3 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.rows.slice(0, 5).map((row, idx) => (
                    <tr key={idx}>
                      {parsed.headers.map((h) => (
                        <td
                          key={h}
                          className="py-2 px-3 text-slate-700 max-w-[220px] truncate"
                        >
                          {String(row[h] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
