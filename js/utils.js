/**
 * Utility helpers for rendering, escaping, and formatting.
 */

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Matches blank patterns such as _____, ___(1)___, (1)_____, ...., ……, [1]
 */
const BLANK_TOKEN_REGEX = /(?:_{2,}(?:\s*\(\d+\)\s*_{2,})?|\(\d+\)\s*_{2,}|_{2,}\s*\(\d+\)|\.{3,}|…{1,}|\[\s*\d*\s*\])/;

export function hasBlankMarker(sentence) {
  return BLANK_TOKEN_REGEX.test(sentence || '');
}

/**
 * Detects whether a passage contains numbered Cloze blanks like (1) ___, ___(1)___, [1]
 */
export function hasNumberedClozeBlanks(passage) {
  if (!passage) return false;
  return /(?:\(\d{1,2}\)\s*_{2,}|_{2,}\s*\(\d{1,2}\)|\(\d{1,2}\)\s*\.{3,}|\[\d{1,2}\])/.test(passage);
}

/**
 * Classifies a deck as 'sign', 'reading', 'cloze', or 'fill' based on its questions.
 */
export function detectDeckType(deck) {
  if (deck?.type) return deck.type;
  const questions = deck?.questions || [];
  if (questions.some((q) => q.kind === 'sign' || Boolean((q.image || '').trim()))) {
    return 'sign';
  }
  const withPassage = questions.filter((q) => Boolean((q.passage || '').trim()));
  if (withPassage.length === 0) return 'fill';
  const isCloze = withPassage.some((q) => q.kind === 'cloze' || hasNumberedClozeBlanks(q.passage));
  return isCloze ? 'cloze' : 'reading';
}

/**
 * Groups reading questions into contiguous/distinct passages for chunked practice.
 */
export function groupPassages(questions) {
  const groups = [];
  const keyMap = new Map();

  questions.forEach((q, idx) => {
    const passageText = (q.passage || '').trim();
    if (!passageText) return;
    const key = q.passageId || `${q.passageTitle || ''}::${passageText.slice(0, 120)}`;
    if (!keyMap.has(key)) {
      const group = {
        index: groups.length + 1,
        key,
        title: (q.passageTitle || '').trim() || `Đoạn văn ${groups.length + 1}`,
        passage: passageText,
        questions: [],
        startIdx: idx,
      };
      keyMap.set(key, group);
      groups.push(group);
    }
    keyMap.get(key).questions.push(q);
  });

  return groups;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'shall', 'should',
  'can', 'could', 'may', 'might', 'must', 'of', 'in', 'on', 'at', 'to', 'for',
  'with', 'by', 'from', 'about', 'into', 'as', 'that', 'this', 'these', 'those',
  'it', 'its', 'they', 'them', 'their', 'we', 'our', 'you', 'your', 'he', 'she',
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
  'not', 'no', 'nor', 'or', 'and', 'but', 'if', 'than', 'then', 'so', 'such',
  'according', 'passage', 'paragraph', 'author', 'writer', 'following', 'true',
  'false', 'mentioned', 'stated', 'main', 'purpose', 'topic', 'idea', 'best',
  'closest', 'meaning', 'word', 'phrase', 'refers', 'line', 'lines', 'all', 'most',
]);

function extractKeywords(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function splitParagraphs(passage) {
  return String(passage || '')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n{2,}|\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Finds the best evidence phrase/sentence inside a reading passage for a given question.
 * Priority:
 *  1) Explicit `question.hint` / `question.evidence` (exact substring match; supports `|` for multi-span)
 *  2) Quoted word/phrase in the question (e.g., `The word "scarce" in paragraph 1...`)
 *  3) Automatic keyword scoring across passage sentences (using question + correct option + paragraph hint)
 */
