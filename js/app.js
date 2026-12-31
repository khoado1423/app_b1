/**
 * Blankly — Main Application Controller
 *
 * Modes:
 * - Learner Mode (default for friends opening the public link):
 *   Clean, read-only access to published decks + local profile & attempt history.
 * - Admin Mode (automatically enabled on localhost/127.0.0.1 or via ?admin=1):
 *   Full CSV/PDF upload, inline question editor, and CSV export tools.
 */

import {
  OPTION_LETTERS,
  detectDeckType,
  escapeHtml,
  formatDuration,
  generateId,
  groupPassages,
  hasNumberedClozeBlanks,
  renderPassageWithBlanks,
  renderReadingPassage,
  renderSentenceWithBlank,
  renderSignCard,
  resolveEvidenceSnippets,
} from './utils.js';
import {
  accumulateEmailMistakes,
  clearAttemptHistory,
  clearEmailMistakes,
  deleteDeck,
  deleteEmailTemplate,
  dismissEmailMistake,
  getActiveProfileName,
  getAllProfileNames,
  getAttemptHistory,
  getDeckById,
  getDecks,
  getEmailMistakes,
  getEmailTemplates,
  getSavedTheme,
  recordDeckAttempt,
  recordEmailAttempt,
  saveDeck,
  saveEmailTemplate,
  setActiveProfileName,
  setPublishedSharedDecks,
  setSavedTheme,
  updateQuestionKey,
} from './storage.js';
import { createSamplePdfBlob } from './sampleData.js';
import { extractTextFromFile, parseExamText, parseQuickAnswerKey } from './pdfParser.js';
import {
  createSampleCsvBlob,
  createSampleReadingCsvBlob,
  exportDeckToCsv,
  parseExamCsv,
} from './csvParser.js';
import { evaluateEmail, getEmailHint } from './emailEngine.js';
import { QuizSession } from './quizEngine.js';

const $ = (id) => document.getElementById(id);
const CHUNK_SIZE = 20;
const LARGE_DECK_THRESHOLD = 25;

const IS_ADMIN_ELIGIBLE =
  ['localhost', '127.0.0.1', ''].includes(window.location.hostname) ||
  new URLSearchParams(window.location.search).get('admin') === '1';

const state = {
  view: 'home', // 'home' | 'import' | 'quiz' | 'result' | 'email'
  adminMode: IS_ADMIN_ELIGIBLE,
  deckTypeFilter: 'all', // 'all' | 'fill' | 'reading'
  importDraft: null,
  importFilter: 'all', // 'all' | 'noted' | 'no-key'
  practiceModalDeckId: null,
  session: null,
  sessionScopeLabel: '',
  reviewFilter: 'all',
  passageState: 'normal', // 'normal' | 'expanded' | 'collapsed'
  readingFontSize: 15.5,
  lastRenderedPassageKey: null,
  revealedHints: new Set(), // questionIds where learner toggled Hint ON
  hiddenAutoHints: new Set(), // questionIds where learner explicitly turned auto-hint OFF after answering
  emailActiveTemplateId: null,
  emailEditingTemplateId: null,
  emailHintsUsed: 0,
  emailCurrentHint: null,
  emailStartedAt: null,
  emailMistakeFilter: 'all', // 'all' | 'repeat'
  toastTimer: null,
};

/* ==========================================================================
   Helpers: Toast, Theme, Downloads, Formatting
   ========================================================================== */

function showToast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    el.classList.add('hidden');
  }, 3000);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  $('iconMoon').classList.toggle('hidden', theme === 'dark');
  $('iconSun').classList.toggle('hidden', theme !== 'dark');
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#121210' : '#faf9f6');
  }
  setSavedTheme(theme);
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sanitizeFilename(name) {
  return (
    (name || 'blankly_deck')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_|_$/g, '') || 'blankly_deck'
  );
}

