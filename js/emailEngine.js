/**
 * Email Writing Practice Engine
 * - Built-in B1 sample email templates
 * - Smart prefix/LCS cursor alignment for hints (+2, +5, +7 words, or to next sentence-ending period)
 * - Word-level LCS diff, percentage evaluation, Vietnamese feedback, and mistake extraction
 */

export const BUILTIN_EMAIL_TEMPLATES = [
  {
    id: 'email_b1_weekend_trip',
    title: 'Trả lời bạn về kế hoạch cuối tuần',
    to: 'alex@email.com',
    subject: 'Re: Weekend Trip to Da Lat',
    prompt: 'Viết email trả lời Alex để đồng ý tham gia chuyến đi cuối tuần, đề xuất giờ gặp mặt và hỏi cần chuẩn bị gì.',
    builtin: true,
    body: `Dear Alex,

Thank you so much for your email. I am really excited about our weekend trip to Da Lat.

I think we should meet at the bus station at 7 AM on Saturday morning. That way, we will have plenty of time to explore the city and try some local food. Could you please let me know if I need to bring a warm jacket or an umbrella?

I am looking forward to seeing you soon.

Best regards,
Minh`,
  },
  {
    id: 'email_b1_reschedule_meeting',
    title: 'Xin lỗi và đề nghị đổi lịch hẹn',
    to: 'ms.lan@university.edu.vn',
    subject: 'Request to Reschedule Our Meeting',
    prompt: 'Viết email gửi cô Lan xin lỗi vì không thể tham dự buổi gặp vào thứ Tư và đề nghị dời sang chiều thứ Năm.',
    builtin: true,
    body: `Dear Ms. Lan,

I am writing to apologize because I cannot attend our meeting this Wednesday afternoon. Unfortunately, I have an urgent family appointment at the same time.

Would it be possible to reschedule our meeting for Thursday afternoon at 2 PM instead? I have already finished the first draft of my report and will send it to you before we meet.

Thank you very much for your understanding.

Sincerely,
Khoa`,
  },
];

/**
 * Tokenizes text into word tokens while preserving original casing, punctuation, and whitespace.
 */
function tokenize(text) {
  const tokens = [];
  const regex = /\S+/g;
  let match;
  while ((match = regex.exec(text || '')) !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;
    const norm = raw
      .toLowerCase()
      .replace(/^[^a-z0-9']+|[^a-z0-9']+$/gi, '');
    tokens.push({ raw, norm: norm || raw.toLowerCase(), start, end });
  }
  return tokens;
}

/**
 * Computes word-level LCS alignment table between two token arrays.
 * For typical emails (50–350 words), O(M*N) takes < 2ms in JS.
 */
function buildLcsTable(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = 1; i <= m; i++) {
    const aNorm = a[i - 1].norm;
    for (let j = 1; j <= n; j++) {
      if (aNorm === b[j - 1].norm) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = dp[i - 1][j] >= dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
      }
    }
  }
  return dp;
}

/**
 * Backtracks LCS table into an ordered list of diff operations:
 *   { type: 'equal' | 'insert' | 'delete', userToken?, modelToken? }
 * Note: 'delete' = user wrote an extra/wrong word; 'insert' = user missed a model word.
 */
function computeWordDiff(userTokens, modelTokens) {
  const dp = buildLcsTable(userTokens, modelTokens);
  const ops = [];
  let i = userTokens.length;
  let j = modelTokens.length;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && userTokens[i - 1].norm === modelTokens[j - 1].norm) {
      ops.push({ type: 'equal', userToken: userTokens[i - 1], modelToken: modelTokens[j - 1], modelIdx: j - 1 });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      ops.push({ type: 'insert', modelToken: modelTokens[j - 1], modelIdx: j - 1 });
      j--;
    } else {
      ops.push({ type: 'delete', userToken: userTokens[i - 1] });
      i--;
    }
  }

  ops.reverse();
  return ops;
}

/**
 * Finds where the user currently is in the model email so hints continue
 * right from the word they are currently writing.
 */
