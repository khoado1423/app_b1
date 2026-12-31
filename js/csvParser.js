/**
 * RFC-4180 compliant CSV parser & exporter for English fill-in-the-blank decks.
 * Natively supports schema:
 *   ID, Question, Option_A, Option_B, Option_C, Option_D, Correct_Answer, Note
 * plus flexible header aliases (Explanation, Answer, A/B/C/D, Passage, etc.).
 */

import { OPTION_LETTERS, generateId } from './utils.js';

/**
 * Auto-detects comma vs semicolon delimiter from the header line.
 */
function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/)[0] || '';
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;

  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semicolons++;
    }
  }

  return semicolons > commas ? ';' : ',';
}

/**
 * Parses CSV text into a 2D array of string rows, handling quoted fields,
 * escaped quotes (""), embedded commas, and multiline cells.
 */
export function parseCsvRows(rawText) {
  const text = (rawText || '').replace(/^\uFEFF/, ''); // Strip UTF-8 BOM
  if (!text.trim()) return [];

  const delimiter = detectDelimiter(text);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  // Push trailing field/row if non-empty
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop completely empty trailing rows
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function normalizeHeader(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function findColumnIndex(headers, aliases) {
  for (const alias of aliases) {
    const idx = headers.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

function resolveCorrectAnswer(rawAnswer, options) {
  const val = String(rawAnswer || '').trim();
  if (!val) return null;

  // Match letter A-D (or "A.", "(A)", "Option A")
  const upper = val.toUpperCase();
  const letterMatch = upper.match(/^(?:OPTION\s*)?\(?([A-D])\)?[.)]?$/);
  if (letterMatch) {
    const idx = letterMatch[1].charCodeAt(0) - 65;
    return idx >= 0 && idx < options.length ? idx : null;
  }

  // Match 1-based digit (1..4)
  if (/^[1-4]$/.test(upper)) {
    const idx = Number(upper) - 1;
    return idx < options.length ? idx : null;
  }

  // Match exact option text (case-insensitive)
  const lower = val.toLowerCase();
  const textIdx = options.findIndex((o) => o.trim().toLowerCase() === lower);
  return textIdx >= 0 ? textIdx : null;
}

/**
 * Converts CSV text into structured questions compatible with Blankly.
 */
export function parseExamCsv(rawText) {
  const rows = parseCsvRows(rawText);
  if (rows.length < 2) {
    return { questions: [], answerKeyCount: 0, notedCount: 0 };
  }

  const normalizedHeaders = rows[0].map(normalizeHeader);

  const colId = findColumnIndex(normalizedHeaders, ['id', 'no', 'number', 'stt', 'cau', 'q_id']);
  const colQuestion = findColumnIndex(normalizedHeaders, [
    'question',
    'sentence',
    'prompt',
    'content',
    'cau_hoi',
    'text',
  ]);
  const colA = findColumnIndex(normalizedHeaders, ['option_a', 'opt_a', 'a', 'choice_a', 'dap_an_a']);
  const colB = findColumnIndex(normalizedHeaders, ['option_b', 'opt_b', 'b', 'choice_b', 'dap_an_b']);
  const colC = findColumnIndex(normalizedHeaders, ['option_c', 'opt_c', 'c', 'choice_c', 'dap_an_c']);
  const colD = findColumnIndex(normalizedHeaders, ['option_d', 'opt_d', 'd', 'choice_d', 'dap_an_d']);
  const colAnswer = findColumnIndex(normalizedHeaders, [
    'correct_answer',
    'answer',
    'correct',
    'key',
    'dap_an',
    'dap_an_dung',
  ]);
  const colNote = findColumnIndex(normalizedHeaders, ['note', 'notes', 'ghi_chu']);
  const colExplanation = findColumnIndex(normalizedHeaders, ['explanation', 'explain', 'giai_thich']);
  const colPassage = findColumnIndex(normalizedHeaders, ['passage', 'reading', 'doan_van']);

  if (colQuestion === -1 || colA === -1 || colB === -1) {
    throw new Error(
      'File CSV thiếu cột bắt buộc. Cần có ít nhất các cột: Question, Option_A, Option_B (khuyên dùng: ID, Question, Option_A, Option_B, Option_C, Option_D, Correct_Answer, Note).'
    );
  }

  const questions = [];

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const sentence = (cells[colQuestion] || '').trim();
    if (!sentence) continue;

    const options = [
      colA >= 0 ? (cells[colA] || '').trim() : '',
      colB >= 0 ? (cells[colB] || '').trim() : '',
      colC >= 0 ? (cells[colC] || '').trim() : '',
      colD >= 0 ? (cells[colD] || '').trim() : '',
    ];

    // Keep at least A-B; trim trailing empty C/D only if truly unused
    while (options.length > 2 && options[options.length - 1] === '') {
      options.pop();
    }
    if (!options.some(Boolean)) continue;

    const rawId = colId >= 0 ? (cells[colId] || '').trim() : '';
    const parsedNum = /^\d+$/.test(rawId) ? Number(rawId) : questions.length + 1;
    const rawAnswer = colAnswer >= 0 ? cells[colAnswer] : '';
    const correctIndex = resolveCorrectAnswer(rawAnswer, options);

    const note = colNote >= 0 ? (cells[colNote] || '').trim() : '';
    const explanation = colExplanation >= 0 ? (cells[colExplanation] || '').trim() : '';
    const passage = colPassage >= 0 ? (cells[colPassage] || '').trim() : '';

    questions.push({
      id: generateId('q'),
      sourceId: rawId || String(parsedNum),
      number: parsedNum,
      sentence,
      options,
      correctIndex,
      note,
      explanation: explanation || note,
      ...(passage ? { passage, blankNumber: parsedNum } : {}),
    });
  }

  const answerKeyCount = questions.filter((q) => Number.isInteger(q.correctIndex)).length;
  const notedCount = questions.filter((q) => Boolean(q.note)).length;
  return { questions, answerKeyCount, notedCount };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports any Blankly deck into the standard UTF-8-BOM CSV schema:
 *   ID,Question,Option_A,Option_B,Option_C,Option_D,Correct_Answer,Note
 */
export function exportDeckToCsv(deck) {
  const header = ['ID', 'Question', 'Option_A', 'Option_B', 'Option_C', 'Option_D', 'Correct_Answer', 'Note'];
  const lines = [header.join(',')];

  (deck.questions || []).forEach((q, idx) => {
    const idVal = q.sourceId || q.number || idx + 1;
    const answerLetter = Number.isInteger(q.correctIndex) ? OPTION_LETTERS[q.correctIndex] || '' : '';
    const noteVal = q.note || q.explanation || '';

    const row = [
      idVal,
      q.sentence || '',
      q.options?.[0] || '',
      q.options?.[1] || '',
      q.options?.[2] || '',
      q.options?.[3] || '',
      answerLetter,
      noteVal,
    ].map(escapeCsvCell);

    lines.push(row.join(','));
  });

  // Prefix with UTF-8 BOM so Microsoft Excel displays Vietnamese characters cleanly
  return '\uFEFF' + lines.join('\r\n');
}

/**
 * Creates a downloadable sample CSV matching the exact schema in the user's template.
 */
export function createSampleCsvBlob() {
  const sampleDeck = {
    questions: [
      {
        sourceId: '91',
        sentence: 'We decided to stay indoors ____ the heavy rain started suddenly.',
        options: ['because', 'although', 'despite', 'unless'],
        correctIndex: 0,
        note: 'Liên từ chỉ nguyên nhân + mệnh đề (S + V).',
      },
      {
        sourceId: '92',
        sentence: 'My brother is interested ____ learning how to play the acoustic guitar.',
        options: ['on', 'at', 'in', 'for'],
        correctIndex: 2,
        note: 'Cấu trúc: be interested in + V-ing/N.',
      },
      {
        sourceId: '93',
        sentence: 'Neither Sarah nor her friends ____ been to Japan before.',
        options: ['has', 'have', 'was', 'is'],
        correctIndex: 1,
        note: 'Neither A nor B chia động từ theo chủ ngữ gần nhất (her friends -> số nhiều).',
      },
      {
        sourceId: '94',
        sentence: 'Please remember ____ all the windows before you leave the office.',
        options: ['closing', 'close', 'closed', 'to close'],
        correctIndex: 3,
        note: 'Remember + to V: nhớ phải làm gì đó.',
      },
      {
        sourceId: '95',
        sentence: 'The conference has been put ____ until next month due to scheduling conflicts.',
        options: ['off', 'on', 'up', 'away'],
        correctIndex: 0,
        note: 'Cụm động từ "put off" = postpone (trì hoãn).',
      },
    ],
  };

  return new Blob([exportDeckToCsv(sampleDeck)], { type: 'text/csv;charset=utf-8;' });
}
