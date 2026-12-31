/**
 * RFC-4180 compliant CSV parser & exporter for English practice decks.
 *
 * Supports both Fill-in-the-blank AND Reading Comprehension schemas:
 *   Fill-in-the-blank: ID, Question, Option_A, Option_B, Option_C, Option_D, Correct_Answer, Note
 *   Reading:           ID, Passage_Title, Passage, Question, Option_A, Option_B, Option_C, Option_D, Correct_Answer, Note
 *
 * Smart carry-forward: In Reading CSVs, you only need to fill Passage (and Passage_Title)
 * on the first question of each passage; subsequent rows with an empty Passage cell
 * automatically inherit the current passage until a new passage starts.
 */

import { OPTION_LETTERS, generateId, hasNumberedClozeBlanks } from './utils.js';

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

export function parseCsvRows(rawText) {
  const text = (rawText || '').replace(/^\uFEFF/, '');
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

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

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

  const upper = val.toUpperCase();
  const letterMatch = upper.match(/^(?:OPTION\s*)?\(?([A-D])\)?[.)]?$/);
  if (letterMatch) {
    const idx = letterMatch[1].charCodeAt(0) - 65;
    return idx >= 0 && idx < options.length ? idx : null;
  }

  if (/^[1-4]$/.test(upper)) {
    const idx = Number(upper) - 1;
    return idx < options.length ? idx : null;
  }

  const lower = val.toLowerCase();
  const textIdx = options.findIndex((o) => o.trim().toLowerCase() === lower);
  return textIdx >= 0 ? textIdx : null;
}

/**
 * Converts CSV text into structured questions (fill-in-the-blank, cloze, or reading comprehension).
 */
