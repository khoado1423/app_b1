/**
 * Pure Quiz Session Engine.
 * Handles question navigation, instant vs. exam mode, answer grading, and retry-wrong sessions.
 */

export class QuizSession {
  constructor(deck, { mode = 'instant', subsetQuestions = null } = {}) {
    this.deck = deck;
    this.questions = subsetQuestions ? [...subsetQuestions] : [...deck.questions];
    this.mode = mode; // 'instant' | 'exam'
    this.currentIndex = 0;
    this.answers = new Map(); // questionId -> optionIndex
    this.startedAt = Date.now();
    this.finishedAt = null;
  }

  get total() {
    return this.questions.length;
  }

  get currentQuestion() {
    return this.questions[this.currentIndex] || null;
  }

  get answeredCount() {
    return this.answers.size;
  }

  getSelectedOption(questionId = this.currentQuestion?.id) {
    return this.answers.has(questionId) ? this.answers.get(questionId) : null;
  }

  isQuestionLocked(question = this.currentQuestion) {
    if (!question) return false;
    if (this.mode !== 'instant') return false;
    return this.answers.has(question.id);
  }

  selectOption(optionIndex) {
    const q = this.currentQuestion;
    if (!q) return false;

    // In instant mode, lock once answered when an answer key exists
    if (this.mode === 'instant' && this.answers.has(q.id) && q.correctIndex !== null && q.correctIndex !== undefined) {
      return false;
    }

    this.answers.set(q.id, optionIndex);
    return true;
  }

  goTo(index) {
    if (index < 0 || index >= this.total) return false;
    this.currentIndex = index;
    return true;
  }

  next() {
    return this.goTo(this.currentIndex + 1);
  }

  prev() {
    return this.goTo(this.currentIndex - 1);
  }

  toggleMode() {
    this.mode = this.mode === 'instant' ? 'exam' : 'instant';
    return this.mode;
  }

  finish() {
    if (!this.finishedAt) {
      this.finishedAt = Date.now();
    }
    return this.getSummary();
  }

  getQuestionStatus(question) {
    const selected = this.getSelectedOption(question.id);
    const hasKey = Number.isInteger(question.correctIndex) && question.correctIndex >= 0;

    if (selected === null) {
      return { answered: false, hasKey, isCorrect: null, selected: null };
    }
    if (!hasKey) {
      return { answered: true, hasKey: false, isCorrect: null, selected };
    }
    return {
      answered: true,
      hasKey: true,
      isCorrect: selected === question.correctIndex,
      selected,
    };
  }

  getSummary() {
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;
    let noKeyCount = 0;
    const wrongQuestions = [];

    for (const q of this.questions) {
      const status = this.getQuestionStatus(q);
      if (!status.hasKey) {
        noKeyCount++;
        if (!status.answered) unanswered++;
        continue;
      }

      if (!status.answered) {
        unanswered++;
        wrongQuestions.push(q);
      } else if (status.isCorrect) {
        correct++;
      } else {
        wrong++;
        wrongQuestions.push(q);
      }
    }

    const gradedCount = this.questions.length - noKeyCount;
    const percent = gradedCount > 0 ? Math.round((correct / gradedCount) * 100) : 0;
    const durationMs = (this.finishedAt || Date.now()) - this.startedAt;

    return {
      total: this.total,
      gradedCount,
      correct,
      wrong,
      unanswered: unanswered + noKeyCount,
      pureUnanswered: unanswered,
      noKeyCount,
      percent,
      durationMs,
      wrongQuestions,
    };
  }
}
