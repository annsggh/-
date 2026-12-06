import * as XLSX from 'xlsx';
import {
  BotOutcome,
  SUPPORT_CATEGORIES,
  SupportCategory,
  SupportTicket,
  TicketStatus,
  USER_ROLES,
  UserRole,
} from '../types/support';

export interface ColumnMapping {
  id: string;
  date: string;
  time: string;
  category: string;
  role: string;
  question: string;
  status: string;
  botOutcome: string;
  responseTimeSec: string;
  answerSummary: string;
  channel: string;
}

export interface ParsedSpreadsheet {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: Record<string, unknown>[];
  suggestedMapping: ColumnMapping;
}

export interface ImportConversionResult {
  tickets: SupportTicket[];
  skippedRows: number;
  warnings: string[];
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/ё/g, 'е').replace(/[_\-\s]+/g, ' ');
}

export function autoDetectMapping(headers: string[]): ColumnMapping {
  const findMatch = (keywords: string[]): string => {
    for (const h of headers) {
      const norm = normalizeHeader(h);
      if (keywords.some((kw) => norm === kw || norm.includes(kw))) {
        return h;
      }
    }
    return '';
  };

  return {
    id: findMatch(['id', 'номер', 'код', 'обращен']),
    date: findMatch(['дата', 'date', 'created', 'период', 'день']),
    time: findMatch(['время', 'time', 'час']),
    category: findMatch(['категор', 'тема', 'раздел', 'category', 'topic']),
    role: findMatch(['роль', 'пользователь', 'аудитор', 'тип пользоват', 'role', 'user']),
    question: findMatch(['вопрос', 'текст', 'сообщен', 'запрос', 'обращение', 'question', 'text', 'message']),
    status: findMatch(['статус', 'состоян', 'status', 'state']),
    botOutcome: findMatch(['бот', 'исход', 'результат', 'ответ', 'маршрут', 'передано', 'outcome']),
    responseTimeSec: findMatch(['время ответа', 'длительн', 'секунд', 'response time', 'sec']),
    answerSummary: findMatch(['комментарий', 'резюме', 'ответ бота', 'решение', 'answer', 'summary']),
    channel: findMatch(['канал', 'источник', 'channel', 'source']),
  };
}

function decodeCsvBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  // Check UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes);
  }
  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  // If replacement char appears frequently, try windows-1251 (common in Russian Excel CSV exports)
  const replacementCount = (utf8Text.match(/\uFFFD/g) || []).length;
  if (replacementCount > 2) {
    try {
      return new TextDecoder('windows-1251').decode(bytes);
    } catch {
      return utf8Text;
    }
  }
  return utf8Text;
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheet> {
  const lowerName = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  let workbook: XLSX.WorkBook;

  if (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt')) {
    const text = decodeCsvBuffer(buffer);
    // Detect semicolon vs comma delimiter for Russian CSV exports
    const firstLine = text.split(/\r?\n/)[0] || '';
    const semiCount = (firstLine.match(/;/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;
    const tabCount = (firstLine.match(/\t/g) || []).length;
    const fs = tabCount > semiCount && tabCount > commaCount ? '\t' : semiCount >= commaCount ? ';' : ',';
    workbook = XLSX.read(text, { type: 'string', FS: fs, raw: false });
  } else {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('В файле не найдено ни одного листа с данными.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });

  if (rawRows.length === 0) {
    throw new Error('Таблица не содержит строк данных.');
  }

  const headerSet = new Set<string>();
  for (const row of rawRows.slice(0, 20)) {
    for (const key of Object.keys(row)) {
      if (key && !key.startsWith('__EMPTY')) {
        headerSet.add(key);
      }
    }
  }
  // Fallback if all headers had __EMPTY
  if (headerSet.size === 0) {
    for (const key of Object.keys(rawRows[0])) {
      headerSet.add(key);
    }
  }

  const headers = Array.from(headerSet);
  const suggestedMapping = autoDetectMapping(headers);

  return {
    fileName: file.name,
    sheetName,
    headers,
    rows: rawRows,
    suggestedMapping,
  };
}

function normalizeCategory(raw: unknown): SupportCategory {
  const val = String(raw || '').trim().toLowerCase().replace(/ё/g, 'е');
  if (!val) return 'Прочие сведения';

  for (const cat of SUPPORT_CATEGORIES) {
    if (cat.toLowerCase().replace(/ё/g, 'е') === val) return cat;
  }

  if (val.includes('распис') || val.includes('звонк') || val.includes('замен') || val.includes('каникул')) {
    return 'Расписание';
  }
  if (val.includes('успев') || val.includes('оцен') || val.includes('отмет') || val.includes('балл') || val.includes('журнал')) {
    return 'Успеваемость';
  }
  if (val.includes('домаш') || val.includes('дз') || val.includes('задан')) {
    return 'Домашние задания';
  }
  if (val.includes('материал') || val.includes('учебн') || val.includes('учебник') || val.includes('библиот') || val.includes('пособ')) {
    return 'Учебные материалы';
  }
  if (val.includes('педагог') || val.includes('учител') || val.includes('препод') || val.includes('классн')) {
    return 'Педагоги';
  }
  if (val.includes('документ') || val.includes('справк') || val.includes('заявлен') || val.includes('аттестат') || val.includes('канцеляр')) {
    return 'Документы и справки';
  }
  if (val.includes('техн') || val.includes('парол') || val.includes('логин') || val.includes('доступ') || val.includes('ошибк') || val.includes('приложен') || val.includes('ит')) {
    return 'Технические вопросы';
  }
  return 'Прочие сведения';
}

function normalizeRole(raw: unknown): UserRole {
  const val = String(raw || '').trim().toLowerCase().replace(/ё/g, 'е');
  if (!val) return 'Учащиеся';

  for (const role of USER_ROLES) {
    if (role.toLowerCase().replace(/ё/g, 'е') === val) return role;
  }

  if (val.includes('родит') || val.includes('законн') || val.includes('представ') || val.includes('мам') || val.includes('пап') || val.includes('опекун')) {
    return 'Родители и законные представители';
  }
  if (val.includes('педагог') || val.includes('учител') || val.includes('препод') || val.includes('сотрудн') || val.includes('воспитат')) {
    return 'Педагогические работники';
  }
  return 'Учащиеся';
}

function normalizeBotOutcome(rawOutcome: unknown, rawStatus: unknown): BotOutcome {
  const val = String(rawOutcome || '').trim().toLowerCase().replace(/ё/g, 'е');
  const st = String(rawStatus || '').trim().toLowerCase().replace(/ё/g, 'е');
  const combined = `${val} ${st}`;

  if (combined.includes('без ответа') || combined.includes('не найден') || combined.includes('не отвеч') || combined.includes('unanswered')) {
    return 'Без ответа';
  }
  if (
    combined.includes('администратор') ||
    combined.includes('передан') ||
    combined.includes('оператор') ||
    combined.includes('эскалац') ||
    combined.includes('escalated')
  ) {
    return 'Передано администратору';
  }
  if (
    combined.includes('найден') ||
    combined.includes('решен') ||
    combined.includes('бот') ||
    combined.includes('автомат') ||
    combined.includes('отвечен') ||
    combined.includes('resolved')
  ) {
    return 'Найден ответ';
  }

  // Fallback based on status if outcome column omitted
  if (st.includes('открыт') || st.includes('нов') || st.includes('ожид')) {
    return 'Без ответа';
  }
  return 'Найден ответ';
}

function normalizeStatus(rawStatus: unknown, botOutcome: BotOutcome): TicketStatus {
  const val = String(rawStatus || '').trim().toLowerCase().replace(/ё/g, 'е');
  if (val.includes('открыт') || val.includes('в работе') || val.includes('ожид') || val.includes('нов') || val.includes('open') || val.includes('без ответа')) {
    return 'Открыто';
  }
  if (val.includes('обработ') || val.includes('закрыт') || val.includes('решен') || val.includes('выполн') || val.includes('closed') || val.includes('resolved')) {
    return 'Обработано';
  }
  return botOutcome === 'Найден ответ' ? 'Обработано' : 'Открыто';
}

function parseDateValue(raw: unknown): { date: string; time: string } {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    const hh = String(raw.getHours()).padStart(2, '0');
    const mm = String(raw.getMinutes()).padStart(2, '0');
    return { date: `${y}-${m}-${d}`, time: `${hh}:${mm}` };
  }

  if (typeof raw === 'number' && raw > 20000 && raw < 90000) {
    // Excel serial date
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed) {
      const y = parsed.y;
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      const hh = String(parsed.H || 10).padStart(2, '0');
      const mm = String(parsed.M || 0).padStart(2, '0');
      return { date: `${y}-${m}-${d}`, time: `${hh}:${mm}` };
    }
  }

  const str = String(raw || '').trim();
  // Match YYYY-MM-DD
  const isoMatch = str.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    const timeMatch = str.match(/(\d{1,2}):(\d{2})/);
    return {
      date: `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`,
      time: timeMatch ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}` : '12:00',
    };
  }

  // Match DD.MM.YYYY or DD/MM/YYYY
  const ruMatch = str.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (ruMatch) {
    let year = ruMatch[3];
    if (year.length === 2) year = `20${year}`;
    const timeMatch = str.match(/(\d{1,2}):(\d{2})/);
    return {
      date: `${year}-${ruMatch[2].padStart(2, '0')}-${ruMatch[1].padStart(2, '0')}`,
      time: timeMatch ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}` : '12:00',
    };
  }

  return { date: '2026-12-01', time: '12:00' };
}