export function resolveEvidenceSnippets(question) {
  const passage = (question?.passage || '').trim();
  if (!passage) return [];

  // 1. Explicit hint from CSV or sample data
  const explicitHint = (question.hint || question.evidence || '').trim();
  if (explicitHint) {
    const parts = explicitHint
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts;
  }

  const qText = question.sentence || '';
  const paragraphs = splitParagraphs(passage);

  // Detect optional paragraph number reference (e.g., "paragraph 2", "đoạn 2")
  const paraNumMatch = qText.match(/(?:paragraph|đoạn)\s*(\d+)/i);
  const targetParaIdx = paraNumMatch ? Number(paraNumMatch[1]) - 1 : -1;

  // 2. Quoted target word/phrase inside the question (e.g., The word "scarce" / "it")
  const quoteMatch = qText.match(/["“']([^"”']{2,40})["”']/);
  if (quoteMatch) {
    const quoted = quoteMatch[1].trim();
    const searchParas =
      targetParaIdx >= 0 && targetParaIdx < paragraphs.length
        ? [paragraphs[targetParaIdx]]
        : paragraphs;

    for (const para of searchParas) {
      const sentences = para.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [para];
      const escapedQuoted = quoted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordRe = new RegExp(`\\b${escapedQuoted}\\b`, 'i');
      const hitIdx = sentences.findIndex((s) => wordRe.test(s));
      if (hitIdx >= 0) {
        // For pronoun reference ("refers to"), include the preceding sentence as context too
        if (/refers?\s+to/i.test(qText) && hitIdx > 0) {
          return [sentences[hitIdx - 1].trim(), sentences[hitIdx].trim()];
        }
        return [sentences[hitIdx].trim()];
      }
    }
  }

  // 3. Automatic keyword overlap scoring across sentences
  const qKeywords = new Set(extractKeywords(qText));
  const correctOpt =
    Number.isInteger(question.correctIndex) && question.options?.[question.correctIndex]
      ? question.options[question.correctIndex]
      : '';
  const ansKeywords = new Set(extractKeywords(correctOpt));

  let bestSentence = '';
  let bestScore = 0;

  paragraphs.forEach((para, pIdx) => {
    const sentences = para.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [para];
    const paraBoost = targetParaIdx === pIdx ? 2.5 : 0;

    for (const rawSent of sentences) {
      const sent = rawSent.trim();
      if (sent.length < 15) continue;
      const sentLower = sent.toLowerCase();
      let score = paraBoost;

      for (const kw of qKeywords) {
        if (sentLower.includes(kw)) score += 2;
      }
      for (const kw of ansKeywords) {
        if (sentLower.includes(kw)) score += 1.5;
      }

      if (score > bestScore) {
        bestScore = score;
        bestSentence = sent;
      }
    }
  });

  if (bestSentence && bestScore > 0) {
    return [bestSentence];
  }

  // Fallback: highlight target paragraph's first sentence or passage opening sentence
  const fallbackPara =
    targetParaIdx >= 0 && targetParaIdx < paragraphs.length ? paragraphs[targetParaIdx] : paragraphs[0];
  const firstSent = (fallbackPara?.match(/[^.!?]+[.!?]+/) || [fallbackPara || ''])[0].trim();
  return firstSent ? [firstSent] : [];
}

/**
 * Safely highlights matched snippet(s) inside a plain-text paragraph using <mark class="evidence-highlight">.
 */
function highlightSnippetsInParagraph(paragraph, snippets) {
  if (!snippets || snippets.length === 0) {
    return escapeHtml(paragraph);
  }

  const lowerPara = paragraph.toLowerCase();
  const ranges = [];

  for (const snippet of snippets) {
    const needle = snippet.trim();
    if (!needle) continue;
    const idx = lowerPara.indexOf(needle.toLowerCase());
    if (idx !== -1) {
      ranges.push([idx, idx + needle.length]);
    }
  }

  if (ranges.length === 0) {
    return escapeHtml(paragraph);
  }

  // Sort and merge overlapping ranges
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [ranges[0]];
  for (let i = 1; i < ranges.length; i++) {
    const prev = merged[merged.length - 1];
    if (ranges[i][0] <= prev[1]) {
      prev[1] = Math.max(prev[1], ranges[i][1]);
    } else {
      merged.push(ranges[i]);
    }
  }

  let html = '';
  let cursor = 0;
  for (const [start, end] of merged) {
    html += escapeHtml(paragraph.slice(cursor, start));
    html += `<mark class="evidence-highlight">${escapeHtml(paragraph.slice(start, end))}</mark>`;
    cursor = end;
  }
  html += escapeHtml(paragraph.slice(cursor));
  return html;
}

/**
 * Renders a normal Reading Comprehension passage cleanly into paragraphs,
 * optionally highlighting evidence snippets when Hint mode is active.
 */
export function renderReadingPassage(passage, highlightSnippets = []) {
  const paragraphs = splitParagraphs(passage);
  if (paragraphs.length === 0) return '';

  return paragraphs
    .map((p) => `<p class="reading-para">${highlightSnippetsInParagraph(p, highlightSnippets)}</p>`)
    .join('');
}

/**
 * Renders a Sign / Notice card (either an authentic extracted sign image or a styled sign plaque)
 * with optional highlighted hint clues.
 */
