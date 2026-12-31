/**
 * LocalStorage persistence layer for practice decks, stats, and theme.
 * Designed as a clean repository so it can later swap to a REST API backend effortlessly.
 */

import { BUILTIN_DECKS } from './sampleData.js';

const DECKS_KEY = 'blankly_decks_v1';
const THEME_KEY = 'blankly_theme_v1';

function readRawDecks() {
  try {
    const raw = localStorage.getItem(DECKS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeRawDecks(decks) {
  try {
    localStorage.setItem(DECKS_KEY, JSON.stringify(decks));
  } catch (err) {
    console.warn('Could not persist decks to localStorage:', err);
  }
}

export function getDecks() {
  let decks = readRawDecks();
  if (!decks) {
    decks = structuredClone(BUILTIN_DECKS);
    writeRawDecks(decks);
  }
  return decks;
}

export function getDeckById(deckId) {
  return getDecks().find((d) => d.id === deckId) || null;
}

export function saveDeck(deck) {
  const decks = getDecks();
  const idx = decks.findIndex((d) => d.id === deck.id);
  const now = new Date().toISOString();

  if (idx >= 0) {
    decks[idx] = { ...decks[idx], ...deck, updatedAt: now };
  } else {
    decks.unshift({
      ...deck,
      createdAt: deck.createdAt || now,
      updatedAt: now,
      stats: deck.stats || { attempts: 0, bestPercent: null, lastPracticedAt: null },
    });
  }

  writeRawDecks(decks);
  return decks;
}

export function deleteDeck(deckId) {
  const decks = getDecks().filter((d) => d.id !== deckId);
  writeRawDecks(decks);
  return decks;
}

/**
 * Merges shared CSV decks published in data/decks.json into local storage
 * while preserving the learner's personal progress/scores.
 */
export function syncSharedDecks(sharedDecks) {
  if (!Array.isArray(sharedDecks) || sharedDecks.length === 0) return false;
  const decks = getDecks();
  let changed = false;

  for (const incoming of sharedDecks) {
    const idx = decks.findIndex((d) => d.id === incoming.id);
    if (idx >= 0) {
      decks[idx] = {
        ...incoming,
        stats: decks[idx].stats || incoming.stats,
      };
      changed = true;
    } else {
      decks.unshift(incoming);
      changed = true;
    }
  }

  if (changed) writeRawDecks(decks);
  return changed;
}

export function recordDeckAttempt(deckId, { percent, correct, gradedCount }) {
  if (!gradedCount) return;
  const decks = getDecks();
  const deck = decks.find((d) => d.id === deckId);
  if (!deck) return;

  const prev = deck.stats || { attempts: 0, bestPercent: null, lastPracticedAt: null };
  deck.stats = {
    attempts: (prev.attempts || 0) + 1,
    bestPercent: prev.bestPercent === null ? percent : Math.max(prev.bestPercent, percent),
    lastScore: `${correct}/${gradedCount}`,
    lastPracticedAt: new Date().toISOString(),
  };

  writeRawDecks(decks);
}

export function updateQuestionKey(deckId, questionId, correctIndex) {
  const decks = getDecks();
  const deck = decks.find((d) => d.id === deckId);
  if (!deck) return false;

  const question = deck.questions.find((q) => q.id === questionId);
  if (!question) return false;

  question.correctIndex = correctIndex;
  writeRawDecks(decks);
  return true;
}

export function getSavedTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || 'light';
  } catch {
    return 'light';
  }
}

export function setSavedTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore storage quota errors
  }
}