export function convertRowsToTickets(
  rows: Record<string, unknown>[],
  mapping: ColumnMapping
): ImportConversionResult {
  const tickets: SupportTicket[] = [];
  let skippedRows = 0;
  const warnings: string[] = [];

  if (!mapping.question) {
    throw new Error('Укажите столбец с текстом вопроса/обращения.');
  }

  rows.forEach((row, index) => {
    const questionRaw = String(row[mapping.question] ?? '').trim();
    if (!questionRaw) {
      skippedRows++;
      return;
    }

    const parsedDate = mapping.date ? parseDateValue(row[mapping.date]) : { date: '2026-12-01', time: '12:00' };
    let time = parsedDate.time;
    if (mapping.time && row[mapping.time]) {
      const tStr = String(row[mapping.time]).trim();
      const tMatch = tStr.match(/(\d{1,2}):(\d{2})/);
      if (tMatch) {
        time = `${tMatch[1].padStart(2, '0')}:${tMatch[2]}`;
      }
    }

    const category = mapping.category
      ? normalizeCategory(row[mapping.category])
      : normalizeCategory(questionRaw);

    const role = mapping.role ? normalizeRole(row[mapping.role]) : 'Учащиеся';
    const rawStatus = mapping.status ? row[mapping.status] : '';
    const rawOutcome = mapping.botOutcome ? row[mapping.botOutcome] : '';
    const botOutcome = normalizeBotOutcome(rawOutcome, rawStatus);
    const status = normalizeStatus(rawStatus, botOutcome);

    const rawId = mapping.id ? String(row[mapping.id] ?? '').trim() : '';
    const id = rawId || `IMP-${String(index + 1).padStart(4, '0')}`;

    let responseTimeSec: number | null = null;
    if (mapping.responseTimeSec && row[mapping.responseTimeSec] !== undefined && row[mapping.responseTimeSec] !== '') {
      const num = Number(String(row[mapping.responseTimeSec]).replace(',', '.').replace(/[^\d.]/g, ''));
      if (!Number.isNaN(num) && num >= 0) {
        responseTimeSec = Math.round(num);
      }
    }

    const answerSummary = mapping.answerSummary
      ? String(row[mapping.answerSummary] ?? '').trim()
      : botOutcome === 'Найден ответ'
        ? 'Автоматический ответ чат-бота из загруженного файла.'
        : botOutcome === 'Передано администратору'
          ? 'Передано администратору согласно загруженному реестру.'
          : 'Ответ в загруженных данных не зафиксирован.';

    const channel = mapping.channel && String(row[mapping.channel] ?? '').trim()
      ? String(row[mapping.channel]).trim()
      : 'Импорт из файла';

    tickets.push({
      id,
      createdAt: parsedDate.date,
      time,
      category,
      role,
      question: questionRaw,
      status,
      botOutcome,
      responseTimeSec,
      answerSummary,
      channel,
    });
  });

  if (tickets.length === 0) {
    throw new Error('После обработки не удалось получить ни одного обращения с текстом вопроса.');
  }

  if (skippedRows > 0) {
    warnings.push(`Пропущено пустых строк без текста вопроса: ${skippedRows}.`);
  }
  if (!mapping.date) {
    warnings.push('Столбец даты не выбран — использована базовая дата 2026-12-01.');
  }
  if (!mapping.category) {
    warnings.push('Столбец категории не выбран — категории определены автоматически по ключевым словам вопроса.');
  }

  return {
    tickets: tickets.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    skippedRows,
    warnings,
  };
}