export function renderSignCard(question, highlightSnippets = []) {
  const imgSrc = (question?.image || '').trim();
  const signText = String(question?.passage || '').replace(/\\n/g, '\n').trim();
  const style = question?.signStyle || (imgSrc ? 'image' : 'peach');

  if (imgSrc) {
    const cleanSrc = imgSrc.startsWith('http') || imgSrc.startsWith('./') || imgSrc.startsWith('/') ? imgSrc : `./${imgSrc}`;
    const clueHtml =
      highlightSnippets.length > 0
        ? `<div class="sign-clue-callout"><span class="note-pill">Gợi ý từ khóa</span> <strong>${escapeHtml(highlightSnippets.join(' · '))}</strong></div>`
        : '';

    return `
      <div class="sign-visual-wrap">
        <img class="sign-image" src="${escapeHtml(cleanSrc)}" alt="${escapeHtml(signText || 'Biển báo tiếng Anh')}" />
        ${clueHtml}
      </div>
    `;
  }

  // Styled sign plaque matching the HUTECH PDF boxes (peach gradient or blue-bordered notice)
  const lines = signText.split('\n').map((l) => l.trim()).filter(Boolean);
  const bodyHtml = lines
    .map((line) => {
      if (line === '←') {
        return `<div class="sign-arrow" aria-hidden="true">←</div>`;
      }
      return `<div class="sign-line">${highlightSnippetsInParagraph(line, highlightSnippets)}</div>`;
    })
    .join('');

  const plaqueClass = style === 'notice' ? 'sign-plaque sign-plaque-notice' : 'sign-plaque sign-plaque-peach';
  return `
    <div class="sign-visual-wrap">
      <div class="${plaqueClass}">
        ${bodyHtml}
      </div>
    </div>
  `;
}

/**
 * Renders an English sentence with an interactive styled blank slot when a blank exists.
 * For regular Reading Comprehension questions (no blank marker), renders clean prose without appending a blank.
 */
export function renderSentenceWithBlank(sentence, { selectedText = null, stateClass = '', placeholder = '________' } = {}) {
  const safeSentence = sentence || '';
  const slotContent = selectedText ? escapeHtml(selectedText) : placeholder;
  const emptyClass = selectedText ? '' : 'empty';
  const slotHtml = `<span class="blank-slot ${emptyClass} ${stateClass}">${slotContent}</span>`;

  if (BLANK_TOKEN_REGEX.test(safeSentence)) {
    const match = safeSentence.match(BLANK_TOKEN_REGEX);
    const idx = match.index;
    const before = escapeHtml(safeSentence.slice(0, idx));
    const after = escapeHtml(safeSentence.slice(idx + match[0].length));
    return `${before}${slotHtml}${after}`;
  }

  return escapeHtml(safeSentence);
}

/**
 * Renders a Cloze reading passage highlighting the active blank number
 * and showing already-selected answers for other blanks.
 */
export function renderPassageWithBlanks(passage, activeBlankNum, blankValues = {}) {
  const paragraphs = splitParagraphs(passage);
  if (paragraphs.length === 0) return '';

  return paragraphs
    .map((para) => {
      const regex = /(?:\((\d+)\)\s*_{2,}|_{2,}\s*\((\d+)\)|\((\d+)\)\s*\.{3,}|\[(\d+)\]\s*_{0,})/g;
      let result = '';
      let lastIndex = 0;
      let match;

      while ((match = regex.exec(para)) !== null) {
        const num = Number(match[1] || match[2] || match[3] || match[4]);
        result += escapeHtml(para.slice(lastIndex, match.index));

        const entry = blankValues[num];
        const isActive = num === activeBlankNum;

        if (isActive) {
          const text = entry?.text ? `(${num}) ${escapeHtml(entry.text)}` : `(${num}) _____`;
          const emptyClass = entry?.text ? '' : 'empty';
          const stateClass = entry?.stateClass || '';
          result += `<span class="blank-slot is-active-blank ${emptyClass} ${stateClass}">${text}</span>`;
        } else if (entry?.text) {
          const stateClass = entry.stateClass || 'is-inactive';
          result += `<span class="blank-slot ${stateClass}">(${num}) ${escapeHtml(entry.text)}</span>`;
        } else {
          result += `<span class="blank-slot is-inactive">(${num}) ___</span>`;
        }

        lastIndex = regex.lastIndex;
      }

      result += escapeHtml(para.slice(lastIndex));
      return `<p class="reading-para">${result}</p>`;
    })
    .join('');
}