function locateNextModelIndex(userText, modelTokens) {
  if (!modelTokens.length) return { nextIndex: 0, partialWord: '' };

  const trimmedEnd = (userText || '').trimEnd();
  if (!trimmedEnd) return { nextIndex: 0, partialWord: '' };

  const endsWithSpace = /\s$/.test(userText);
  const userTokens = tokenize(userText);
  if (!userTokens.length) return { nextIndex: 0, partialWord: '' };

  // Separate a potentially incomplete trailing word if the user hasn't typed a space yet
  let completedUserTokens = userTokens;
  let trailingPartial = '';
  if (!endsWithSpace) {
    trailingPartial = userTokens[userTokens.length - 1].norm;
    completedUserTokens = userTokens.slice(0, -1);
  }

  // Align completed user tokens against a reasonable prefix of model tokens
  const searchLimit = Math.min(modelTokens.length, completedUserTokens.length + 28);
  const modelPrefix = modelTokens.slice(0, searchLimit);
  const ops = computeWordDiff(completedUserTokens, modelPrefix);

  let lastMatchedModelIdx = -1;
  for (const op of ops) {
    if (op.type === 'equal') {
      lastMatchedModelIdx = op.modelIdx;
    }
  }

  // Estimate next position: right after last matched model token (or fallback to word count)
  let nextIndex = lastMatchedModelIdx >= 0 ? lastMatchedModelIdx + 1 : Math.min(completedUserTokens.length, modelTokens.length);

  // If the user typed a trailing token without space:
  if (trailingPartial && nextIndex < modelTokens.length) {
    const candidate = modelTokens[nextIndex].norm;
    if (candidate === trailingPartial) {
      // They already finished typing this exact word! Advance past it.
      nextIndex++;
      trailingPartial = '';
    } else if (candidate.startsWith(trailingPartial)) {
      // They are mid-word on the expected word! Keep nextIndex here and flag partialWord.
      return { nextIndex, partialWord: trailingPartial };
    } else {
      // Look 1-3 words ahead in case they skipped a small word
      for (let look = 1; look <= 3 && nextIndex + look < modelTokens.length; look++) {
        const ahead = modelTokens[nextIndex + look].norm;
        if (ahead === trailingPartial) {
          return { nextIndex: nextIndex + look + 1, partialWord: '' };
        }
        if (ahead.startsWith(trailingPartial)) {
          return { nextIndex: nextIndex + look, partialWord: trailingPartial };
        }
      }
    }
  }

  return { nextIndex: Math.min(nextIndex, modelTokens.length), partialWord: '' };
}

/**
 * Generates a contextual hint from the user's current writing position in the model email.
 * @param {string} userText
 * @param {string} modelText
 * @param {2 | 5 | 7 | 'sentence'} mode
 */
