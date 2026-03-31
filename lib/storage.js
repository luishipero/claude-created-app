/* ============================================================
   lib/storage.js — Persistence Layer
   All localStorage calls are guarded with typeof window !== 'undefined'
   to ensure SSR compatibility with Next.js.
   ============================================================ */

'use strict';

import { STORAGE_KEY, createDefaultState, COLUMN_DEFINITIONS, SCHEMA_VERSION } from './kanban.js';

/**
 * Tests whether localStorage is available and writable.
 * Returns false in SSR (no window) and in private/incognito mode.
 * @returns {boolean}
 */
export function checkStorageAvailability() {
  if (typeof window === 'undefined') return false;
  try {
    const testKey = '__kanban_test__';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
    return true;
  } catch (_e) {
    return false;
  }
}

/**
 * Serializes the board state to localStorage.
 * No-op on the server (typeof window === 'undefined').
 * Throws if storage is unavailable (e.g. quota exceeded) — caller is responsible
 * for catching and updating UI feedback.
 * @param {Object} state
 */
export function saveState(state) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function migrate(parsed) {
  const v = parsed.schemaVersion || 1;
  if (v === SCHEMA_VERSION) return parsed;

  // v1 → v2: add missing top-level fields
  const migrated = Object.assign({
    filters: { text: '' },
    wipLimits: { todo: null, inprogress: 3, done: null },
    assignees: [],
  }, parsed, { schemaVersion: 2 });

  // add missing card fields
  Object.keys(migrated.columns).forEach(function (colId) {
    migrated.columns[colId].cards = migrated.columns[colId].cards.map(function (c) {
      return Object.assign({ columnEnteredAt: Date.now(), assigneeId: null, blockedBy: [] }, c);
    });
  });
  return migrated;
}

/**
 * Loads board state from localStorage.
 * Returns null on the server (SSR).
 * Returns createDefaultState() on missing or corrupt data.
 * Validates top-level shape and ensures all expected columns exist.
 * @returns {Object|null}
 */
export function loadState() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();

    const parsed = JSON.parse(raw);

    // Basic shape validation
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.columns ||
      !Array.isArray(parsed.columnOrder)
    ) {
      return createDefaultState();
    }

    // Build a new columns object rather than mutating parsed in place.
    // This avoids surprising callers that may hold a reference to the same object.
    const repairedColumns = Object.assign({}, parsed.columns);

    // Ensure every expected column exists (handles partial corruption)
    COLUMN_DEFINITIONS.forEach(function (def) {
      if (!repairedColumns[def.id]) {
        repairedColumns[def.id] = { id: def.id, label: def.label, cards: [] };
      } else {
        // Shallow-copy the column before patching its cards array
        repairedColumns[def.id] = Object.assign({}, repairedColumns[def.id]);
      }

      if (!Array.isArray(repairedColumns[def.id].cards)) {
        repairedColumns[def.id].cards = [];
      } else {
        // Card-level validation: drop any card objects missing required fields.
        // Prevents corrupt localStorage data from reaching the render tree.
        repairedColumns[def.id].cards = repairedColumns[def.id].cards.filter(function (c) {
          return c && typeof c.id === 'string' && typeof c.title === 'string';
        });
      }
    });

    const repaired = Object.assign({}, parsed, { columns: repairedColumns });
    return migrate(repaired);
  } catch (_e) {
    return createDefaultState();
  }
}