export function parseExamCsv(rawText) {
  const rows = parseCsvRows(rawText);
  if (rows.length < 2) {
    return { questions: [], answerKeyCount: 0, notedCount: 0, passageCount: 0 };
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
  const colHint = findColumnIndex(normalizedHeaders, ['hint', 'evidence', 'quote', 'clue', 'goi_y', 'dan_chung']);
  const colPassage = findColumnIndex(normalizedHeaders, [
    'passage',
    'reading',
    'reading_passage',
    'doan_van',
    'bai_doc',
    'context',
  ]);
  const colPassageTitle = findColumnIndex(normalizedHeaders, [
    'passage_title',
    'reading_title',
    'title',
    'tieu_de',
    'ten_doan_van',
  ]);
  const colPassageId = findColumnIndex(normalizedHeaders, ['passage_id', 'reading_id', 'ma_doan']);
  const colImage = findColumnIndex(normalizedHeaders, ['image', 'img', 'image_url', 'hinh_anh', 'anh']);
  const colSignStyle = findColumnIndex(normalizedHeaders, ['sign_style', 'sign_type', 'kieu_bien_bao']);

  if (colQuestion === -1 || colA === -1 || colB === -1) {
    throw new Error(
      'File CSV thiếu cột bắt buộc. Cần có ít nhất: Question, Option_A, Option_B (với bài đọc hiểu thêm cột Passage và tùy chọn Passage_Title).'
    );
  }

  const questions = [];
  let activePassage = '';
  let activePassageTitle = '';
  let activePassageId = '';
  let passageCounter = 0;
  let blankSeqInPassage = 0;
  const passageCacheById = new Map();

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const sentence = (cells[colQuestion] || '').trim();
    // Skip repeated header rows when multiple CSV blocks are pasted/concatenated together
    if (normalizeHeader(sentence) === 'question' && normalizeHeader(cells[colA]) === 'option_a') {
      continue;
    }
    const rawPassageCell =
      colPassage >= 0
        ? (cells[colPassage] || '').trim().replace(/^\[(?:Summary|Paraphrased passage)\]\s*/i, '')
        : '';
    const rawTitleCell = colPassageTitle >= 0 ? (cells[colPassageTitle] || '').trim() : '';
    const rawPassageIdCell = colPassageId >= 0 ? (cells[colPassageId] || '').trim() : '';
    const rawImageCell = colImage >= 0 ? (cells[colImage] || '').trim() : '';
    const rawSignStyleCell = colSignStyle >= 0 ? (cells[colSignStyle] || '').trim().toLowerCase() : '';
    const isSignRow = Boolean(rawImageCell || rawSignStyleCell);

    // Allow passage-only header rows (where Passage is filled but Question is empty)
    if (isSignRow) {
      activePassage = rawPassageCell.replace(/\\n/g, '\n');
      activePassageTitle = rawTitleCell;
      activePassageId = '';
    } else if (rawPassageCell) {
      if (rawPassageCell === '-' || rawPassageCell.toUpperCase() === 'NONE') {
        activePassage = '';
        activePassageTitle = '';
        activePassageId = '';
      } else {
        const normalizedPassage = rawPassageCell.replace(/\\n/g, '\n');
        if (normalizedPassage !== activePassage) {
          passageCounter++;
          blankSeqInPassage = 0;
          activePassage = normalizedPassage;
          activePassageTitle = rawTitleCell || `Đoạn văn ${passageCounter}`;
          activePassageId = rawPassageIdCell || `p_${passageCounter}`;
          passageCacheById.set(activePassageId, {
            passage: activePassage,
            title: activePassageTitle,
          });
        } else if (rawTitleCell) {
          activePassageTitle = rawTitleCell;
        }
      }
    } else if (rawPassageIdCell && passageCacheById.has(rawPassageIdCell)) {
      const cached = passageCacheById.get(rawPassageIdCell);
      activePassage = cached.passage;
      activePassageTitle = rawTitleCell || cached.title;
      activePassageId = rawPassageIdCell;
    } else if (colPassageId >= 0 && !rawPassageIdCell && colPassage >= 0 && !rawPassageCell) {
      // Explicit Passage_ID column left blank means standalone question
      activePassage = '';
      activePassageTitle = '';
      activePassageId = '';
    }

    if (!sentence) continue;

    const options = [
      colA >= 0 ? (cells[colA] || '').trim() : '',
      colB >= 0 ? (cells[colB] || '').trim() : '',
      colC >= 0 ? (cells[colC] || '').trim() : '',
      colD >= 0 ? (cells[colD] || '').trim() : '',
    ];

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
    const hint = colHint >= 0 ? (cells[colHint] || '').trim() : '';

    const hasPassage = Boolean(activePassage) || isSignRow;
    const isCloze = !isSignRow && hasPassage && hasNumberedClozeBlanks(activePassage);
    let clozeBlankNum = null;
    if (isCloze) {
      blankSeqInPassage++;
      const explicitBlankMatch = sentence.match(/(?:blank|chỗ\s*trống|ô\s*trống)\s*\(?(\d{1,2})\)?/i);
      clozeBlankNum = explicitBlankMatch ? Number(explicitBlankMatch[1]) : blankSeqInPassage;
    }

    questions.push({
      id: generateId('q'),
      sourceId: rawId || String(parsedNum),
      number: parsedNum,
      sentence,
      options,
      correctIndex,
      note,
      explanation: explanation || note,
      ...(hint ? { hint } : {}),
      ...(isSignRow
        ? {
            kind: 'sign',
            image: rawImageCell,
            signStyle: rawSignStyleCell || (rawImageCell ? 'image' : 'peach'),
            passage: activePassage,
            passageTitle: activePassageTitle,
          }
        : hasPassage
          ? {
              kind: isCloze ? 'cloze' : 'reading',
              passage: activePassage,
              passageTitle: activePassageTitle,
              passageId: activePassageId,
              ...(isCloze ? { blankNumber: clozeBlankNum } : {}),
            }
          : { kind: 'fill' }),
    });
  }

  const answerKeyCount = questions.filter((q) => Number.isInteger(q.correctIndex)).length;
  const notedCount = questions.filter((q) => Boolean(q.note)).length;
  return { questions, answerKeyCount, notedCount, passageCount: passageCounter };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports any Blankly deck into standard UTF-8-BOM CSV.
 * Automatically includes Passage_Title & Passage columns if the deck contains passages.
 */
export function exportDeckToCsv(deck) {
  const questions = deck.questions || [];
  const hasPassages = questions.some((q) => Boolean((q.passage || '').trim()));

  const header = hasPassages
    ? ['ID', 'Passage_Title', 'Passage', 'Question', 'Option_A', 'Option_B', 'Option_C', 'Option_D', 'Correct_Answer', 'Hint', 'Note']
    : ['ID', 'Question', 'Option_A', 'Option_B', 'Option_C', 'Option_D', 'Correct_Answer', 'Note'];

  const lines = [header.join(',')];
  let prevPassage = null;

  questions.forEach((q, idx) => {
    const idVal = q.sourceId || q.number || idx + 1;
    const answerLetter = Number.isInteger(q.correctIndex) ? OPTION_LETTERS[q.correctIndex] || '' : '';
    const noteVal = q.note || q.explanation || '';

    if (hasPassages) {
      const curPassage = (q.passage || '').trim();
      // Only write full passage text on the first row of each passage to keep the CSV clean in Excel
      const passageCell = curPassage && curPassage !== prevPassage ? curPassage : '';
      const titleCell = passageCell ? q.passageTitle || '' : '';
      prevPassage = curPassage;

      const row = [
        idVal,
        titleCell,
        passageCell,
        q.sentence || '',
        q.options?.[0] || '',
        q.options?.[1] || '',
        q.options?.[2] || '',
        q.options?.[3] || '',
        answerLetter,
        q.hint || q.evidence || '',
        noteVal,
      ].map(escapeCsvCell);
      lines.push(row.join(','));
    } else {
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
    }
  });

  return '\uFEFF' + lines.join('\r\n');
}

/**
 * Sample Fill-in-the-blank CSV template.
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
        note: 'Neither A nor B chia động từ theo chủ ngữ gần nhất.',
      },
    ],
  };

  return new Blob([exportDeckToCsv(sampleDeck)], { type: 'text/csv;charset=utf-8;' });
}

/**
 * Sample Reading Comprehension CSV template (Passage_Title + Passage + Questions).
 */
export function createSampleReadingCsvBlob() {
  const passage1 =
    'More people around the world are choosing to cycle to work instead of driving cars. Cycling not only saves money on fuel and parking, but it also reduces air pollution in crowded cities.\n\nTo encourage this habit, many local governments have built dedicated bike lanes and installed free public bike racks near train stations. Health experts agree that even twenty minutes of cycling each morning can improve energy levels and lower stress throughout the workday.';

  const sampleDeck = {
    questions: [
      {
        sourceId: '1',
        passageTitle: 'Passage 1: Cycling to Work',
        passage: passage1,
        sentence: 'What is the main topic of the passage?',
        options: [
          'The cost of buying modern bicycles',
          'The benefits and growing popularity of cycling to work',
          'How to repair a bicycle before riding',
          'Why train stations are closing parking lots',
        ],
        correctIndex: 1,
        hint: 'choosing to cycle to work instead of driving cars|saves money on fuel and parking, but it also reduces air pollution',
        note: 'Cả hai đoạn đều tập trung vào lợi ích và sự phổ biến của việc đạp xe đi làm.',
      },
      {
        sourceId: '2',
        passageTitle: 'Passage 1: Cycling to Work',
        passage: passage1,
        sentence: 'What have local governments done to support cyclists?',
        options: [
          'Offered free bicycles to every resident',
          'Banned all private cars from city centers',
          'Built dedicated bike lanes and added free bike racks',
          'Shortened the average workday by twenty minutes',
        ],
        correctIndex: 2,
        hint: 'built dedicated bike lanes and installed free public bike racks near train stations',
        note: 'Đoạn 2 nêu rõ: "built dedicated bike lanes and installed free public bike racks".',
      },
      {
        sourceId: '3',
        passageTitle: 'Passage 1: Cycling to Work',
        passage: passage1,
        sentence: 'According to health experts, twenty minutes of morning cycling can ____.',
        options: [
          'replace the need for sleep',
          'increase stress levels at the office',
          'boost energy and reduce stress',
          'cause knee injuries for beginners',
        ],
        correctIndex: 2,
        hint: 'even twenty minutes of cycling each morning can improve energy levels and lower stress',
        note: 'Câu cuối đoạn 2: "improve energy levels and lower stress".',
      },
    ],
  };

  return new Blob([exportDeckToCsv(sampleDeck)], { type: 'text/csv;charset=utf-8;' });
}