function formatDateTime(isoStr) {
  try {
    const d = new Date(isoStr);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

/* ==========================================================================
   Profile & Mode Chrome
   ========================================================================== */

function renderProfileBadge() {
  const name = getActiveProfileName();
  $('profileNameLabel').textContent = name;
  $('profileAvatar').textContent = name.charAt(0).toUpperCase();
}

function renderAdminChrome() {
  const toggleBtn = $('adminPreviewToggleBtn');
  if (IS_ADMIN_ELIGIBLE) {
    toggleBtn.classList.remove('hidden');
    toggleBtn.textContent = state.adminMode ? 'Quản trị · Xem như bạn bè' : 'Đang xem như bạn bè';
  } else {
    toggleBtn.classList.add('hidden');
  }

  $('adminUploadSection').classList.toggle('hidden', !state.adminMode);
  $('heroSubtitle').textContent = state.adminMode
    ? 'Tải lên file CSV hoặc PDF để chuẩn bị/chỉnh sửa bộ đề, xuất ra CSV rồi đưa vào thư mục data/ để chia sẻ cho bạn bè.'
    : 'Chọn một bộ đề bên dưới để bắt đầu làm bài ngay. Điểm số và lịch sử các lần luyện tập được lưu tự động trên thiết bị của bạn.';
}

function openProfileModal() {
  const current = getActiveProfileName();
  $('profileNameInput').value = current === 'Khách' ? '' : current;

  const profiles = getAllProfileNames();
  const wrap = $('savedProfilesWrap');
  if (profiles.length > 1) {
    wrap.classList.remove('hidden');
    $('savedProfilesList').innerHTML = profiles
      .map(
        (p) => `
          <button
            type="button"
            class="profile-chip-btn ${p === current ? 'active' : ''}"
            data-profile-pick="${escapeHtml(p)}"
          >${escapeHtml(p)}</button>
        `
      )
      .join('');
  } else {
    wrap.classList.add('hidden');
  }

  $('profileModal').classList.remove('hidden');
  $('profileNameInput').focus();
}

function closeProfileModal() {
  $('profileModal').classList.add('hidden');
}

/* ==========================================================================
   View Switching
   ========================================================================== */

function switchView(viewName) {
  state.view = viewName;
  const views = {
    home: $('viewHome'),
    import: $('viewImport'),
    quiz: $('viewQuiz'),
    result: $('viewResult'),
    email: $('viewEmail'),
  };

  Object.entries(views).forEach(([name, el]) => {
    el.classList.toggle('hidden', name !== viewName);
  });

  const isEmailTab = viewName === 'email';
  $('tabPracticeBtn').classList.toggle('active', !isEmailTab);
  $('tabPracticeBtn').setAttribute('aria-selected', String(!isEmailTab));
  $('tabEmailBtn').classList.toggle('active', isEmailTab);
  $('tabEmailBtn').setAttribute('aria-selected', String(isEmailTab));

  $('navHomeBtn').classList.toggle('hidden', viewName === 'home' || viewName === 'email');
  const mainEl = document.querySelector('.main-container');
  if (mainEl && viewName !== 'quiz') {
    mainEl.classList.remove('wide-reading');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ==========================================================================
   VIEW 1: HOME / LIBRARY & ATTEMPT HISTORY
   ========================================================================== */

function renderHome() {
  renderProfileBadge();
  renderAdminChrome();

  const allDecks = getDecks({ adminMode: state.adminMode });
  const hasFill = allDecks.some((d) => detectDeckType(d) === 'fill');
  const hasReading = allDecks.some((d) => {
    const t = detectDeckType(d);
    return t === 'reading' || t === 'cloze' || t === 'sign';
  });

  // Show category filter tabs only when both Fill-in-blank and Reading decks exist
  const filtersEl = $('deckTypeFilters');
  if (hasFill && hasReading) {
    filtersEl.classList.remove('hidden');
    $('deckFilterAllBtn').classList.toggle('active', state.deckTypeFilter === 'all');
    $('deckFilterFillBtn').classList.toggle('active', state.deckTypeFilter === 'fill');
    $('deckFilterReadingBtn').classList.toggle('active', state.deckTypeFilter === 'reading');
  } else {
    filtersEl.classList.add('hidden');
    state.deckTypeFilter = 'all';
  }

  const decks = allDecks.filter((deck) => {
    if (state.deckTypeFilter === 'all') return true;
    const t = detectDeckType(deck);
    if (state.deckTypeFilter === 'reading') return t === 'reading' || t === 'cloze' || t === 'sign';
    return t === 'fill';
  });

  $('deckCountBadge').textContent = `${decks.length} bộ đề`;
  const listEl = $('deckList');

  if (decks.length === 0) {
    listEl.innerHTML = `<div class="empty-state">Chưa có bộ đề nào trong mục này.</div>`;
  } else {
    listEl.innerHTML = decks
      .map((deck) => {
        const qCount = deck.questions?.length || 0;
        const best = deck.stats?.bestPercent;
        const attempts = deck.stats?.attempts || 0;
        const deckType = detectDeckType(deck);
        const passages = deckType === 'reading' || deckType === 'cloze' ? groupPassages(deck.questions || []) : [];

        const typeBadge =
          deckType === 'sign'
            ? `<span class="chip chip-accent">Đọc hiểu · Biển báo</span>`
            : deckType === 'reading'
              ? `<span class="chip chip-accent">Đọc hiểu${passages.length > 1 ? ` · ${passages.length} đoạn` : ''}</span>`
              : deckType === 'cloze'
                ? `<span class="chip chip-accent">Đoạn văn Cloze${passages.length > 1 ? ` · ${passages.length} bài` : ''}</span>`
                : `<span class="chip">Điền từ</span>`;

        const adminActions = state.adminMode
          ? `
            <button class="btn btn-ghost btn-sm" type="button" data-action="edit" data-id="${escapeHtml(deck.id)}">
              Sửa
            </button>
            <button class="btn btn-ghost btn-sm" type="button" data-action="export" data-id="${escapeHtml(deck.id)}" title="Xuất bộ đề ra file CSV">
              CSV
            </button>
            ${
              !deck.builtin && !deck.published
                ? `<button class="btn btn-ghost btn-sm" type="button" data-action="delete" data-id="${escapeHtml(deck.id)}">Xóa</button>`
                : ''
            }
          `
          : attempts > 0
            ? `<span class="muted-count">Đã làm ${attempts} lần</span>`
            : `<span class="muted-count">Sẵn sàng luyện tập</span>`;

        return `
          <article class="deck-card" data-deck-id="${escapeHtml(deck.id)}">
            <div class="deck-card-top">
              <div>
                <h3 class="deck-title">${escapeHtml(deck.title)}</h3>
                <p class="deck-desc">${escapeHtml(deck.description || `${qCount} câu hỏi trắc nghiệm`)}</p>
              </div>
            </div>

            <div class="deck-badges">
              ${typeBadge}
              <span class="chip">${qCount} câu</span>
              ${best !== null && best !== undefined ? `<span class="chip chip-green">Cao nhất: ${best}%</span>` : ''}
              ${state.adminMode && deck.source ? `<span class="chip">${escapeHtml(deck.source)}</span>` : ''}
            </div>

            <div class="deck-card-footer">
              <div class="deck-actions-left">
                ${adminActions}
              </div>
              <button class="btn btn-primary btn-sm" type="button" data-action="start" data-id="${escapeHtml(deck.id)}">
                Luyện tập →
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  renderAttemptHistory();
}

function renderAttemptHistory() {
  const history = getAttemptHistory();
  const section = $('historySection');
  const listEl = $('historyList');

  if (history.length === 0) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  listEl.innerHTML = history
    .slice(0, 10)
    .map((item) => {
      const percentColor =
        item.gradedCount === 0
          ? ''
          : item.percent >= 70
            ? 'text-green'
            : item.percent < 50
              ? 'text-red'
              : '';
      const scoreText = item.gradedCount > 0 ? `${item.correct}/${item.gradedCount} đúng` : `${item.total} câu`;
      const percentText = item.gradedCount > 0 ? `${item.percent}%` : '—';

      return `
        <div class="history-row">
          <div class="history-main">
            <span class="history-title">${escapeHtml(item.deckTitle)}</span>
            <span class="history-meta">
              ${escapeHtml(item.scopeLabel)} · ${formatDuration(item.durationMs)} · ${formatDateTime(item.finishedAt)}
            </span>
          </div>
          <div class="history-score">
            <span class="history-percent ${percentColor}">${percentText}</span>
            <span class="history-fraction">${scoreText}</span>
          </div>
        </div>
      `;
    })
    .join('');
}

async function handleFileUpload(file) {
  if (!state.adminMode || !file) return;
  const isCsv = file.type === 'text/csv' || /\.csv$/i.test(file.name);
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const isTxt = file.type === 'text/plain' || /\.txt$/i.test(file.name);

  if (!isCsv && !isPdf && !isTxt) {
    showToast('Vui lòng chọn file định dạng .CSV, .PDF hoặc .TXT');
    return;
  }

  const spinner = $('uploadSpinner');
  const statusText = $('uploadStatusText');
  spinner.classList.remove('hidden');
  statusText.textContent = isCsv ? 'Đang đọc file CSV...' : 'Đang đọc nội dung file...';

  try {
    const cleanTitle = file.name.replace(/\.(csv|pdf|txt)$/i, '').replace(/[_-]+/g, ' ').trim();

    if (isCsv) {
      const rawText = await file.text();
      const parsed = parseExamCsv(rawText);

      openImportReview({
        title: cleanTitle || 'Bộ đề CSV mới',
        source: 'CSV',
        rawText,
        questions: parsed.questions,
        editingDeckId: null,
      });

      const noteMsg = parsed.notedCount > 0 ? ` (${parsed.notedCount} câu có ghi chú)` : '';
      showToast(`Đã nạp chuẩn ${parsed.questions.length} câu hỏi từ CSV${noteMsg}.`);
      return;
    }

    const rawText = await extractTextFromFile(file, (msg) => {
      statusText.textContent = msg;
    });
    const parsed = parseExamText(rawText);

    openImportReview({
      title: cleanTitle || 'Bộ đề PDF mới',
      source: isPdf ? 'PDF' : 'TXT',
      rawText,
      questions: parsed.questions,
      editingDeckId: null,
    });

    if (parsed.questions.length === 0) {
      showToast('Không tách được câu tự động — bạn có thể xem/chỉnh văn bản gốc.');
      $('rawTextPanel').classList.remove('hidden');
    } else {
      showToast(`Đã nhận diện ${parsed.questions.length} câu hỏi từ file.`);
    }
  } catch (err) {
    showToast(err.message || 'Không thể đọc file đã chọn.');
  } finally {
    spinner.classList.add('hidden');
    $('pdfFileInput').value = '';
  }
}

/* ==========================================================================
   PRACTICE SETUP MODAL (Chunking & Shuffling for large CSV/PDF decks)
   ========================================================================== */

function openPracticeModal(deck) {
  state.practiceModalDeckId = deck.id;
  const total = deck.questions.length;
  const deckType = detectDeckType(deck);
  const passages = deckType === 'reading' || deckType === 'cloze' ? groupPassages(deck.questions) : [];

  $('practiceModalTitle').textContent = deck.title;
  const scopeSelect = $('practiceScopeSelect');
  const options = [];

  if (passages.length >= 2) {
    $('practiceModalSubtitle').textContent = `Bộ đề đọc hiểu gồm ${passages.length} đoạn văn (${total} câu). Bạn có thể làm từng đoạn văn riêng hoặc làm trọn bộ.`;
    options.push(`<option value="all">Toàn bộ (${passages.length} đoạn văn · ${total} câu)</option>`);
    passages.forEach((p, idx) => {
      options.push(`<option value="passage:${idx}">${escapeHtml(p.title)} (${p.questions.length} câu)</option>`);
    });
    scopeSelect.innerHTML = options.join('');
    scopeSelect.value = 'all';
    $('practiceShuffleCheck').closest('.checkbox-row').classList.add('hidden');
  } else {
    $('practiceModalSubtitle').textContent = `Bộ đề có ${total} câu hỏi. Bạn có thể làm trọn bộ hoặc chia thành từng chặng ngắn để học hiệu quả hơn.`;
    options.push(`<option value="all">Toàn bộ (${total} câu)</option>`);
    for (let start = 0; start < total; start += CHUNK_SIZE) {
      const end = Math.min(total, start + CHUNK_SIZE);
      const firstQ = deck.questions[start];
      const lastQ = deck.questions[end - 1];
      const idRange =
        firstQ?.sourceId && lastQ?.sourceId && (firstQ.sourceId !== String(start + 1) || lastQ.sourceId !== String(end))
          ? ` · ID ${firstQ.sourceId}–${lastQ.sourceId}`
          : '';
      options.push(
        `<option value="chunk:${start}:${end}">Chặng ${Math.floor(start / CHUNK_SIZE) + 1}: Câu ${start + 1}–${end}${idRange}</option>`
      );
    }
    if (total > 15) options.push(`<option value="random:15">Ngẫu nhiên 15 câu</option>`);
    if (total > 20) options.push(`<option value="random:20">Ngẫu nhiên 20 câu</option>`);
    if (total > 30) options.push(`<option value="random:30">Ngẫu nhiên 30 câu</option>`);

    scopeSelect.innerHTML = options.join('');
    scopeSelect.value = total > 30 ? `chunk:0:${Math.min(total, CHUNK_SIZE)}` : 'all';
    $('practiceShuffleCheck').closest('.checkbox-row').classList.remove('hidden');
  }

  $('practiceModeSelect').value = 'instant';
  $('practiceShuffleCheck').checked = false;
  $('practiceModal').classList.remove('hidden');
}

function closePracticeModal() {
  state.practiceModalDeckId = null;
  $('practiceModal').classList.add('hidden');
}

/* ==========================================================================
   VIEW 2: ADMIN IMPORT REVIEW & EDITOR
   ========================================================================== */

function openImportReview({ title, source, rawText = '', questions = [], editingDeckId = null }) {
  state.importDraft = {
    title,
    source,
    rawText,
    questions: structuredClone(questions),
    editingDeckId,
  };
  state.importFilter = 'all';

  $('importDeckTitle').value = title;
  $('rawPdfText').value = rawText;
  $('quickKeyInput').value = '';
  $('quickKeyPanel').classList.add('hidden');
  $('rawTextPanel').classList.add('hidden');

  renderImportPreview();
  switchView('import');
}

function updateImportStats() {
  const questions = state.importDraft?.questions || [];
  const keyed = questions.filter((q) => Number.isInteger(q.correctIndex)).length;
  const noted = questions.filter((q) => Boolean((q.note || '').trim())).length;
  const missingKey = questions.length - keyed;

  $('importTotalCount').textContent = `${questions.length} câu hỏi`;
  $('importKeyCount').textContent = `${keyed} / ${questions.length} có sẵn đáp án`;

  const noteStat = $('importNoteStat');
  if (noted > 0) {
    noteStat.classList.remove('hidden');
    $('importNoteCount').textContent = `${noted} có ghi chú`;
  } else {
    noteStat.classList.add('hidden');
  }

  const filterBar = $('importFilterBar');
  const showFilters = questions.length > 0 && (noted > 0 || missingKey > 0);
  filterBar.classList.toggle('hidden', !showFilters);

  $('importFilterAllBtn').textContent = `Tất cả (${questions.length})`;
  $('importFilterNotedBtn').textContent = `Có ghi chú (${noted})`;
  $('importFilterNoKeyBtn').textContent = `Thiếu đáp án (${missingKey})`;

  $('importFilterAllBtn').classList.toggle('active', state.importFilter === 'all');
  $('importFilterNotedBtn').classList.toggle('active', state.importFilter === 'noted');
  $('importFilterNoKeyBtn').classList.toggle('active', state.importFilter === 'no-key');
}

function renderImportPreview() {
  const questions = state.importDraft?.questions || [];
  updateImportStats();
  const container = $('importPreviewList');

  if (questions.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        Chưa có câu hỏi nào được tách. Nhấn <strong>"Xem văn bản gốc"</strong> để kiểm tra định dạng, hoặc nhấn <strong>"+ Thêm câu hỏi"</strong>.
      </div>
    `;
    return;
  }

  const visible = questions
    .map((q, qIdx) => ({ q, qIdx }))
    .filter(({ q }) => {
      if (state.importFilter === 'noted') return Boolean((q.note || '').trim());
      if (state.importFilter === 'no-key') return !Number.isInteger(q.correctIndex);
      return true;
    });

  if (visible.length === 0) {
    container.innerHTML = `<div class="empty-state">Không có câu hỏi nào khớp bộ lọc này.</div>`;
    return;
  }

  container.innerHTML = visible
    .map(({ q, qIdx }) => {
      const optionsHtml = q.options
        .map((opt, optIdx) => {
          const letter = OPTION_LETTERS[optIdx] || '?';
          const isCorrect = q.correctIndex === optIdx;
          return `
            <div class="preview-option-row">
              <button
                type="button"
                class="key-toggle ${isCorrect ? 'is-correct' : ''}"
                title="Chọn ${letter} làm đáp án đúng"
                data-action="set-correct"
                data-qidx="${qIdx}"
                data-optidx="${optIdx}"
              >${letter}</button>
              <input
                type="text"
                class="preview-option-input"
                value="${escapeHtml(opt)}"
                data-field="option"
                data-qidx="${qIdx}"
                data-optidx="${optIdx}"
                placeholder="Đáp án ${letter}"
              />
            </div>
          `;
        })
        .join('');

      const hasNote = Boolean((q.note || '').trim());
      const sourceLabel = q.sourceId && String(q.sourceId) !== String(qIdx + 1) ? ` · #${escapeHtml(q.sourceId)}` : '';
      const noteValue = q.note || q.explanation || '';

      return `
        <div class="preview-item ${hasNote ? 'has-note' : ''}" data-qidx="${qIdx}">
          <div class="preview-item-header">
            <span class="preview-item-title">
              Câu ${qIdx + 1}${sourceLabel} ${q.passage ? `· ${escapeHtml(q.passageTitle || 'Đọc hiểu')}` : ''}
              ${hasNote ? `<span class="note-pill">Ghi chú</span>` : ''}
            </span>
            <button type="button" class="text-btn" data-action="remove-question" data-qidx="${qIdx}">
              Xóa câu
            </button>
          </div>
          <input
            type="text"
            class="preview-sentence-input"
            value="${escapeHtml(q.sentence)}"
            data-field="sentence"
            data-qidx="${qIdx}"
            placeholder="Nhập câu có chỗ trống (VD: She _____ to school every day.)"
          />
          <div class="preview-options-grid">
            ${optionsHtml}
          </div>
          ${
            q.passage
              ? `<input
                  type="text"
                  class="preview-note-input"
                  value="${escapeHtml(q.hint || q.evidence || '')}"
                  data-field="hint"
                  data-qidx="${qIdx}"
                  placeholder="Gợi ý dẫn chứng tô đậm trên đoạn văn (trích nguyên văn từ bài đọc, tùy chọn)"
                />`
              : ''
          }
          <input
            type="text"
            class="preview-note-input"
            value="${escapeHtml(noteValue)}"
            data-field="note"
            data-qidx="${qIdx}"
            placeholder="Ghi chú / giải thích (tùy chọn)"
          />
        </div>
      `;
    })
    .join('');
}

function buildDeckFromDraft() {
  if (!state.importDraft) return null;
  const title = $('importDeckTitle').value.trim() || 'Bộ đề không tên';
  const validQuestions = state.importDraft.questions
    .map((q, idx) => ({
      ...q,
      id: q.id || generateId('q'),
      sourceId: q.sourceId || String(q.number || idx + 1),
      number: q.number || idx + 1,
      sentence: (q.sentence || '').trim(),
      options: q.options.map((o) => (o || '').trim()),
      note: (q.note || '').trim(),
      explanation: (q.explanation || q.note || '').trim(),
      ...(q.hint ? { hint: q.hint.trim() } : {}),
    }))
    .filter((q) => q.sentence && q.options.some(Boolean));

  if (validQuestions.length === 0) {
    showToast('Cần ít nhất 1 câu hỏi hợp lệ.');
    return null;
  }

  const existing = state.importDraft.editingDeckId
    ? getDeckById(state.importDraft.editingDeckId, { adminMode: true })
    : null;
  return {
    id: existing?.id || generateId('deck'),
    title,
    description: `${validQuestions.length} câu hỏi điền từ trắc nghiệm`,
    source: existing?.source || state.importDraft.source || 'PDF',
    builtin: Boolean(existing?.builtin),
    questions: validQuestions,
  };
}

function persistImportDraft() {
  const deck = buildDeckFromDraft();
  if (!deck) return null;
  saveDeck(deck);
  return deck;
}

/* ==========================================================================
   VIEW 3: QUIZ WORKSPACE
   ========================================================================== */

function startQuiz(deck, { mode = 'instant', subsetQuestions = null, scopeLabel = '' } = {}) {
  if (!deck || !deck.questions?.length) {
    showToast('Bộ đề này chưa có câu hỏi.');
    return;
  }

  state.session = new QuizSession(deck, { mode, subsetQuestions });
  state.sessionScopeLabel = scopeLabel || `${state.session.total} câu`;
  state.passageState = 'normal';
  state.lastRenderedPassageKey = null;
  state.revealedHints = new Set();
  state.hiddenAutoHints = new Set();
  switchView('quiz');
  renderQuiz();
}

function isHintShowingForQuestion(q, showFeedback) {
  if (!q) return false;
  if (state.revealedHints.has(q.id)) return true;
  if (showFeedback && !state.hiddenAutoHints.has(q.id)) return true;
  return false;
}

function scrollPassageToHighlight(selector = 'mark.evidence-highlight') {
  const bodyEl = $('passageBody');
  const target = bodyEl.querySelector(selector);
  if (!target) return;

  const targetRect = target.getBoundingClientRect();
  const bodyRect = bodyEl.getBoundingClientRect();
  const relativeTop = targetRect.top - bodyRect.top + bodyEl.scrollTop;
  const targetScroll = Math.max(0, relativeTop - bodyEl.clientHeight * 0.38);
  bodyEl.scrollTo({ top: targetScroll, behavior: 'smooth' });
}

function applyPassageVisualState() {
  const body = $('passageBody');
  const toggleBtn = $('togglePassageBtn');
  body.style.setProperty('--reading-font-size', `${state.readingFontSize}px`);
  body.classList.toggle('expanded', state.passageState === 'expanded');
  body.classList.toggle('collapsed', state.passageState === 'collapsed');

  if (state.passageState === 'collapsed') {
    toggleBtn.textContent = 'Hiện đoạn văn';
  } else if (state.passageState === 'expanded') {
    toggleBtn.textContent = 'Thu gọn';
  } else {
    toggleBtn.textContent = 'Mở toàn văn';
  }
}

function renderQuiz() {
  const session = state.session;
  if (!session) return;

  const q = session.currentQuestion;
  const idx = session.currentIndex;
  const status = session.getQuestionStatus(q);
  const showFeedback = session.mode === 'instant' && status.answered;

  $('quizDeckName').textContent = session.deck.title;
  $('quizCounter').textContent = `Câu ${idx + 1} / ${session.total}`;
  $('quizModeBadge').textContent = session.mode === 'instant' ? 'Chế độ: Xem đáp án ngay' : 'Chế độ: Kiểm tra';
  $('quizProgressFill').style.width = `${((idx + 1) / session.total) * 100}%`;

  // Reading Comprehension, Cloze Passage, OR Sign / Notice Card Pane
  const isSign = q.kind === 'sign' || Boolean((q.image || '').trim());
  const hasPassage = isSign || Boolean((q.passage || '').trim());
  const isCloze = !isSign && hasPassage && (q.kind === 'cloze' || hasNumberedClozeBlanks(q.passage));

  if (isCloze && q.blankNumber) {
    const labelSuffix = q.sourceId ? ` · ${q.sourceId}` : '';
    $('questionNumberLabel').textContent = `Chỗ trống (${q.blankNumber})${labelSuffix}`;
  } else {
    const sourceSuffix = q.sourceId && String(q.sourceId) !== String(idx + 1) ? ` · #${q.sourceId}` : '';
    $('questionNumberLabel').textContent = `Câu ${idx + 1}${sourceSuffix}`;
  }

  const statusTag = $('questionStatusTag');
  statusTag.className = 'status-tag hidden';
  if (showFeedback) {
    if (!status.hasKey) {
      statusTag.textContent = 'Chưa có đáp án gốc';
      statusTag.className = 'status-tag neutral';
    } else if (status.isCorrect) {
      statusTag.textContent = 'Chính xác';
      statusTag.className = 'status-tag correct';
    } else {
      statusTag.textContent = 'Chưa đúng';
      statusTag.className = 'status-tag wrong';
    }
  }
  const isReading = hasPassage && !isCloze;
  const hasClozeHint = isCloze && Boolean((q.hint || '').trim());
  const canShowHint = isReading || hasClozeHint;
  const hintActive = canShowHint && isHintShowingForQuestion(q, showFeedback);

  const hintBtn = $('toggleHintBtn');
  if (canShowHint) {
    hintBtn.classList.remove('hidden');
    hintBtn.classList.toggle('active', hintActive);
    $('toggleHintText').textContent = hintActive
      ? 'Đang hiện gợi ý'
      : isSign
        ? 'Gợi ý biển báo'
        : isCloze
          ? 'Gợi ý ngữ pháp'
          : 'Gợi ý đoạn văn';
  } else {
    hintBtn.classList.add('hidden');
  }

  // Cloze grammar hint strip right below question prompt
  const clozeHintBanner = $('clozeHintBanner');
  if (hasClozeHint && hintActive) {
    $('clozeHintText').textContent = q.hint;
    clozeHintBanner.classList.remove('hidden');
  } else {
    clozeHintBanner.classList.add('hidden');
  }

  const workspaceEl = $('quizWorkspace');
  const mainEl = document.querySelector('.main-container');
  const passageCard = $('passageCard');

  workspaceEl.classList.toggle('has-passage', hasPassage);
  passageCard.classList.toggle('is-sign-card', isSign);
  if (mainEl) mainEl.classList.toggle('wide-reading', hasPassage);

  if (hasPassage) {
    passageCard.classList.remove('hidden');
    const passageGroups = isSign ? [] : groupPassages(session.questions);
    const currentKey = isSign
      ? `sign_${q.id}`
      : q.passageId || `${q.passageTitle || ''}::${(q.passage || '').slice(0, 120)}`;
    const groupIdx = passageGroups.findIndex((g) => g.key === currentKey);
    const switchedPassage = state.lastRenderedPassageKey !== currentKey;

    $('passageBadge').textContent = isSign
      ? `Biển báo · Câu #${q.sourceId || idx + 1}`
      : isCloze
        ? passageGroups.length > 1 && groupIdx >= 0
          ? `Đoạn văn Cloze · Bài ${groupIdx + 1} / ${passageGroups.length}`
          : 'Đoạn văn Cloze'
        : passageGroups.length > 1 && groupIdx >= 0
          ? `Đoạn văn ${groupIdx + 1} / ${passageGroups.length}`
          : 'Đoạn văn đọc hiểu';

    const titleEl = $('passageTitle');
    if (!isSign && q.passageTitle && q.passageTitle !== 'Đoạn văn đọc hiểu' && q.passageTitle !== 'Đoạn văn Cloze') {
      titleEl.textContent = q.passageTitle;
      titleEl.classList.remove('hidden');
    } else {
      titleEl.classList.add('hidden');
    }

    const bodyEl = $('passageBody');
    if (isSign) {
      const snippets = hintActive ? resolveEvidenceSnippets(q) : [];
      bodyEl.innerHTML = renderSignCard(q, snippets);
    } else if (isCloze) {
      const prevScroll = bodyEl.scrollTop;
      const blankValues = {};
      for (const item of session.questions) {
        if (!item.blankNumber) continue;
        const itemKey = item.passageId || `${item.passageTitle || ''}::${(item.passage || '').slice(0, 120)}`;
        if (itemKey !== currentKey) continue;
        const itemStatus = session.getQuestionStatus(item);
        if (itemStatus.answered) {
          const chosenText = item.options[itemStatus.selected];
          let cls = '';
          if (session.mode === 'instant' && itemStatus.hasKey) {
            cls = itemStatus.isCorrect ? 'is-correct' : 'is-wrong';
          }
          blankValues[item.blankNumber] = { text: chosenText, stateClass: cls };
        }
      }
      bodyEl.innerHTML = renderPassageWithBlanks(q.passage, q.blankNumber, blankValues);
      if (switchedPassage) {
        bodyEl.scrollTop = 0;
      } else {
        bodyEl.scrollTop = prevScroll;
      }
    } else {
      const prevScroll = bodyEl.scrollTop;
      const snippets = hintActive ? resolveEvidenceSnippets(q) : [];
      bodyEl.innerHTML = renderReadingPassage(q.passage, snippets);
      if (switchedPassage) {
        bodyEl.scrollTop = 0;
      } else {
        bodyEl.scrollTop = prevScroll;
      }
    }

    // Hide expand/collapse toggle on sign cards since signs are compact
    $('togglePassageBtn').classList.toggle('hidden', isSign);
    $('passageFontDecBtn').classList.toggle('hidden', isSign && Boolean(q.image));
    $('passageFontIncBtn').classList.toggle('hidden', isSign && Boolean(q.image));

    state.lastRenderedPassageKey = currentKey;
    applyPassageVisualState();
    if (isCloze) {
      requestAnimationFrame(() => scrollPassageToHighlight('.blank-slot.is-active-blank'));
    } else if (hintActive && !isSign) {
      requestAnimationFrame(() => scrollPassageToHighlight('mark.evidence-highlight'));
    }
  } else {
    passageCard.classList.add('hidden');
    state.lastRenderedPassageKey = null;
  }

  // Question Sentence / Blank Slot
  let blankStateClass = '';
  const blankSelectedText = status.answered ? q.options[status.selected] : null;
  if (showFeedback && status.hasKey) {
    blankStateClass = status.isCorrect ? 'is-correct' : 'is-wrong';
  }
  $('questionSentence').innerHTML = renderSentenceWithBlank(q.sentence, {
    selectedText: blankSelectedText,
    stateClass: blankStateClass,
  });

  // Use single-column options when options are long (common in Reading Comprehension)
  const hasLongOptions = hasPassage && q.options.some((o) => (o || '').length > 26);
  const optionsGrid = $('optionsGrid');
  optionsGrid.classList.toggle('single-col', hasLongOptions);

  const isLocked = session.mode === 'instant' && status.answered && status.hasKey;
  optionsGrid.innerHTML = q.options
    .map((opt, optIdx) => {
      const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);
      const classes = ['option-btn'];

      if (showFeedback && status.hasKey) {
        if (optIdx === q.correctIndex) {
          classes.push('correct');
        } else if (optIdx === status.selected) {
          classes.push('wrong');
        }
      } else if (optIdx === status.selected) {
        classes.push('selected');
      }

      return `
        <button
          type="button"
          class="${classes.join(' ')}"
          data-opt-index="${optIdx}"
          ${isLocked ? 'disabled' : ''}
          role="radio"
          aria-checked="${optIdx === status.selected}"
        >
          <span class="option-letter">${letter}</span>
          <span class="option-text">${escapeHtml(opt)}</span>
        </button>
      `;
    })
    .join('');

  const feedbackBox = $('feedbackBox');
  const setKeyBtn = $('setKeyInlineBtn');
  const detailText = q.explanation || q.note || '';

  if (showFeedback) {
    feedbackBox.classList.remove('hidden', 'correct', 'wrong');
    setKeyBtn.classList.add('hidden');

    if (!status.hasKey) {
      $('feedbackTitle').textContent = `Bạn đã chọn ${OPTION_LETTERS[status.selected]}. ${q.options[status.selected]}`;
      $('feedbackDetail').textContent = detailText || 'Câu hỏi này chưa có đáp án gốc.';
      if (state.adminMode) setKeyBtn.classList.remove('hidden');
    } else if (status.isCorrect) {
      feedbackBox.classList.add('correct');
      $('feedbackTitle').textContent = 'Chính xác!';
      $('feedbackDetail').textContent =
        detailText || `Đáp án đúng là ${OPTION_LETTERS[q.correctIndex]}. ${q.options[q.correctIndex]}.`;
    } else {
      feedbackBox.classList.add('wrong');
      $('feedbackTitle').textContent = `Đáp án đúng: ${OPTION_LETTERS[q.correctIndex]}. ${q.options[q.correctIndex]}`;
      $('feedbackDetail').textContent =
        detailText || 'Hãy đọc lại câu hoàn chỉnh sau khi điền từ đúng để ghi nhớ cấu trúc.';
    }
  } else {
    feedbackBox.classList.add('hidden');
  }

  $('prevQuestionBtn').disabled = idx === 0;
  const isLast = idx === session.total - 1;
  $('nextQuestionBtn').textContent = isLast ? 'Xem kết quả →' : 'Câu tiếp theo →';

  renderQuestionDots();
}

function renderQuestionDots() {
  const session = state.session;
  if (!session) return;

  const total = session.total;
  let indices = [];
  if (total <= 18) {
    indices = Array.from({ length: total }, (_, i) => i);
  } else {
    const start = Math.max(0, Math.min(total - 12, session.currentIndex - 5));
    const end = Math.min(total, start + 12);
    for (let i = start; i < end; i++) indices.push(i);
  }

  $('questionDots').innerHTML = indices
    .map((i) => {
      const q = session.questions[i];
      const st = session.getQuestionStatus(q);
      const cls = ['q-dot'];
      if (i === session.currentIndex) {
        cls.push('active');
      } else if (st.answered) {
        if (session.mode === 'instant' && st.hasKey) {
          cls.push(st.isCorrect ? 'dot-correct' : 'dot-wrong');
        } else {
          cls.push('answered');
        }
      }
      return `<button type="button" class="${cls.join(' ')}" data-dot-index="${i}">${i + 1}</button>`;
    })
    .join('');
}

function handleOptionPick(optIndex) {
  const session = state.session;
  if (!session) return;
  if (optIndex < 0 || optIndex >= session.currentQuestion.options.length) return;

  const changed = session.selectOption(optIndex);
  if (changed) {
    renderQuiz();
  }
}

function finishQuizAndShowResult() {
  const session = state.session;
  if (!session) return;

  const summary = session.finish();
  recordDeckAttempt(session.deck, summary, state.sessionScopeLabel);
  state.reviewFilter = 'all';

  renderResult(summary);
  switchView('result');
}

/* ==========================================================================
   VIEW 4: RESULT & DETAILED REVIEW
   ========================================================================== */

function renderResult(summary) {
  const circumference = 2 * Math.PI * 52;
  const offset = circumference - (summary.percent / 100) * circumference;

  $('scoreRingFill').style.strokeDashoffset = String(offset);
  $('resultPercent').textContent = summary.gradedCount > 0 ? `${summary.percent}%` : '—';

  let headline = 'Hoàn thành bài luyện tập';
  if (summary.gradedCount === 0) {
    headline = 'Đã hoàn thành luyện tập';
  } else if (summary.percent >= 90) {
    headline = 'Xuất sắc!';
  } else if (summary.percent >= 70) {
    headline = 'Làm rất tốt!';
  } else if (summary.percent >= 50) {
    headline = 'Khá ổn, tiếp tục phát huy!';
  } else {
    headline = 'Cần ôn lại thêm nhé!';
  }

  $('resultHeadline').textContent = headline;
  $('resultSummaryText').textContent =
    summary.gradedCount > 0
      ? `Bạn trả lời đúng ${summary.correct} / ${summary.gradedCount} câu trong "${state.session.deck.title}".`
      : `Bạn đã đi qua ${summary.total} câu hỏi trong "${state.session.deck.title}".`;

  $('statCorrect').textContent = String(summary.correct);
  $('statWrong').textContent = String(summary.wrong);
  $('statUnanswered').textContent = String(summary.unanswered);
  $('statTime').textContent = formatDuration(summary.durationMs);

  const retryWrongBtn = $('retryWrongBtn');
  if (summary.wrongQuestions.length > 0) {
    retryWrongBtn.classList.remove('hidden');
    retryWrongBtn.textContent = `Làm lại ${summary.wrongQuestions.length} câu sai`;
  } else {
    retryWrongBtn.classList.add('hidden');
  }

  renderReviewList();
}

function renderReviewList() {
  const session = state.session;
  if (!session) return;

  $('filterAllBtn').classList.toggle('active', state.reviewFilter === 'all');
  $('filterWrongBtn').classList.toggle('active', state.reviewFilter === 'wrong');

  const items = session.questions
    .map((q, index) => ({ q, index, status: session.getQuestionStatus(q) }))
    .filter(({ status }) => {
      if (state.reviewFilter === 'wrong') {
        return status.hasKey && (!status.answered || !status.isCorrect);
      }
      return true;
    });

  const container = $('reviewList');
  if (items.length === 0) {
    container.innerHTML = `<div class="empty-state">Không có câu sai nào — tuyệt vời!</div>`;
    return;
  }

  container.innerHTML = items
    .map(({ q, index, status }) => {
      let cardClass = 'review-card';
      let badgeHtml = `<span class="status-tag neutral">Chưa có đáp án gốc</span>`;

      if (status.hasKey) {
        if (status.isCorrect) {
          cardClass += ' review-correct';
          badgeHtml = `<span class="status-tag correct">Đúng</span>`;
        } else {
          cardClass += ' review-wrong';
          badgeHtml = `<span class="status-tag wrong">${status.answered ? 'Sai' : 'Bỏ trống'}</span>`;
        }
      }

      const filledText = status.hasKey
        ? q.options[q.correctIndex]
        : status.answered
          ? q.options[status.selected]
          : null;
      const filledClass = status.hasKey ? 'is-correct' : '';

      const userChoiceText = status.answered
        ? `${OPTION_LETTERS[status.selected]}. ${escapeHtml(q.options[status.selected])}`
        : 'Chưa chọn';
      const correctText = status.hasKey
        ? `${OPTION_LETTERS[q.correctIndex]}. ${escapeHtml(q.options[q.correctIndex])}`
        : 'Chưa thiết lập';

      const sourceSuffix = q.sourceId && String(q.sourceId) !== String(index + 1) ? ` · #${escapeHtml(q.sourceId)}` : '';
      const noteText = q.explanation || q.note || '';

      return `
        <article class="${cardClass}">
          <div class="question-top-row" style="margin-bottom: 4px;">
            <span class="question-badge">Câu ${index + 1}${sourceSuffix}</span>
            ${badgeHtml}
          </div>
          <div class="review-sentence">
            ${renderSentenceWithBlank(q.sentence, { selectedText: filledText, stateClass: filledClass })}
          </div>
          <div class="review-meta-row">
            <span>
              Bạn chọn:
              <strong class="${status.hasKey && !status.isCorrect ? 'strike-wrong' : ''}">${userChoiceText}</strong>
            </span>
            ${status.hasKey ? `<span>Đáp án đúng: <strong class="text-green">${correctText}</strong></span>` : ''}
          </div>
          ${noteText ? `<p class="review-explanation">${escapeHtml(noteText)}</p>` : ''}
        </article>
      `;
    })
    .join('');
}

/* ==========================================================================
   VIEW 5: EMAIL WRITING PRACTICE STUDIO
   ========================================================================== */

function getActiveEmailTemplate() {
  const templates = getEmailTemplates();
  if (!templates.length) return null;
  let active = templates.find((t) => t.id === state.emailActiveTemplateId);
  if (!active) {
    active = templates[0];
    state.emailActiveTemplateId = active.id;
  }
  return active;
}

function countWords(text) {
  const trimmed = (text || '').trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function updateEmailWordCounter() {
  const tpl = getActiveEmailTemplate();
  const typedCount = countWords($('emailComposeInput').value);
  const modelCount = tpl ? countWords(tpl.body) : 0;
  $('emailWordProgress').textContent = `${typedCount} / ${modelCount} từ`;
  $('emailHintsUsedBadge').textContent = `${state.emailHintsUsed} gợi ý`;
}

function renderEmailView({ resetCompose = false } = {}) {
  renderProfileBadge();
  const templates = getEmailTemplates();
  const active = getActiveEmailTemplate();

  // Render template picker chips
  $('emailTemplateChips').innerHTML = templates
    .map((tpl) => {
      const isActive = active && tpl.id === active.id;
      const delBtn = !tpl.builtin
        ? `<span class="email-tpl-del" data-del-email-tpl="${escapeHtml(tpl.id)}" title="Xóa bài mẫu này">×</span>`
        : '';
      return `
        <button
          type="button"
          class="email-tpl-chip ${isActive ? 'active' : ''}"
          data-pick-email-tpl="${escapeHtml(tpl.id)}"
        >
          <span>${escapeHtml(tpl.title || tpl.subject || 'Bài Email mẫu')}</span>
          ${delBtn}
        </button>
      `;
    })
    .join('');

  if (active) {
    $('emailComposeTo').textContent = active.to || 'friend@email.com';
    $('emailComposeSubject').textContent = active.subject || active.title || 'Practice Email';
    $('emailModelPeekText').textContent = active.body || '';

    if (active.prompt) {
      $('emailPromptBubble').classList.remove('hidden');
      $('emailPromptText').textContent = active.prompt;
    } else {
      $('emailPromptBubble').classList.add('hidden');
    }
  }

  if (resetCompose) {
    $('emailComposeInput').value = '';
    state.emailHintsUsed = 0;
    state.emailCurrentHint = null;
    state.emailStartedAt = null;
    $('emailHintPreview').classList.add('hidden');
    $('emailModelPeek').classList.add('hidden');
    $('emailResultCard').classList.add('hidden');
  }

  updateEmailWordCounter();
  renderEmailMistakesList();
}

function openEmailSetupPanel(templateToEdit = null) {
  state.emailEditingTemplateId = templateToEdit?.id || null;
  $('emailSetupHeading').textContent = templateToEdit
    ? 'Chỉnh sửa bài email mẫu'
    : 'Nhập bài email mẫu trực tiếp';
  $('emailTplSubject').value = templateToEdit?.subject || templateToEdit?.title || '';
  $('emailTplTo').value = templateToEdit?.to || '';
  $('emailTplPrompt').value = templateToEdit?.prompt || '';
  $('emailTplBody').value = templateToEdit?.body || '';
  $('emailSetupPanel').classList.remove('hidden');
  $('emailTplBody').focus();
}

function closeEmailSetupPanel() {
  state.emailEditingTemplateId = null;
  $('emailSetupPanel').classList.add('hidden');
}

function renderEmailEvaluation(evaluation) {
  $('emailResultCard').classList.remove('hidden');
  $('emailResultHeadline').textContent = evaluation.headline;
  $('emailResultComment').textContent = evaluation.comment;
  $('emailResultPercent').textContent = `${evaluation.percent}%`;

  $('emailStatMatched').textContent = String(evaluation.matchedCount);
  $('emailStatWrong').textContent = String(evaluation.extraCount);
  $('emailStatMissing').textContent = String(evaluation.missingCount);
  $('emailStatHints').textContent = String(evaluation.hintsUsed);

  // Render clean inline word-level diff
  const diffHtml = evaluation.ops
    .map((op) => {
      if (op.type === 'equal') {
        return escapeHtml(op.userToken.raw);
      }
      if (op.type === 'delete') {
        return `<span class="diff-del">${escapeHtml(op.userToken.raw)}</span>`;
      }
      return `<span class="diff-ins">${escapeHtml(op.modelToken.raw)}</span>`;
    })
    .join(' ');

  $('emailDiffOutput').innerHTML = diffHtml || '<span class="muted-count">Chưa có nội dung để so sánh.</span>';
  $('emailResultCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderEmailMistakesList() {
  const allMistakes = getEmailMistakes();
  const repeatMistakes = allMistakes.filter((m) => (m.count || 1) >= 2);

  $('mistakeFilterAllBtn').textContent = `Tất cả (${allMistakes.length})`;
  $('mistakeFilterRepeatBtn').textContent = `Lặp lại (${repeatMistakes.length})`;
  $('mistakeFilterAllBtn').classList.toggle('active', state.emailMistakeFilter === 'all');
  $('mistakeFilterRepeatBtn').classList.toggle('active', state.emailMistakeFilter === 'repeat');
  $('clearEmailMistakesBtn').classList.toggle('hidden', allMistakes.length === 0);

  $('emailMistakeCount').textContent =
    allMistakes.length > 0
      ? `${allMistakes.length} lỗi đã tích lũy theo hồ sơ "${getActiveProfileName()}"`
      : 'Chưa có lỗi nào được ghi nhận — hãy viết & chấm bài để tự động lưu lỗi cần ôn';

  const visible = state.emailMistakeFilter === 'repeat' ? repeatMistakes : allMistakes;
  const container = $('emailMistakesList');

  if (visible.length === 0) {
    container.innerHTML = `<div class="empty-state">${
      allMistakes.length === 0
        ? 'Các lỗi viết sai hoặc thiếu từ sẽ tự động tích lũy tại đây sau mỗi lần chấm bài.'
        : 'Chưa có lỗi nào bị lặp lại từ 2 lần trở lên.'
    }</div>`;
    return;
  }

  container.innerHTML = visible
    .map((m) => {
      const kindLabel =
        m.kind === 'missing' ? 'Thiếu từ' : m.kind === 'extra' ? 'Dư từ' : 'Nhầm từ / Chính tả';
      const cardCls = m.kind === 'missing' ? 'mistake-card mistake-missing' : 'mistake-card';
      const repeatHtml = m.count > 1 ? `<span class="repeat-badge">Sai ×${m.count}</span>` : '';

      let compareHtml = '';
      if (m.kind === 'replace') {
        compareHtml = `<span class="strike-wrong">${escapeHtml(m.wrongText)}</span> → <strong class="text-green">${escapeHtml(m.expectedText)}</strong>`;
      } else if (m.kind === 'missing') {
        compareHtml = `Còn thiếu: <strong class="text-green">${escapeHtml(m.expectedText)}</strong>`;
      } else {
        compareHtml = `Viết dư: <span class="strike-wrong">${escapeHtml(m.wrongText)}</span>`;
      }

      return `
        <article class="${cardCls}">
          <div class="mistake-body">
            <div class="mistake-badges">
              <span class="chip">${kindLabel}</span>
              ${repeatHtml}
              <span class="muted-count">${escapeHtml(m.templateTitle || '')}</span>
            </div>
            <div class="mistake-comparison">${compareHtml}</div>
            ${m.context ? `<p class="mistake-context">Ngữ cảnh mẫu: “…${escapeHtml(m.context)}…”</p>` : ''}
          </div>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            data-dismiss-mistake="${escapeHtml(m.id)}"
            title="Đánh dấu đã nhớ lỗi này"
          >✓ Đã nhớ</button>
        </article>
      `;
    })
    .join('');
}

/* ==========================================================================
   Event Wiring
   ========================================================================== */

function bindEvents() {
  // Topbar & Main Mode Tabs
  $('brandBtn').addEventListener('click', () => {
    renderHome();
    switchView('home');
  });

  $('tabPracticeBtn').addEventListener('click', () => {
    renderHome();
    switchView('home');
  });

  $('tabEmailBtn').addEventListener('click', () => {
    renderEmailView({ resetCompose: false });
    switchView('email');
  });

  $('navHomeBtn').addEventListener('click', () => {
    renderHome();
    switchView('home');
  });

  $('adminPreviewToggleBtn').addEventListener('click', () => {
    if (!IS_ADMIN_ELIGIBLE) return;
    state.adminMode = !state.adminMode;
    renderHome();
    switchView('home');
    showToast(state.adminMode ? 'Đã bật Chế độ Quản trị' : 'Đang xem đúng giao diện bạn bè thấy');
  });

  $('profileBtn').addEventListener('click', openProfileModal);
  $('closeProfileModalBtn').addEventListener('click', closeProfileModal);
  $('cancelProfileModalBtn').addEventListener('click', closeProfileModal);
  $('profileModal').addEventListener('click', (e) => {
    if (e.target === $('profileModal')) closeProfileModal();
  });

  $('saveProfileBtn').addEventListener('click', () => {
    const chosen = setActiveProfileName($('profileNameInput').value);
    closeProfileModal();
    if (state.view === 'email') renderEmailView({ resetCompose: false });
    else renderHome();
    showToast(`Đang lưu tiến độ theo hồ sơ: ${chosen}`);
  });

  $('profileNameInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('saveProfileBtn').click();
    }
  });

  $('savedProfilesList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-profile-pick]');
    if (!btn) return;
    const chosen = setActiveProfileName(btn.dataset.profilePick);
    closeProfileModal();
    if (state.view === 'email') renderEmailView({ resetCompose: false });
    else renderHome();
    showToast(`Đã chuyển sang hồ sơ: ${chosen}`);
  });

  $('themeToggleBtn').addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  $('shareAppBtn').addEventListener('click', async () => {
    // Strip ?admin=1 if sharing from admin preview so friends always get the clean learner link
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    const shareData = {
      title: 'Blankly — Luyện tập điền từ Tiếng Anh',
      text: 'Vào luyện tập trắc nghiệm điền từ Tiếng Anh cùng mình nhé!',
      url: cleanUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(cleanUrl);
      showToast('Đã sao chép đường link cho bạn bè!');
    } catch {
      prompt('Sao chép đường link này để gửi cho bạn bè:', cleanUrl);
    }
  });

  $('clearHistoryBtn').addEventListener('click', () => {
    if (confirm(`Xóa toàn bộ lịch sử làm bài của "${getActiveProfileName()}" trên thiết bị này?`)) {
      clearAttemptHistory();
      renderHome();
      showToast('Đã xóa lịch sử làm bài.');
    }
  });

  // Admin Dropzone & File input
  const dropzone = $('dropzone');
  const fileInput = $('pdfFileInput');

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileUpload(file);
  });

  // Admin quick links: Paste modal, Sample CSV, Sample PDF
  $('openPasteModalBtn').addEventListener('click', () => {
    $('pasteModal').classList.remove('hidden');
    $('pasteTextInput').focus();
  });

  const closePasteModal = () => $('pasteModal').classList.add('hidden');
  $('closePasteModalBtn').addEventListener('click', closePasteModal);
  $('cancelPasteBtn').addEventListener('click', closePasteModal);
  $('pasteModal').addEventListener('click', (e) => {
    if (e.target === $('pasteModal')) closePasteModal();
  });

  $('confirmPasteBtn').addEventListener('click', () => {
    const rawText = $('pasteTextInput').value.trim();
    if (!rawText) {
      showToast('Vui lòng dán nội dung câu hỏi trước.');
      return;
    }
    const parsed = parseExamText(rawText);
    closePasteModal();
    $('pasteTextInput').value = '';
    openImportReview({
      title: 'Đề luyện tập mới',
      source: 'Dán văn bản',
      rawText,
      questions: parsed.questions,
      editingDeckId: null,
    });
    if (parsed.questions.length === 0) {
      showToast('Chưa nhận diện được câu hỏi. Hãy kiểm tra lại định dạng đánh số 1. và A. B. C. D.');
      $('rawTextPanel').classList.remove('hidden');
    } else {
      showToast(`Đã tách ${parsed.questions.length} câu hỏi.`);
    }
  });

  $('downloadSampleCsvBtn').addEventListener('click', () => {
    triggerDownload(createSampleCsvBlob(), 'English_B1_Fill_Blank_Template.csv');
    showToast('Đã tải file CSV Điền từ mẫu!');
  });

  $('downloadSampleReadingCsvBtn').addEventListener('click', () => {
    triggerDownload(createSampleReadingCsvBlob(), 'English_B1_Reading_Template.csv');
    showToast('Đã tải file CSV Đọc hiểu mẫu!');
  });

  $('downloadSamplePdfBtn').addEventListener('click', () => {
    triggerDownload(createSamplePdfBlob(), 'English_B1_Fill_In_The_Blanks_Sample.pdf');
    showToast('Đã tải file PDF mẫu!');
  });

  // Home Deck Type Filter Tabs
  $('deckFilterAllBtn').addEventListener('click', () => {
    state.deckTypeFilter = 'all';
    renderHome();
  });

  $('deckFilterFillBtn').addEventListener('click', () => {
    state.deckTypeFilter = 'fill';
    renderHome();
  });

  $('deckFilterReadingBtn').addEventListener('click', () => {
    state.deckTypeFilter = 'reading';
    renderHome();
  });

  // Deck list actions
  $('deckList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    const deck = getDeckById(id, { adminMode: state.adminMode });
    if (!deck) return;

    if (action === 'start') {
      const deckType = detectDeckType(deck);
      const passages = deckType === 'reading' || deckType === 'cloze' ? groupPassages(deck.questions || []) : [];
      if (deck.questions.length > LARGE_DECK_THRESHOLD || passages.length >= 2) {
        openPracticeModal(deck);
      } else {
        startQuiz(deck, { mode: 'instant', scopeLabel: `Toàn bộ (${deck.questions.length} câu)` });
      }
    } else if (action === 'edit' && state.adminMode) {
      openImportReview({
        title: deck.title,
        source: deck.source,
        rawText: '',
        questions: deck.questions,
        editingDeckId: deck.id,
      });
    } else if (action === 'export' && state.adminMode) {
      const csv = exportDeckToCsv(deck);
      triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `${sanitizeFilename(deck.title)}.csv`);
      showToast(`Đã xuất "${deck.title}" ra file CSV.`);
    } else if (action === 'delete' && state.adminMode) {
      if (confirm(`Xóa bộ đề "${deck.title}" khỏi bản nháp cục bộ?`)) {
        deleteDeck(deck.id);
        renderHome();
        showToast('Đã xóa bộ đề.');
      }
    }
  });

  // Practice Setup Modal actions
  $('closePracticeModalBtn').addEventListener('click', closePracticeModal);
  $('cancelPracticeModalBtn').addEventListener('click', closePracticeModal);
  $('practiceModal').addEventListener('click', (e) => {
    if (e.target === $('practiceModal')) closePracticeModal();
  });

  $('confirmPracticeModalBtn').addEventListener('click', () => {
    const deck = getDeckById(state.practiceModalDeckId, { adminMode: state.adminMode });
    if (!deck) return;

    const scopeSelect = $('practiceScopeSelect');
    const scope = scopeSelect.value;
    const scopeLabel = scopeSelect.options[scopeSelect.selectedIndex]?.text || `${deck.questions.length} câu`;
    const mode = $('practiceModeSelect').value || 'instant';
    const shouldShuffle = $('practiceShuffleCheck').checked;

    let subset = [...deck.questions];
    if (scope.startsWith('passage:')) {
      const pIdx = Number(scope.split(':')[1]);
      const passages = groupPassages(deck.questions);
      if (passages[pIdx]) {
        subset = [...passages[pIdx].questions];
      }
    } else if (scope.startsWith('chunk:')) {
      const [, startStr, endStr] = scope.split(':');
      subset = subset.slice(Number(startStr), Number(endStr));
    } else if (scope.startsWith('random:')) {
      const count = Number(scope.split(':')[1]);
      subset = shuffleArray(subset).slice(0, count);
    }

    if (shouldShuffle && !scope.startsWith('random:') && !scope.startsWith('passage:')) {
      subset = shuffleArray(subset);
    }

    closePracticeModal();
    startQuiz(deck, { mode, subsetQuestions: subset, scopeLabel });
  });

  // Admin Import view actions
  $('cancelImportBtn').addEventListener('click', () => {
    state.importDraft = null;
    renderHome();
    switchView('home');
  });

  $('toggleKeyInputBtn').addEventListener('click', () => {
    $('quickKeyPanel').classList.toggle('hidden');
    if (!$('quickKeyPanel').classList.contains('hidden')) {
      $('quickKeyInput').focus();
    }
  });

  $('toggleRawTextBtn').addEventListener('click', () => {
    $('rawTextPanel').classList.toggle('hidden');
  });

  $('importFilterAllBtn').addEventListener('click', () => {
    state.importFilter = 'all';
    renderImportPreview();
  });

  $('importFilterNotedBtn').addEventListener('click', () => {
    state.importFilter = 'noted';
    renderImportPreview();
  });

  $('importFilterNoKeyBtn').addEventListener('click', () => {
    state.importFilter = 'no-key';
    renderImportPreview();
  });

  $('applyQuickKeyBtn').addEventListener('click', () => {
    const keyMap = parseQuickAnswerKey($('quickKeyInput').value);
    if (keyMap.size === 0) {
      showToast('Không nhận diện được chuỗi đáp án. VD: 1B 2A 3C 4D');
      return;
    }

    let applied = 0;
    state.importDraft.questions.forEach((q, idx) => {
      const byOriginalNum = keyMap.get(q.number);
      const bySeqNum = keyMap.get(idx + 1);
      const picked = byOriginalNum !== undefined ? byOriginalNum : bySeqNum;
      if (picked !== undefined && picked < q.options.length) {
        q.correctIndex = picked;
        applied++;
      }
    });

    renderImportPreview();
    showToast(`Đã áp dụng đáp án cho ${applied} câu hỏi.`);
  });

  $('reparseRawBtn').addEventListener('click', () => {
    const rawText = $('rawPdfText').value;
    try {
      const parsed = state.importDraft?.source === 'CSV' ? parseExamCsv(rawText) : parseExamText(rawText);
      state.importDraft.rawText = rawText;
      state.importDraft.questions = parsed.questions;
      state.importFilter = 'all';
      renderImportPreview();
      showToast(`Đã phân tích lại: ${parsed.questions.length} câu hỏi.`);
    } catch (err) {
      showToast(err.message || 'Không thể phân tích lại văn bản.');
    }
  });

  $('addManualQuestionBtn').addEventListener('click', () => {
    if (!state.importDraft) return;
    const nextNum = state.importDraft.questions.length + 1;
    state.importDraft.questions.push({
      id: generateId('q'),
      sourceId: String(nextNum),
      number: nextNum,
      sentence: 'She _____ to the library every afternoon.',
      options: ['go', 'goes', 'going', 'gone'],
      correctIndex: 1,
      note: '',
      explanation: '',
    });
    state.importFilter = 'all';
    renderImportPreview();
  });

  $('exportDraftCsvBtn').addEventListener('click', () => {
    const deck = buildDeckFromDraft();
    if (!deck) return;
    const csv = exportDeckToCsv(deck);
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `${sanitizeFilename(deck.title)}.csv`);
    showToast('Đã xuất bản xem trước ra file CSV — chép vào thư mục data/ để xuất bản cho bạn bè!');
  });

  $('importPreviewList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn || !state.importDraft) return;
    const qIdx = Number(btn.dataset.qidx);

    if (btn.dataset.action === 'set-correct') {
      const optIdx = Number(btn.dataset.optidx);
      const q = state.importDraft.questions[qIdx];
      q.correctIndex = q.correctIndex === optIdx ? null : optIdx;
      renderImportPreview();
    } else if (btn.dataset.action === 'remove-question') {
      state.importDraft.questions.splice(qIdx, 1);
      renderImportPreview();
    }
  });

  $('importPreviewList').addEventListener('input', (e) => {
    const input = e.target;
    if (!state.importDraft || !input.dataset.field) return;
    const qIdx = Number(input.dataset.qidx);
    const q = state.importDraft.questions[qIdx];
    if (!q) return;

    if (input.dataset.field === 'sentence') {
      q.sentence = input.value;
    } else if (input.dataset.field === 'option') {
      const optIdx = Number(input.dataset.optidx);
      q.options[optIdx] = input.value;
    } else if (input.dataset.field === 'hint') {
      q.hint = input.value;
    } else if (input.dataset.field === 'note') {
      q.note = input.value;
      q.explanation = input.value;
    }
  });

  $('saveOnlyBtn').addEventListener('click', () => {
    const deck = persistImportDraft();
    if (!deck) return;
    state.importDraft = null;
    renderHome();
    switchView('home');
    showToast(`Đã lưu bản nháp "${deck.title}".`);
  });

  $('saveAndStartBtn').addEventListener('click', () => {
    const deck = persistImportDraft();
    if (!deck) return;
    const mode = $('importQuizMode').value || 'instant';
    state.importDraft = null;

    if (deck.questions.length > LARGE_DECK_THRESHOLD) {
      renderHome();
      switchView('home');
      openPracticeModal(deck);
      $('practiceModeSelect').value = mode;
    } else {
      startQuiz(deck, { mode, scopeLabel: `Toàn bộ (${deck.questions.length} câu)` });
    }
  });

  // Quiz workspace events
  $('optionsGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-opt-index]');
    if (!btn || btn.disabled) return;
    handleOptionPick(Number(btn.dataset.optIndex));
  });

  $('toggleHintBtn').addEventListener('click', () => {
    const session = state.session;
    if (!session) return;
    const q = session.currentQuestion;
    const status = session.getQuestionStatus(q);
    const showFeedback = session.mode === 'instant' && status.answered;
    const currentlyShowing = isHintShowingForQuestion(q, showFeedback);

    if (currentlyShowing) {
      state.revealedHints.delete(q.id);
      if (showFeedback) state.hiddenAutoHints.add(q.id);
    } else {
      state.revealedHints.add(q.id);
      state.hiddenAutoHints.delete(q.id);
      if (state.passageState === 'collapsed') {
        state.passageState = 'normal';
      }
    }
    renderQuiz();
  });

  $('togglePassageBtn').addEventListener('click', () => {
    // Cycle: normal -> expanded -> collapsed -> normal
    if (state.passageState === 'normal') {
      state.passageState = 'expanded';
    } else if (state.passageState === 'expanded') {
      state.passageState = 'collapsed';
    } else {
      state.passageState = 'normal';
    }
    applyPassageVisualState();
  });

  $('passageFontDecBtn').addEventListener('click', () => {
    state.readingFontSize = Math.max(13, state.readingFontSize - 1);
    applyPassageVisualState();
  });

  $('passageFontIncBtn').addEventListener('click', () => {
    state.readingFontSize = Math.min(20, state.readingFontSize + 1);
    applyPassageVisualState();
  });

  $('quizModeBadge').addEventListener('click', () => {
    if (!state.session) return;
    const newMode = state.session.toggleMode();
    renderQuiz();
    showToast(newMode === 'instant' ? 'Đã chuyển sang xem đáp án ngay' : 'Đã chuyển sang chế độ kiểm tra');
  });

  $('setKeyInlineBtn').addEventListener('click', () => {
    if (!state.adminMode) return;
    const session = state.session;
    if (!session) return;
    const q = session.currentQuestion;
    const selected = session.getSelectedOption(q.id);
    if (selected === null) return;

    q.correctIndex = selected;
    updateQuestionKey(session.deck.id, q.id, selected);
    renderQuiz();
    showToast(`Đã lưu ${OPTION_LETTERS[selected]} làm đáp án đúng.`);
  });

  $('prevQuestionBtn').addEventListener('click', () => {
    if (state.session?.prev()) renderQuiz();
  });

  $('nextQuestionBtn').addEventListener('click', () => {
    if (!state.session) return;
    if (state.session.currentIndex < state.session.total - 1) {
      state.session.next();
      renderQuiz();
    } else {
      finishQuizAndShowResult();
    }
  });

  $('finishQuizBtn').addEventListener('click', () => {
    if (!state.session) return;
    const remaining = state.session.total - state.session.answeredCount;
    if (remaining > 0 && !confirm(`Bạn còn ${remaining} câu chưa chọn đáp án. Nộp bài ngay?`)) {
      return;
    }
    finishQuizAndShowResult();
  });

  $('questionDots').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-dot-index]');
    if (!btn || !state.session) return;
    if (state.session.goTo(Number(btn.dataset.dotIndex))) {
      renderQuiz();
    }
  });

  // Result view actions
  $('filterAllBtn').addEventListener('click', () => {
    state.reviewFilter = 'all';
    renderReviewList();
  });

  $('filterWrongBtn').addEventListener('click', () => {
    state.reviewFilter = 'wrong';
    renderReviewList();
  });

  $('retryWrongBtn').addEventListener('click', () => {
    if (!state.session) return;
    const summary = state.session.getSummary();
    if (summary.wrongQuestions.length === 0) return;
    startQuiz(state.session.deck, {
      mode: 'instant',
      subsetQuestions: summary.wrongQuestions,
      scopeLabel: `Làm lại ${summary.wrongQuestions.length} câu sai`,
    });
  });

  $('retryAllBtn').addEventListener('click', () => {
    if (!state.session) return;
    startQuiz(state.session.deck, {
      mode: state.session.mode,
      subsetQuestions: state.session.questions,
      scopeLabel: state.sessionScopeLabel,
    });
  });

  $('resultHomeBtn').addEventListener('click', () => {
    renderHome();
    switchView('home');
  });

  // =========================================================================
  // Email Writing Studio Events
  // =========================================================================

  $('toggleEmailSetupBtn').addEventListener('click', () => {
    if ($('emailSetupPanel').classList.contains('hidden')) {
      openEmailSetupPanel(null);
    } else {
      closeEmailSetupPanel();
    }
  });

  $('closeEmailSetupBtn').addEventListener('click', closeEmailSetupPanel);
  $('cancelEmailSetupBtn').addEventListener('click', closeEmailSetupPanel);

  $('saveEmailTplBtn').addEventListener('click', () => {
    const body = $('emailTplBody').value.trim();
    if (!body) {
      showToast('Vui lòng nhập nội dung bài email mẫu trước.');
      $('emailTplBody').focus();
      return;
    }

    const subject = $('emailTplSubject').value.trim() || 'Bài luyện viết Email';
    const to = $('emailTplTo').value.trim() || 'friend@email.com';
    const promptText = $('emailTplPrompt').value.trim();
    const existing = state.emailEditingTemplateId
      ? getEmailTemplates().find((t) => t.id === state.emailEditingTemplateId)
      : null;

    const saved = saveEmailTemplate({
      id: existing?.id,
      builtin: Boolean(existing?.builtin),
      title: subject,
      subject,
      to,
      prompt: promptText,
      body,
    });

    state.emailActiveTemplateId = saved.id;
    closeEmailSetupPanel();
    renderEmailView({ resetCompose: true });
    $('emailComposeInput').focus();
    showToast(`Đã lưu bài email mẫu "${saved.title}" — bắt đầu viết nhé!`);
  });

  $('emailTemplateChips').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-del-email-tpl]');
    if (delBtn) {
      e.stopPropagation();
      const id = delBtn.dataset.delEmailTpl;
      if (confirm('Xóa bài email mẫu này khỏi máy?')) {
        deleteEmailTemplate(id);
        if (state.emailActiveTemplateId === id) {
          state.emailActiveTemplateId = null;
        }
        renderEmailView({ resetCompose: true });
        showToast('Đã xóa bài email mẫu.');
      }
      return;
    }

    const pickBtn = e.target.closest('button[data-pick-email-tpl]');
    if (!pickBtn) return;
    state.emailActiveTemplateId = pickBtn.dataset.pickEmailTpl;
    closeEmailSetupPanel();
    renderEmailView({ resetCompose: true });
  });

  $('editCurrentEmailTplBtn').addEventListener('click', () => {
    const active = getActiveEmailTemplate();
    openEmailSetupPanel(active);
  });

  $('resetEmailComposeBtn').addEventListener('click', () => {
    renderEmailView({ resetCompose: true });
    $('emailComposeInput').focus();
  });

  $('emailComposeInput').addEventListener('input', () => {
    if (!state.emailStartedAt && $('emailComposeInput').value.trim()) {
      state.emailStartedAt = Date.now();
    }
    updateEmailWordCounter();
  });

  // Contextual Hint Buttons (+2, +5, +7, To Period)
  $('emailComposerCard').addEventListener('click', (e) => {
    const hintBtn = e.target.closest('button[data-email-hint]');
    if (!hintBtn) return;
    const tpl = getActiveEmailTemplate();
    if (!tpl) return;

    const rawMode = hintBtn.dataset.emailHint;
    const mode = rawMode === 'sentence' ? 'sentence' : Number(rawMode);
    const userText = $('emailComposeInput').value;
    const hint = getEmailHint(userText, tpl.body, mode);

    if (hint.done || !hint.snippet) {
      $('emailHintPreview').classList.add('hidden');
      showToast('Bạn đã viết tới cuối bài mẫu rồi — bấm "Gửi & Chấm điểm" nhé!');
      return;
    }

    state.emailHintsUsed++;
    state.emailCurrentHint = hint;
    $('emailHintSnippet').textContent = hint.snippet;
    $('emailHintPreview').classList.remove('hidden');
    updateEmailWordCounter();
  });

  $('insertEmailHintBtn').addEventListener('click', () => {
    if (!state.emailCurrentHint) return;
    const textarea = $('emailComposeInput');
    if (!state.emailStartedAt) state.emailStartedAt = Date.now();
    textarea.value += state.emailCurrentHint.insertText;
    state.emailCurrentHint = null;
    $('emailHintPreview').classList.add('hidden');
    updateEmailWordCounter();
    textarea.focus();
    textarea.scrollTop = textarea.scrollHeight;
  });

  $('closeEmailHintBtn').addEventListener('click', () => {
    state.emailCurrentHint = null;
    $('emailHintPreview').classList.add('hidden');
  });

  $('peekEmailModelBtn').addEventListener('click', () => {
    $('emailModelPeek').classList.toggle('hidden');
  });

  $('closeEmailPeekBtn').addEventListener('click', () => {
    $('emailModelPeek').classList.add('hidden');
  });

  $('gradeEmailBtn').addEventListener('click', () => {
    const tpl = getActiveEmailTemplate();
    if (!tpl) {
      showToast('Chưa có bài email mẫu để chấm điểm.');
      return;
    }

    const userText = $('emailComposeInput').value;
    if (!userText.trim()) {
      showToast('Hãy viết nội dung email trước khi chấm điểm (hoặc bấm gợi ý +2 từ để bắt đầu).');
      $('emailComposeInput').focus();
      return;
    }

    const evaluation = evaluateEmail(userText, tpl.body, state.emailHintsUsed);
    evaluation.durationMs = state.emailStartedAt ? Date.now() - state.emailStartedAt : 0;

    recordEmailAttempt(tpl, evaluation);
    if (evaluation.mistakes.length > 0) {
      accumulateEmailMistakes(evaluation.mistakes, tpl.title || tpl.subject);
    }

    renderEmailEvaluation(evaluation);
    renderEmailMistakesList();
    showToast(`Độ khớp với bài mẫu: ${evaluation.percent}%`);
  });

  $('retryEmailBtn').addEventListener('click', () => {
    renderEmailView({ resetCompose: true });
    $('emailComposeInput').focus();
  });

  $('compareModelBtn').addEventListener('click', () => {
    $('emailModelPeek').classList.remove('hidden');
    $('emailModelPeek').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  // Accumulated Mistakes Controls
  $('mistakeFilterAllBtn').addEventListener('click', () => {
    state.emailMistakeFilter = 'all';
    renderEmailMistakesList();
  });

  $('mistakeFilterRepeatBtn').addEventListener('click', () => {
    state.emailMistakeFilter = 'repeat';
    renderEmailMistakesList();
  });

  $('clearEmailMistakesBtn').addEventListener('click', () => {
    if (confirm('Xóa toàn bộ danh sách lỗi sai tích lũy của hồ sơ hiện tại?')) {
      clearEmailMistakes();
      renderEmailMistakesList();
      showToast('Đã xóa danh sách lỗi sai.');
    }
  });

  $('emailMistakesList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-dismiss-mistake]');
    if (!btn) return;
    dismissEmailMistake(btn.dataset.dismissMistake);
    renderEmailMistakesList();
    showToast('Đã đánh dấu ghi nhớ lỗi này!');
  });

  // Global keyboard shortcuts during Quiz
  document.addEventListener('keydown', (e) => {
    if (state.view !== 'quiz' || !state.session) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

    const key = e.key.toUpperCase();
    const letterIdx = ['A', 'B', 'C', 'D'].indexOf(key);
    const numIdx = ['1', '2', '3', '4'].indexOf(key);

    if (letterIdx >= 0) {
      e.preventDefault();
      handleOptionPick(letterIdx);
    } else if (numIdx >= 0) {
      e.preventDefault();
      handleOptionPick(numIdx);
    } else if (key === 'H' && !$('toggleHintBtn').classList.contains('hidden')) {
      e.preventDefault();
      $('toggleHintBtn').click();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (state.session.next()) renderQuiz();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (state.session.prev()) renderQuiz();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (state.session.currentIndex < state.session.total - 1) {
        state.session.next();
        renderQuiz();
      } else {
        finishQuizAndShowResult();
      }
    }
  });
}

