/* ============================================================
   tests/storage.test.js — Vitest suite for lib/storage.js
   Requires happy-dom environment (set in vitest.config.js) so
   that window and localStorage are available.
   ============================================================ */

import { describe, it, expect, beforeEach } from 'vitest';
import { checkStorageAvailability, saveState, loadState } from '../lib/storage.js';
import { createDefaultState, STORAGE_KEY } from '../lib/kanban.js';

// Clear storage before every test for a clean slate.
beforeEach(function () {
  localStorage.clear();
});

/* ---- checkStorageAvailability ---------------------------- */

describe('checkStorageAvailability()', function () {
  it('returns true in a browser-like environment with localStorage', function () {
    expect(checkStorageAvailability()).toBe(true);
  });
});

/* ---- saveState ------------------------------------------- */

describe('saveState()', function () {
  it('writes JSON to localStorage under the correct key', function () {
    const state = createDefaultState();
    saveState(state);
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw)).toMatchObject({ schemaVersion: 2 });
  });

  it('overwrites a previous save', function () {
    const state1 = createDefaultState();
    saveState(state1);

    // Mutate a copy and save again
    const state2 = { ...state1, schemaVersion: 99 };
    saveState(state2);

    const loaded = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(loaded.schemaVersion).toBe(99);
  });

  it('serializes all top-level state keys', function () {
    const state = createDefaultState();
    saveState(state);
    const loaded = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(loaded).toHaveProperty('columns');
    expect(loaded).toHaveProperty('columnOrder');
    expect(loaded).toHaveProperty('filters');
    expect(loaded).toHaveProperty('wipLimits');
    expect(loaded).toHaveProperty('assignees');
  });
});

/* ---- loadState — happy path ------------------------------ */

describe('loadState() — happy path', function () {
  it('returns createDefaultState() when nothing is saved', function () {
    const state = loadState();
    expect(state.columnOrder).toEqual(['todo', 'inprogress', 'done']);
    expect(state.schemaVersion).toBe(2);
  });

  it('round-trips a saved state correctly', function () {
    const original = createDefaultState();
    saveState(original);
    const loaded = loadState();
    expect(loaded.columnOrder).toEqual(original.columnOrder);
    expect(loaded.schemaVersion).toBe(original.schemaVersion);
    expect(Object.keys(loaded.columns)).toEqual(Object.keys(original.columns));
  });

  it('preserves cards across a save/load cycle', function () {
    // Build state manually (bypassing the hook)
    const state = createDefaultState();
    state.columns.todo.cards.push({
      id: 'card-1',
      title: 'Persisted Task',
      description: 'details',
      columnEnteredAt: Date.now(),
      assigneeId: null,
      blockedBy: [],
    });
    saveState(state);

    const loaded = loadState();
    expect(loaded.columns.todo.cards).toHaveLength(1);
    expect(loaded.columns.todo.cards[0].title).toBe('Persisted Task');
  });

  it('preserves assignees across a save/load cycle', function () {
    const state = createDefaultState();
    state.assignees.push({ id: 'a1', name: 'Alice', initials: 'A', color: '#ff0000' });
    saveState(state);

    const loaded = loadState();
    expect(loaded.assignees).toHaveLength(1);
    expect(loaded.assignees[0].name).toBe('Alice');
  });

  it('preserves WIP limits across a save/load cycle', function () {
    const state = createDefaultState();
    state.wipLimits.todo = 5;
    saveState(state);

    const loaded = loadState();
    expect(loaded.wipLimits.todo).toBe(5);
  });
});

/* ---- loadState — corruption recovery --------------------- */

