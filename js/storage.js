/**
 * LocalStorage persistence layer for Blankly.
 * - Stores published shared decks (read-only for learners) + local admin drafts
 * - Stores learner profiles (optional name, zero-friction guest default)
 * - Stores per-profile attempt history and per-deck best stats
 */

import { BUILTIN_DECKS, BUILTIN_READING_DECK } from './sampleData.js';
import { detectDeckType } from './utils.js';

const DECKS_KEY = 'blankly_decks_v1';
const THEME_KEY = 'blankly_theme_v1';
const PROFILE_KEY = 'blankly_profile_v2';
const PROFILES_DATA_KEY = 'blankly_profiles_data_v2';
const MAX_HISTORY_ITEMS = 50;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Could not persist ${key}:`, err);
  }
}

/* ==========================================================================
   Learner Profile & Per-Profile Progress / History
   ========================================================================== */

export function getActiveProfileName() {
  try {
    const name = localStorage.getItem(PROFILE_KEY);
    return name && name.trim() ? name.trim() : 'Khách';
  } catch {
    return 'Khách';
  }
}

export function setActiveProfileName(name) {
  const clean = (name || '').trim() || 'Khách';
  try {
    localStorage.setItem(PROFILE_KEY, clean);
  } catch {
    // ignore storage errors
  }
  const store = readJson(PROFILES_DATA_KEY, {});
  if (!store[clean]) {
    store[clean] = { deckStats: {}, history: [], createdAt: new Date().toISOString() };
    writeJson(PROFILES_DATA_KEY, store);
  }
  return clean;
}

export function getAllProfileNames() {
  const store = readJson(PROFILES_DATA_KEY, {});
  const names = Object.keys(store);
  const active = getActiveProfileName();
  if (!names.includes(active)) names.unshift(active);
  return names;
}

function getProfileBucket(profileName = getActiveProfileName()) {
  const store = readJson(PROFILES_DATA_KEY, {});
  if (!store[profileName]) {
    store[profileName] = { deckStats: {}, history: [], createdAt: new Date().toISOString() };
  }
  return { store, bucket: store[profileName] };
}

export function getDeckStatsForProfile(deckId, profileName = getActiveProfileName()) {
  const { bucket } = getProfileBucket(profileName);
  return bucket.deckStats?.[deckId] || { attempts: 0, bestPercent: null, lastPracticedAt: null };
}

export function getAttemptHistory(profileName = getActiveProfileName()) {
  const { bucket } = getProfileBucket(profileName);
  return Array.isArray(bucket.history) ? bucket.history : [];
}

export function clearAttemptHistory(profileName = getActiveProfileName()) {
  const { store, bucket } = getProfileBucket(profileName);
  bucket.history = [];
  bucket.deckStats = {};
  writeJson(PROFILES_DATA_KEY, store);
}

export function recordDeckAttempt(deck, summary, scopeLabel = '') {
  const profileName = getActiveProfileName();
  const { store, bucket } = getProfileBucket(profileName);

  // Update per-deck stats
  if (summary.gradedCount > 0) {
    const prev = bucket.deckStats[deck.id] || { attempts: 0, bestPercent: null, lastPracticedAt: null };
    bucket.deckStats[deck.id] = {
      attempts: (prev.attempts || 0) + 1,
      bestPercent: prev.bestPercent === null ? summary.percent : Math.max(prev.bestPercent, summary.percent),
      lastScore: `${summary.correct}/${summary.gradedCount}`,
      lastPracticedAt: new Date().toISOString(),
    };
  }

  // Append to attempt history log
  const entry = {
    id: `att_${Date.now().toString(36)}`,
    deckId: deck.id,
    deckTitle: deck.title,
    scopeLabel: scopeLabel || `${summary.total} câu`,
    correct: summary.correct,
    wrong: summary.wrong,
    gradedCount: summary.gradedCount,
    total: summary.total,
    percent: summary.percent,
    durationMs: summary.durationMs,
    finishedAt: new Date().toISOString(),
  };

  bucket.history = [entry, ...(bucket.history || [])].slice(0, MAX_HISTORY_ITEMS);
  writeJson(PROFILES_DATA_KEY, store);
  return entry;
}

/* ==========================================================================
   Decks Repository (Shared Published Decks + Local Admin Drafts)
   ========================================================================== */

let publishedSharedDecks = [];

export function setPublishedSharedDecks(decks) {
  publishedSharedDecks = Array.isArray(decks) ? decks : [];
}

export function getPublishedSharedDecks() {
  return publishedSharedDecks;
}

function readLocalDecks() {
  const parsed = readJson(DECKS_KEY, null);
  return Array.isArray(parsed) ? parsed : [];
}

function writeLocalDecks(decks) {
  writeJson(DECKS_KEY, decks);
}

/**
 * Returns decks visible in the current mode:
 * - Learner mode: published shared decks from data/decks.json.
 *   If no reading deck has been published yet, includes the built-in B1 Reading sample
 *   so learners can try Reading Comprehension right away (auto-hides once a real Reading CSV is published).
 * - Admin mode: published shared decks + local drafts/imports + samples when empty.
 */
export function getDecks({ adminMode = false } = {}) {
  const localDecks = readLocalDecks();
  const hasPublished = publishedSharedDecks.length > 0;
  const hasPublishedReading = publishedSharedDecks.some((d) => detectDeckType(d) === 'reading');

  let combined = [];
  if (adminMode) {
    const byId = new Map();
    for (const d of publishedSharedDecks) byId.set(d.id, d);
    for (const d of localDecks) byId.set(d.id, d);
    if (!hasPublishedReading && !localDecks.some((d) => detectDeckType(d) === 'reading')) {
      byId.set(BUILTIN_READING_DECK.id, structuredClone(BUILTIN_READING_DECK));
    }
    if (!hasPublished && localDecks.length === 0) {
      for (const d of BUILTIN_DECKS) byId.set(d.id, structuredClone(d));
    }
    combined = Array.from(byId.values());
  } else {
    if (hasPublished) {
      combined = [...publishedSharedDecks];
      if (!hasPublishedReading) {
        combined.push(structuredClone(BUILTIN_READING_DECK));
      }
    } else {
      combined = [structuredClone(BUILTIN_READING_DECK), ...structuredClone(BUILTIN_DECKS)];
    }
  }

  return combined.map((deck) => ({
    ...deck,
    stats: getDeckStatsForProfile(deck.id),
  }));
}

export function getDeckById(deckId, { adminMode = false } = {}) {
  const decks = getDecks({ adminMode });
  return decks.find((d) => d.id === deckId) || null;
}

export function saveDeck(deck) {
  const decks = readLocalDecks();
  const idx = decks.findIndex((d) => d.id === deck.id);
  const now = new Date().toISOString();

  if (idx >= 0) {
    decks[idx] = { ...decks[idx], ...deck, updatedAt: now };
  } else {
    decks.unshift({
      ...deck,
      createdAt: deck.createdAt || now,
      updatedAt: now,
    });
  }

  writeLocalDecks(decks);
  return decks;
}

export function deleteDeck(deckId) {
  const decks = readLocalDecks().filter((d) => d.id !== deckId);
  writeLocalDecks(decks);
  return decks;
}

export function updateQuestionKey(deckId, questionId, correctIndex) {
  const decks = readLocalDecks();
  const deck = decks.find((d) => d.id === deckId);
  if (!deck) return false;

  const question = deck.questions.find((q) => q.id === questionId);
  if (!question) return false;

  question.correctIndex = correctIndex;
  writeLocalDecks(decks);
  return true;
}

/* ==========================================================================
   Theme
   ========================================================================== */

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
