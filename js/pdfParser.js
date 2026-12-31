/**
 * PDF text extraction (via Mozilla PDF.js with offline basic-PDF fallback)
 * and intelligent English fill-in-the-blank exam parser.
 */

import { generateId } from './utils.js';

const PDFJS_SOURCES = [
  {
    script: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  },
  {
    script: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
    worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
  },
];

let pdfJsLoadPromise = null;

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Không thể tải ${url}`));
    document.head.appendChild(script);
  });
}

async function ensurePdfJs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  if (pdfJsLoadPromise) return pdfJsLoadPromise;

  pdfJsLoadPromise = (async () => {
    for (const src of PDFJS_SOURCES) {
      try {
        await loadScript(src.script);
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = src.worker;
          return window.pdfjsLib;
        }
      } catch {
        // Try next CDN source
      }
    }
    return null;
  })();

  return pdfJsLoadPromise;
}

/**
 * Reconstructs clean reading-order lines from PDF.js text items
 * by clustering items with similar Y coordinates and sorting by X.
 */
function reconstructPageLines(items) {
  const rows = [];
  const Y_TOLERANCE = 3.2;

  for (const item of items) {
    const str = item.str;
    if (!str || !str.trim()) continue;
    const x = item.transform?.[4] ?? 0;
    const y = item.transform?.[5] ?? 0;
    const width = item.width ?? 0;

    let row = rows.find((r) => Math.abs(r.y - y) <= Y_TOLERANCE);
    if (!row) {
      row = { y, parts: [] };
      rows.push(row);
    }
    row.parts.push({ x, width, str });
  }

  // PDF coordinates grow bottom-to-top, so sort descending by Y
  rows.sort((a, b) => b.y - a.y);

  return rows.map((row) => {
    row.parts.sort((a, b) => a.x - b.x);
    let line = '';
    let prevEnd = null;
    for (const part of row.parts) {
      if (prevEnd !== null) {
        const gap = part.x - prevEnd;
        if (gap > 16) {
          line += '   ';
        } else if (gap > 1.5 && !line.endsWith(' ') && !part.str.startsWith(' ')) {
          line += ' ';
        }
      }
      line += part.str;
      prevEnd = part.x + part.width;
    }
    return line.trim();
  });
}

/**
 * Lightweight fallback extractor for uncompressed plain-text PDFs (e.g., offline or generated sample PDF).
 */
function extractUncompressedPdfText(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const text = new TextDecoder('latin1').decode(bytes);
  const streamMatches = text.match(/stream[\r\n]+([\s\S]*?)[\r\n]+endstream/g);
  if (!streamMatches) return '';

  const lines = [];
  for (const block of streamMatches) {
    if (block.includes('FlateDecode')) continue;
    const inner = block.replace(/^stream[\r\n]+/, '').replace(/[\r\n]+endstream$/, '');
    // Match PDF literal strings inside (...) Tj or [...] TJ
    const regex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
    let match;
    while ((match = regex.exec(inner)) !== null) {
      const unescaped = match[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\');
      lines.push(unescaped);
    }
  }
  return lines.join('\n').trim();
}

/**
 * Reads a PDF or TXT File and returns normalized raw text.
 */
export async function extractTextFromFile(file, onProgress = () => {}) {
  const isTxt = file.type === 'text/plain' || /\.txt$/i.test(file.name);
  if (isTxt) {
    onProgress('Đang đọc file văn bản...');
    return await file.text();
  }

  const buffer = await file.arrayBuffer();
  onProgress('Đang khởi tạo bộ đọc PDF...');
  const pdfjsLib = await ensurePdfJs();

  if (pdfjsLib) {
    try {
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
      const pdf = await loadingTask.promise;
      const pages = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        onProgress(`Đang đọc trang ${i} / ${pdf.numPages}...`);
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageLines = reconstructPageLines(textContent.items);
        pages.push(pageLines.join('\n'));
      }

      const fullText = pages.join('\n\n').trim();
      if (fullText) return fullText;
    } catch (err) {
      console.warn('PDF.js extraction failed, trying fallback:', err);
    }
  }

  // Fallback for simple uncompressed PDFs (e.g., when offline)
  const fallbackText = extractUncompressedPdfText(buffer);
  if (fallbackText) return fallbackText;

  if (!pdfjsLib) {
    throw new Error(
      'Không thể tải thư viện đọc PDF (cần kết nối mạng cho file PDF nén). Bạn vẫn có thể copy-paste nội dung đề vào mục "Dán văn bản đề".'
    );
  }

  throw new Error(
    'Không tìm thấy văn bản trong PDF. Nếu đây là file PDF dạng ảnh scan, hãy dùng công cụ OCR hoặc dán văn bản trực tiếp.'
  );
}

/**
 * Parses a quick answer key string like:
 * - "1B 2A 3C 4D"
 * - "1. B, 2. A, 3-C, 4) D"
 * - "BACDA" (sequential letters starting at 1)
 */
export function parseQuickAnswerKey(text) {
  const map = new Map();
  if (!text || !text.trim()) return map;

  const cleaned = text.toUpperCase().trim();
  const pairRegex = /(\d{1,3})\s*(?:[.\-):]|=>|\s)\s*([A-D])\b|(\d{1,3})([A-D])\b/g;
  let match;
  while ((match = pairRegex.exec(cleaned)) !== null) {
    const num = Number(match[1] || match[3]);
    const letter = match[2] || match[4];
    map.set(num, letter.charCodeAt(0) - 65);
  }

  // If no numbered pairs were found, accept pure sequential letters like "ABCDAB"
  if (map.size === 0) {
    const letters = cleaned.replace(/[^A-D]/g, '');
    if (letters.length > 0 && letters.length === cleaned.replace(/[\s,;|/-]/g, '').length) {
      for (let i = 0; i < letters.length; i++) {
        map.set(i + 1, letters.charCodeAt(i) - 65);
      }
    }
  }

  return map;
}

/**
 * Splits a single line or block into labeled options A, B, C, D.
 */
function extractOptionsFromBlock(text) {
  // Match option labels: "A.", "A)", "(A)", "*A." at start of line or after whitespace
  const optRegex = /(?:^|[\s\n])(\*)?(?:\(([A-D])\)|([A-D])[.)])(?:\s+|$)/gm;
  const matches = [];
  let m;

  while ((m = optRegex.exec(text)) !== null) {
    const letter = (m[2] || m[3]).toUpperCase();
    const isStarred = Boolean(m[1]);
    const tokenStart = m.index + (m[0].startsWith(' ') || m[0].startsWith('\n') || m[0].startsWith('\t') ? 1 : 0);
    const contentStart = optRegex.lastIndex;
    matches.push({ letter, isStarred, tokenStart, contentStart });
  }

  if (matches.length < 2) return null;

  // Prefer the last A that begins a valid A -> B sequence (avoids false positives inside the sentence)
  let bestSelected = null;
  const expectedOrder = ['A', 'B', 'C', 'D'];
  for (let start = 0; start < matches.length; start++) {
    if (matches[start].letter !== 'A') continue;
    const candidate = [matches[start]];
    for (let i = start + 1; i < matches.length && candidate.length < 4; i++) {
      if (matches[i].letter === expectedOrder[candidate.length]) {
        candidate.push(matches[i]);
      }
    }
    if (candidate.length >= 2 && (!bestSelected || candidate.length >= bestSelected.length)) {
      bestSelected = candidate;
    }
  }

  if (!bestSelected) return null;
  const selected = bestSelected;

  const stem = text.slice(0, selected[0].tokenStart).trim();
  const options = [];
  let correctIndex = null;

  for (let i = 0; i < selected.length; i++) {
    const cur = selected[i];
    const nextStart = i + 1 < selected.length ? selected[i + 1].tokenStart : text.length;
    let optText = text.slice(cur.contentStart, nextStart).replace(/\s+/g, ' ').trim();

    if (cur.isStarred || optText.startsWith('*')) {
      correctIndex = i;
      optText = optText.replace(/^\*\s*/, '');
    }
    options.push(optText);
  }

  return { stem, options, correctIndex };
}

/**
 * Extracts inline answer/explanation metadata at the end of a question block.
 */
function stripInlineMeta(blockText) {
  let text = blockText;
  let inlineCorrect = null;
  let explanation = '';

  const expMatch = text.match(/(?:^|\n)\s*(?:Giải thích|Explanation|Note|Ghi chú)\s*[:\-]\s*([\s\S]+)$/i);
  if (expMatch) {
    explanation = expMatch[1].replace(/\s+/g, ' ').trim();
    text = text.slice(0, expMatch.index).trim();
  }

  const ansMatch = text.match(/(?:^|\n|\s)(?:Đáp án|Answer|Key)\s*[:\-]?\s*([A-D])\b\.?/i);
  if (ansMatch) {
    inlineCorrect = ansMatch[1].toUpperCase().charCodeAt(0) - 65;
    text = text.slice(0, ansMatch.index).trim();
  }

  return { cleanText: text, inlineCorrect, explanation };
}

/**
 * Detects a Cloze passage (numbered blanks) OR a standard Reading Comprehension passage
 * preceding numbered questions.
 */
function detectPreamblePassage(preambleText) {
  if (!preambleText) return null;

  const blankNums = new Set();
  const blankRegex = /\((\d{1,2})\)\s*_{2,}|_{2,}\s*\((\d{1,2})\)|\((\d{1,2})\)\s*\.{3,}|\[(\d{1,2})\]/g;
  let m;
  while ((m = blankRegex.exec(preambleText)) !== null) {
    blankNums.add(Number(m[1] || m[2] || m[3] || m[4]));
  }

  const hasBlankInPara = /\(\d{1,2}\)\s*_{2,}|_{2,}\s*\(\d{1,2}\)|\(\d{1,2}\)\s*\.{3,}|\[\d{1,2}\]/;
  const paragraphs = preambleText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Case 1: Cloze passage with >= 2 numbered blanks
  if (blankNums.size >= 2) {
    const passageParagraphs = paragraphs.filter((p) => p.length > 60 || hasBlankInPara.test(p));
    return {
      kind: 'cloze',
      title: 'Đoạn văn Cloze',
      text: passageParagraphs.join('\n\n').trim() || preambleText.trim(),
    };
  }

  // Case 2: Standard Reading Comprehension passage (long prose without numbered blanks)
  const instructionNoise = /^(?:part\s+\d|section\s+\d|read\s+the\s+following|directions?\b|choose\s+the\s+best|đọc\s+đoạn\s+văn)/i;
  let title = '';
  const bodyParagraphs = [];

  for (const para of paragraphs) {
    if (instructionNoise.test(para) && para.length < 180) continue;
    if (!title && para.length < 95 && bodyParagraphs.length === 0 && !/[.?!]$/.test(para)) {
      title = para;
      continue;
    }
    bodyParagraphs.push(para);
  }

  const joined = bodyParagraphs.join('\n\n').trim();
  const wordCount = joined.split(/\s+/).filter(Boolean).length;
  if (wordCount >= 40) {
    return {
      kind: 'reading',
      title: title || 'Đoạn văn đọc hiểu',
      text: joined,
    };
  }

  return null;
}

/**
 * Main parser: converts extracted PDF or pasted exam text into structured questions.
 */
export function parseExamText(rawText) {
  const normalized = (rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .trim();

  if (!normalized) {
    return { questions: [], answerKeyCount: 0 };
  }

  // 1. Separate trailing Answer Key section if present
  let bodyText = normalized;
  const answerKeyMap = new Map();

  const keySectionRegex = /(?:^|\n)\s*(?:ANSWER\s*KEYS?|KEYS?|ANSWERS|ĐÁP\s*ÁN(?:\s*(?:THAM\s*KHẢO|CHÍNH\s*THỨC))?)\s*:?\s*(?:\n|$)/i;
  const keyMatch = normalized.match(keySectionRegex);
  if (keyMatch && keyMatch.index > normalized.length * 0.35) {
    const keySectionText = normalized.slice(keyMatch.index + keyMatch[0].length);
    const parsedKeys = parseQuickAnswerKey(keySectionText);
    if (parsedKeys.size >= 1) {
      for (const [k, v] of parsedKeys.entries()) {
        answerKeyMap.set(k, v);
      }
      bodyText = normalized.slice(0, keyMatch.index).trim();
    }
  }

  // 2. Locate numbered question anchors: "1.", "Câu 1:", "Question 1."
  const qAnchorRegex = /(?:^|\n)\s*(?:(?:Câu|Question|Q)\s*)?(\d{1,3})\s*[.):]\s+/gi;
  const anchors = [];
  let m;
  while ((m = qAnchorRegex.exec(bodyText)) !== null) {
    const num = Number(m[1]);
    // Guard against random years like "2021." at start of line
    if (num <= 0 || num > 200) continue;
    anchors.push({
      number: num,
      start: m.index,
      contentStart: qAnchorRegex.lastIndex,
    });
  }

  const questions = [];
  const preamble = anchors.length > 0 ? bodyText.slice(0, anchors[0].start).trim() : '';
  const detectedPassage = detectPreamblePassage(preamble);

  for (let i = 0; i < anchors.length; i++) {
    const cur = anchors[i];
    const end = i + 1 < anchors.length ? anchors[i + 1].start : bodyText.length;
    const rawBlock = bodyText.slice(cur.contentStart, end).trim();

    const { cleanText, inlineCorrect, explanation } = stripInlineMeta(rawBlock);
    const extracted = extractOptionsFromBlock(cleanText);
    if (!extracted || extracted.options.length < 2) continue;

    let sentence = extracted.stem.replace(/\s+/g, ' ').trim();
    const isCloze = Boolean(detectedPassage?.kind === 'cloze' && (!sentence || sentence.length < 18));
    const isReading = Boolean(detectedPassage?.kind === 'reading');

    if (isCloze) {
      sentence = `Chọn đáp án phù hợp cho chỗ trống (${cur.number}) trong đoạn văn.`;
    }

    let correctIndex = extracted.correctIndex;
    if (correctIndex === null && inlineCorrect !== null) {
      correctIndex = inlineCorrect;
    }
    if (correctIndex === null && answerKeyMap.has(cur.number)) {
      correctIndex = answerKeyMap.get(cur.number);
    }

    if (correctIndex !== null && (correctIndex < 0 || correctIndex >= extracted.options.length)) {
      correctIndex = null;
    }

    questions.push({
      id: generateId('q'),
      sourceId: String(cur.number),
      number: cur.number,
      sentence,
      options: extracted.options,
      correctIndex,
      explanation: explanation || '',
      ...(isCloze
        ? {
            kind: 'cloze',
            passage: detectedPassage.text,
            passageTitle: detectedPassage.title,
            passageId: 'p_1',
            blankNumber: cur.number,
          }
        : isReading
          ? {
              kind: 'reading',
              passage: detectedPassage.text,
              passageTitle: detectedPassage.title,
              passageId: 'p_1',
            }
          : { kind: 'fill' }),
    });
  }

  const answerKeyCount = questions.filter((q) => Number.isInteger(q.correctIndex)).length;
  return { questions, answerKeyCount };
}
