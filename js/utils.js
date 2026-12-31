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
 * Renders an English sentence with an interactive styled blank slot.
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

  // Fallback if the sentence doesn't contain an explicit blank symbol
  if (selectedText) {
    return `${escapeHtml(safeSentence)} ${slotHtml}`;
  }
  return escapeHtml(safeSentence);
}

/**
 * Renders a Cloze reading passage highlighting the active blank number
 * and showing already-selected answers for other blanks.
 */
export function renderPassageWithBlanks(passage, activeBlankNum, blankValues = {}) {
  const regex = /(?:\((\d+)\)\s*_{2,}|_{2,}\s*\((\d+)\)|\((\d+)\)\s*\.{3,}|\[(\d+)\]\s*_{0,}|\((\d+)\))/g;
  let result = '';
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(passage)) !== null) {
    const num = Number(match[1] || match[2] || match[3] || match[4] || match[5]);
    result += escapeHtml(passage.slice(lastIndex, match.index));

    const entry = blankValues[num];
    const isActive = num === activeBlankNum;

    if (isActive) {
      const text = entry?.text ? escapeHtml(entry.text) : `(${num}) _____`;
      const emptyClass = entry?.text ? '' : 'empty';
      const stateClass = entry?.stateClass || '';
      result += `<span class="blank-slot ${emptyClass} ${stateClass}">${text}</span>`;
    } else if (entry?.text) {
      const stateClass = entry.stateClass || 'is-inactive';
      result += `<span class="blank-slot ${stateClass}">(${num}) ${escapeHtml(entry.text)}</span>`;
    } else {
      result += `<span class="blank-slot is-inactive">(${num}) ___</span>`;
    }

    lastIndex = regex.lastIndex;
  }

  result += escapeHtml(passage.slice(lastIndex));
  return result.replace(/\n+/g, '<br><br>');
}