export function getEmailHint(userText, modelText, mode) {
  const modelTokens = tokenize(modelText);
  if (modelTokens.length === 0) {
    return { done: true, snippet: '', insertText: '', wordCount: 0, partialWord: '' };
  }

  const { nextIndex, partialWord } = locateNextModelIndex(userText, modelTokens);
  if (nextIndex >= modelTokens.length) {
    return { done: true, snippet: '', insertText: '', wordCount: 0, partialWord: '' };
  }

  let endIndex = nextIndex;
  if (mode === 'sentence') {
    // Advance until sentence-ending punctuation (., ?, !) or a paragraph break after a greeting/closing
    while (endIndex < modelTokens.length) {
      const tok = modelTokens[endIndex];
      const nextTok = modelTokens[endIndex + 1];
      endIndex++;
      if (/[.!?]["'”)]*$/.test(tok.raw)) {
        break;
      }
      // Also stop at a blank line break (e.g., after "Dear Alex," or "Best regards,")
      if (nextTok && /\n\s*\n/.test(modelText.slice(tok.end, nextTok.start))) {
        break;
      }
    }
  } else {
    const count = Number(mode) || 2;
    endIndex = Math.min(modelTokens.length, nextIndex + count);
  }

  const startOffset = modelTokens[nextIndex].start;
  const endOffset = modelTokens[endIndex - 1].end;
  const snippet = modelText.slice(startOffset, endOffset);

  // Build exact text to append cleanly if the user clicks "Chèn vào bài"
  let insertText = snippet;
  if (partialWord) {
    // Strip the already-typed prefix from the first word so insertion completes seamlessly
    const firstRaw = modelTokens[nextIndex].raw;
    if (firstRaw.toLowerCase().startsWith(partialWord)) {
      insertText = firstRaw.slice(partialWord.length) + snippet.slice(firstRaw.length);
    }
  } else if (userText && !/\s$/.test(userText)) {
    // Preserve paragraph breaks if model had one before nextIndex
    const prevEnd = nextIndex > 0 ? modelTokens[nextIndex - 1].end : 0;
    const between = modelText.slice(prevEnd, startOffset);
    const sep = /\n\s*\n/.test(between) ? '\n\n' : /\n/.test(between) ? '\n' : ' ';
    insertText = sep + snippet;
  }

  return {
    done: false,
    snippet,
    insertText,
    wordCount: endIndex - nextIndex,
    partialWord,
  };
}

/**
 * Extracts compact, human-readable mistake items from grouped diff operations.
 */
function extractMistakes(ops, modelText, modelTokens) {
  const mistakes = [];
  let i = 0;

  while (i < ops.length) {
    if (ops[i].type === 'equal') {
      i++;
      continue;
    }

    const deleted = [];
    const inserted = [];
    let firstModelIdx = null;
    let lastModelIdx = null;

    while (i < ops.length && ops[i].type !== 'equal') {
      if (ops[i].type === 'delete') {
        deleted.push(ops[i].userToken.raw);
      } else if (ops[i].type === 'insert') {
        inserted.push(ops[i].modelToken.raw);
        if (firstModelIdx === null) firstModelIdx = ops[i].modelIdx;
        lastModelIdx = ops[i].modelIdx;
      }
      i++;
    }

    // Limit very huge unattempted tails (> 15 missed words in one block) to a clean preview
    const wrongPhrase = deleted.join(' ').trim();
    const expectedFull = inserted.join(' ').trim();
    const expectedPhrase =
      inserted.length > 10 ? `${inserted.slice(0, 10).join(' ')}...` : expectedFull;

    // Build surrounding sentence context from model tokens
    let context = '';
    if (firstModelIdx !== null) {
      const ctxStart = Math.max(0, firstModelIdx - 4);
      const ctxEnd = Math.min(modelTokens.length - 1, (lastModelIdx ?? firstModelIdx) + 4);
      context = modelText.slice(modelTokens[ctxStart].start, modelTokens[ctxEnd].end).replace(/\s+/g, ' ').trim();
    }

    let kind = 'replace';
    if (wrongPhrase && !expectedPhrase) kind = 'extra';
    else if (!wrongPhrase && expectedPhrase) kind = 'missing';

    // Skip giant "missed the entire rest of email" chunks from polluting micro-mistakes
    if (kind === 'missing' && inserted.length > 18) {
      continue;
    }

    mistakes.push({
      kind, // 'replace' | 'missing' | 'extra'
      wrongText: wrongPhrase,
      expectedText: expectedPhrase,
      context,
    });
  }

  return mistakes;
}

/**
 * Evaluates user's written email against the model email.
 * Returns percentage score, stats, Vietnamese feedback, diff tokens, and extracted mistakes.
 */
export function evaluateEmail(userText, modelText, hintsUsed = 0) {
  const userTokens = tokenize(userText);
  const modelTokens = tokenize(modelText);

  if (modelTokens.length === 0) {
    return {
      percent: 0,
      matchedCount: 0,
      missingCount: 0,
      extraCount: 0,
      userWordCount: userTokens.length,
      modelWordCount: 0,
      hintsUsed,
      headline: 'Chưa có bài mẫu',
      comment: 'Vui lòng nhập nội dung bài email mẫu trước khi chấm điểm.',
      ops: [],
      mistakes: [],
    };
  }

  const ops = computeWordDiff(userTokens, modelTokens);
  let matchedCount = 0;
  let missingCount = 0;
  let extraCount = 0;

  for (const op of ops) {
    if (op.type === 'equal') matchedCount++;
    else if (op.type === 'insert') missingCount++;
    else if (op.type === 'delete') extraCount++;
  }

  // F1-style word similarity (balances recall against model + precision of user's words)
  const recall = matchedCount / modelTokens.length;
  const precision = userTokens.length > 0 ? matchedCount / userTokens.length : 0;
  const rawF1 = recall + precision > 0 ? (2 * recall * precision) / (recall + precision) : 0;
  const percent = Math.round(rawF1 * 100);

  const mistakes = extractMistakes(ops, modelText, modelTokens);

  let headline = 'Cần luyện thêm';
  let comment = '';

  if (userTokens.length === 0) {
    headline = 'Bạn chưa viết nội dung';
    comment = 'Hãy thử viết bài email của bạn vào khung trên (có thể bấm gợi ý +2 từ để bắt đầu).';
  } else if (percent >= 92) {
    headline = 'Xuất sắc!';
    comment =
      hintsUsed === 0
        ? 'Bạn viết gần như chính xác hoàn toàn so với bài mẫu mà không cần dùng gợi ý!'
        : `Bài viết rất chuẩn xác (${percent}%). Lần tới thử giảm số lần dùng gợi ý (${hintsUsed} lần) để nhớ sâu hơn nhé.`;
  } else if (percent >= 75) {
    headline = 'Làm rất tốt!';
    comment = `Bạn đã nắm vững khung câu và từ vựng chính (khớp ${matchedCount}/${modelTokens.length} từ). Xem lại các cụm màu đỏ/xanh bên dưới để hoàn thiện 100%.`;
  } else if (percent >= 50) {
    headline = 'Khá ổn — đang tiến bộ!';
    comment = `Bạn viết đúng được ${matchedCount} từ nhưng còn thiếu ${missingCount} từ hoặc nhầm ${extraCount} từ. Hãy xem danh sách lỗi tích lũy bên dưới rồi thử viết lại 1 lượt nữa.`;
  } else {
    headline = 'Cần ôn lại bài mẫu';
    comment = `Bài viết mới khớp ${percent}% so với mẫu (thiếu ${missingCount} từ). Bạn có thể dùng nút gợi ý "+5 từ" hoặc "Tới dấu chấm (.)" để luyện nhớ từng câu trước.`;
  }

  return {
    percent,
    matchedCount,
    missingCount,
    extraCount,
    userWordCount: userTokens.length,
    modelWordCount: modelTokens.length,
    hintsUsed,
    headline,
    comment,
    ops,
    mistakes,
  };
}