/* ==========================================================================
   Bootstrap & Published Shared Decks Loader
   ========================================================================== */

async function loadSharedDecks() {
  try {
    const res = await fetch(`./data/decks.json?v=${Date.now()}`, { cache: 'no-cache' });
    if (!res.ok) return;
    const manifest = await res.json();
    if (!Array.isArray(manifest) || manifest.length === 0) return;

    const loaded = [];
    for (const item of manifest) {
      if (!item?.file) continue;
      try {
        const csvRes = await fetch(`./data/${encodeURIComponent(item.file)}?v=${Date.now()}`, { cache: 'no-cache' });
        if (!csvRes.ok) continue;
        const csvText = await csvRes.text();
        const parsed = parseExamCsv(csvText);
        if (!parsed.questions.length) continue;

        loaded.push({
          id: item.id || `shared_${sanitizeFilename(item.file)}`,
          title: item.title || item.file.replace(/\.csv$/i, '').replace(/[_-]+/g, ' '),
          description: item.description || `${parsed.questions.length} câu hỏi điền từ trắc nghiệm`,
          source: 'Đã xuất bản',
          published: true,
          builtin: true,
          questions: parsed.questions,
        });
      } catch {
        // Skip invalid entry silently
      }
    }

    setPublishedSharedDecks(loaded);
    if (state.view === 'home') {
      renderHome();
    }
  } catch {
    // Offline or no manifest configured
  }
}

function init() {
  try {
    applyTheme(getSavedTheme());
    bindEvents();
    renderHome();
    switchView('home');
    window.__BLANKLY_LOADED__ = true;
    loadSharedDecks();
  } catch (err) {
    console.error('Blankly init error:', err);
    const banner = $('bootErrorBanner');
    if (banner) {
      banner.innerHTML = `<strong>Lỗi khởi chạy:</strong> ${escapeHtml(err?.message || String(err))}`;
      banner.classList.remove('hidden');
    }
  }
}

init();