export function downloadSampleTemplate(format: 'xlsx' | 'csv'): void {
  const sampleRows = [
    {
      ID: 'OBR-2001',
      Дата: '2026-12-04',
      Время: '09:15',
      Категория: 'Расписание',
      Роль: 'Учащиеся',
      Вопрос: 'Где посмотреть расписание уроков и замены на завтра?',
      Статус: 'Обработано',
      'Исход бота': 'Найден ответ',
      'Время ответа (сек)': 2,
      'Комментарий ответа': 'Бот отправил ссылку на расписание в электронном дневнике',
      Канал: 'Чат-бот на сайте',
    },
    {
      ID: 'OBR-2002',
      Дата: '2026-12-04',
      Время: '10:42',
      Категория: 'Документы и справки',
      Роль: 'Родители и законные представители',
      Вопрос: 'Как заказать справку об обучении для оформления проездного?',
      Статус: 'Обработано',
      'Исход бота': 'Найден ответ',
      'Время ответа (сек)': 3,
      'Комментарий ответа': 'Выдана инструкция заказа справки в канцелярии',
      Канал: 'Мобильное приложение',
    },
    {
      ID: 'OBR-2003',
      Дата: '2026-12-04',
      Время: '11:20',
      Категория: 'Успеваемость',
      Роль: 'Родители и законные представители',
      Вопрос: 'Почему в электронном журнале не отображается оценка за контрольную?',
      Статус: 'Открыто',
      'Исход бота': 'Передано администратору',
      'Время ответа (сек)': '',
      'Комментарий ответа': 'Передано классному руководителю для проверки',
      Канал: 'Чат-бот на сайте',
    },
    {
      ID: 'OBR-2004',
      Дата: '2026-12-05',
      Время: '13:05',
      Категория: 'Технические вопросы',
      Роль: 'Педагогические работники',
      Вопрос: 'Не подключается интерактивная доска к ноутбуку в кабинете 304',
      Статус: 'Обработано',
      'Исход бота': 'Передано администратору',
      'Время ответа (сек)': 480,
      'Комментарий ответа': 'ИТ-специалист устранил проблему на месте',
      Канал: 'Мессенджер',
    },
    {
      ID: 'OBR-2005',
      Дата: '2026-12-05',
      Время: '14:18',
      Категория: 'Учебные материалы',
      Роль: 'Учащиеся',
      Вопрос: 'Не открывается тренажёр подготовки к ОГЭ по обществознанию',
      Статус: 'Открыто',
      'Исход бота': 'Без ответа',
      'Время ответа (сек)': '',
      'Комментарий ответа': 'Требуется актуализация ссылки в базе знаний',
      Канал: 'Чат-бот на сайте',
    },
    {
      ID: 'OBR-2006',
      Дата: '2026-12-05',
      Время: '15:02',
      Категория: 'Расписание',
      Роль: 'Родители и законные представители',
      Вопрос: 'Подскажите актуальное расписание уроков для 8Б класса на завтра',
      Статус: 'Обработано',
      'Исход бота': 'Найден ответ',
      'Время ответа (сек)': 2,
      'Комментарий ответа': 'Направлена ссылка на актуальное расписание',
      Канал: 'Чат-бот на сайте',
    },
  ];

  if (format === 'csv') {
    const headers = Object.keys(sampleRows[0]);
    const escapeCell = (val: unknown) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const csvLines = [
      headers.map(escapeCell).join(';'),
      ...sampleRows.map((row) =>
        headers.map((h) => escapeCell(row[h as keyof typeof row])).join(';')
      ),
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shablon_obrashcheniy.csv';
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Обращения');
  XLSX.writeFile(wb, 'shablon_obrashcheniy.xlsx');
}

export function exportTicketsToCsv(tickets: SupportTicket[]): void {
  const headers = [
    'ID',
    'Дата',
    'Время',
    'Категория',
    'Роль пользователя',
    'Вопрос',
    'Статус',
    'Исход чат-бота',
    'Время ответа (сек)',
    'Канал',
    'Комментарий',
  ];

  const escapeCell = (val: unknown) => {
    const s = String(val ?? '');
    return `"${s.replace(/"/g, '""')}"`;
  };

  const lines = [
    headers.map(escapeCell).join(';'),
    ...tickets.map((t) =>
      [
        t.id,
        t.createdAt,
        t.time,
        t.category,
        t.role,
        t.question,
        t.status,
        t.botOutcome,
        t.responseTimeSec ?? '',
        t.channel,
        t.answerSummary,
      ]
        .map(escapeCell)
        .join(';')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `obrashcheniya_export_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