describe('loadState() — corruption recovery', function () {
  it('returns default state when localStorage contains invalid JSON', function () {
    localStorage.setItem(STORAGE_KEY, '{ invalid json %%%');
    const state = loadState();
    expect(state.columnOrder).toEqual(['todo', 'inprogress', 'done']);
  });

  it('returns default state when stored object has no columns key', function () {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 2 }));
    const state = loadState();
    expect(state.columnOrder).toEqual(['todo', 'inprogress', 'done']);
  });

  it('returns default state when columnOrder is not an array', function () {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ columns: {}, columnOrder: 'bad', schemaVersion: 2 }),
    );
    const state = loadState();
    expect(state.columnOrder).toEqual(['todo', 'inprogress', 'done']);
  });

  it('returns default state when stored value is null', function () {
    localStorage.setItem(STORAGE_KEY, 'null');
    const state = loadState();
    expect(state.columnOrder).toEqual(['todo', 'inprogress', 'done']);
  });

  it('rebuilds a missing column without losing other columns', function () {
    // Save valid state then manually remove one column
    const state = createDefaultState();
    state.columns.todo.cards.push({
      id: 'c1', title: 'Stay', description: '',
      columnEnteredAt: Date.now(), assigneeId: null, blockedBy: [],
    });
    const partial = { ...state, columns: { todo: state.columns.todo, inprogress: state.columns.inprogress } };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(partial));

    const loaded = loadState();
    // done column should be rebuilt empty
    expect(loaded.columns.done).toBeDefined();
    expect(loaded.columns.done.cards).toHaveLength(0);
    // todo column should be intact
    expect(loaded.columns.todo.cards).toHaveLength(1);
  });

  it('drops cards with missing id field', function () {
    const state = createDefaultState();
    state.columns.todo.cards.push(
      { title: 'No ID card', description: '', columnEnteredAt: Date.now(), assigneeId: null, blockedBy: [] },
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    const loaded = loadState();
    expect(loaded.columns.todo.cards).toHaveLength(0);
  });

  it('drops cards with missing title field', function () {
    const state = createDefaultState();
    state.columns.todo.cards.push(
      { id: 'c99', description: '', columnEnteredAt: Date.now(), assigneeId: null, blockedBy: [] },
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    const loaded = loadState();
    expect(loaded.columns.todo.cards).toHaveLength(0);
  });

  it('treats a non-array cards field as an empty array', function () {
    const raw = {
      schemaVersion: 2,
      columnOrder: ['todo', 'inprogress', 'done'],
      columns: {
        todo:       { id: 'todo',       label: 'To Do',       cards: 'oops' },
        inprogress: { id: 'inprogress', label: 'In Progress', cards: [] },
        done:       { id: 'done',       label: 'Done',        cards: [] },
      },
      filters: { text: '' },
      wipLimits: { todo: null, inprogress: 3, done: null },
      assignees: [],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const loaded = loadState();
    expect(Array.isArray(loaded.columns.todo.cards)).toBe(true);
    expect(loaded.columns.todo.cards).toHaveLength(0);
  });
});

/* ---- loadState — migration (v1 → v2) --------------------- */

describe('loadState() — v1 → v2 migration', function () {
  it('upgrades schemaVersion from 1 to 2', function () {
    const v1 = {
      schemaVersion: 1,
      columnOrder: ['todo', 'inprogress', 'done'],
      columns: {
        todo:       { id: 'todo',       label: 'To Do',       cards: [] },
        inprogress: { id: 'inprogress', label: 'In Progress', cards: [] },
        done:       { id: 'done',       label: 'Done',        cards: [] },
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v1));

    const loaded = loadState();
    expect(loaded.schemaVersion).toBe(2);
  });

  it('adds missing top-level fields during migration', function () {
    const v1 = {
      schemaVersion: 1,
      columnOrder: ['todo', 'inprogress', 'done'],
      columns: {
        todo:       { id: 'todo',       label: 'To Do',       cards: [] },
        inprogress: { id: 'inprogress', label: 'In Progress', cards: [] },
        done:       { id: 'done',       label: 'Done',        cards: [] },
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v1));

    const loaded = loadState();
    expect(loaded.filters).toBeDefined();
    expect(loaded.wipLimits).toBeDefined();
    expect(Array.isArray(loaded.assignees)).toBe(true);
  });

  it('patches existing v1 cards with missing fields during migration', function () {
    const v1 = {
      schemaVersion: 1,
      columnOrder: ['todo', 'inprogress', 'done'],
      columns: {
        todo: {
          id: 'todo', label: 'To Do',
          cards: [{ id: 'c1', title: 'Old Card', description: '' }],
        },
        inprogress: { id: 'inprogress', label: 'In Progress', cards: [] },
        done:       { id: 'done',       label: 'Done',        cards: [] },
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v1));

    const loaded = loadState();
    const card = loaded.columns.todo.cards[0];
    expect(card.columnEnteredAt).toBeDefined();
    expect(card.assigneeId).toBeNull();
    expect(Array.isArray(card.blockedBy)).toBe(true);
  });
});
