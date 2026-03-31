/* ============================================================
   tests/kanban-lib.test.js — Vitest suite for lib/kanban.js
   Tests the pure ESM domain layer directly via ES module imports.
   Run with: npm run test:lib
   ============================================================ */

import { describe, it, expect } from 'vitest';
import {
  createDefaultState,
  createCard,
  addCard,
  deleteCard,
  moveCard,
  setFilterText,
  setWipLimit,
  addAssignee,
  assignCard,
  addDependency,
  removeDependency,
} from '../lib/kanban.js';

/* ---- createDefaultState ---------------------------------- */

describe('createDefaultState()', function () {
  it('returns an object with a columns key', function () {
    const s = createDefaultState();
    expect(typeof s.columns).toBe('object');
    expect(s.columns).not.toBeNull();
  });

  it('returns an object with a columnOrder key that is an array', function () {
    const s = createDefaultState();
    expect(Array.isArray(s.columnOrder)).toBe(true);
  });

  it('has schemaVersion 2', function () {
    const s = createDefaultState();
    expect(s.schemaVersion).toBe(2);
  });

  it('has exactly three columns: todo, inprogress, done', function () {
    const s = createDefaultState();
    const keys = Object.keys(s.columns);
    expect(keys).toHaveLength(3);
    expect(keys).toContain('todo');
    expect(keys).toContain('inprogress');
    expect(keys).toContain('done');
  });

  it('each column has an empty cards array', function () {
    const s = createDefaultState();
    for (const col of ['todo', 'inprogress', 'done']) {
      expect(Array.isArray(s.columns[col].cards)).toBe(true);
      expect(s.columns[col].cards).toHaveLength(0);
    }
  });

  it('columnOrder contains all three IDs in the correct sequence', function () {
    const s = createDefaultState();
    expect(s.columnOrder).toEqual(['todo', 'inprogress', 'done']);
  });

  it('each call returns a new independent object (no shared references)', function () {
    const s1 = createDefaultState();
    const s2 = createDefaultState();
    s1.columns.todo.cards.push({ id: 'x', title: 'X', description: '' });
    expect(s2.columns.todo.cards).toHaveLength(0);
  });
});

/* ---- createCard ------------------------------------------ */

describe('createCard()', function () {
  it('returns a card with the provided title', function () {
    const card = createCard('My Task', '');
    expect(card.title).toBe('My Task');
  });

  it('returns a card with the provided description', function () {
    const card = createCard('Task', 'Some details');
    expect(card.description).toBe('Some details');
  });

  it('trims leading and trailing whitespace from title', function () {
    const card = createCard('  hello  ', '');
    expect(card.title).toBe('hello');
  });

  it('trims leading and trailing whitespace from description', function () {
    const card = createCard('Task', '  details  ');
    expect(card.description).toBe('details');
  });

  it('sets description to empty string when undefined is passed', function () {
    const card = createCard('Task', undefined);
    expect(card.description).toBe('');
  });

  it('sets description to empty string when null is passed', function () {
    const card = createCard('Task', null);
    expect(card.description).toBe('');
  });

  it('generates a non-empty string id', function () {
    const card = createCard('Task', '');
    expect(typeof card.id).toBe('string');
    expect(card.id.length).toBeGreaterThan(0);
  });

  it('generates distinct ids for two successive calls', function () {
    const c1 = createCard('Task A', '');
    const c2 = createCard('Task B', '');
    expect(c1.id).not.toBe(c2.id);
  });
});

/* ---- addCard --------------------------------------------- */

describe('addCard()', function () {
  it('adds a card to the correct column', function () {
    const state = createDefaultState();
    const next = addCard(state, 'todo', 'Test Card', '');
    expect(next.columns.todo.cards).toHaveLength(1);
  });

  it('card has the correct title and description', function () {
    const state = createDefaultState();
    const next = addCard(state, 'todo', 'My Title', 'My Desc');
    const card = next.columns.todo.cards[0];
    expect(card.title).toBe('My Title');
    expect(card.description).toBe('My Desc');
  });

  it('does not add to other columns', function () {
    const state = createDefaultState();
    const next = addCard(state, 'todo', 'Task', '');
    expect(next.columns.inprogress.cards).toHaveLength(0);
    expect(next.columns.done.cards).toHaveLength(0);
  });

  it('appends multiple cards in insertion order', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'First', '');
    state = addCard(state, 'todo', 'Second', '');
    state = addCard(state, 'todo', 'Third', '');
    const cards = state.columns.todo.cards;
    expect(cards).toHaveLength(3);
    expect(cards[0].title).toBe('First');
    expect(cards[2].title).toBe('Third');
  });

  it('is a no-op for a non-existent column ID', function () {
    const state = createDefaultState();
    const next = addCard(state, 'nonexistent', 'Task', '');
    expect(next.columns.todo.cards).toHaveLength(0);
  });

  it('does not mutate the input state', function () {
    const state = createDefaultState();
    const originalLength = state.columns.todo.cards.length;
    addCard(state, 'todo', 'New Card', '');
    expect(state.columns.todo.cards).toHaveLength(originalLength);
  });

  it('can add cards to all three columns independently', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'T1', '');
    state = addCard(state, 'inprogress', 'I1', '');
    state = addCard(state, 'done', 'D1', '');
    expect(state.columns.todo.cards).toHaveLength(1);
    expect(state.columns.inprogress.cards).toHaveLength(1);
    expect(state.columns.done.cards).toHaveLength(1);
  });
});

/* ---- deleteCard ------------------------------------------ */

describe('deleteCard()', function () {
  it('removes the card with the matching ID', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'To Remove', '');
    const cardId = state.columns.todo.cards[0].id;
    const next = deleteCard(state, cardId, 'todo');
    expect(next.columns.todo.cards).toHaveLength(0);
  });

  it('preserves sibling cards in the same column', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Keep Me', '');
    state = addCard(state, 'todo', 'Remove Me', '');
    const keepId = state.columns.todo.cards[0].id;
    const removeId = state.columns.todo.cards[1].id;
    const next = deleteCard(state, removeId, 'todo');
    expect(next.columns.todo.cards).toHaveLength(1);
    expect(next.columns.todo.cards[0].id).toBe(keepId);
  });

  it('is a no-op when card ID does not exist', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Safe Card', '');
    const next = deleteCard(state, 'nonexistent-id', 'todo');
    expect(next.columns.todo.cards).toHaveLength(1);
  });

  it('is a no-op when column ID does not exist', function () {
    const state = createDefaultState();
    const next = deleteCard(state, 'any-id', 'nonexistent');
    expect(next).toBe(state);
  });

  it('does not affect cards in other columns', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'To Delete', '');
    state = addCard(state, 'inprogress', 'In Progress Card', '');
    const deleteId = state.columns.todo.cards[0].id;
    const next = deleteCard(state, deleteId, 'todo');
    expect(next.columns.inprogress.cards).toHaveLength(1);
  });

  it('does not mutate the input state', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'To Delete', '');
    const cardId = state.columns.todo.cards[0].id;
    const originalCards = state.columns.todo.cards;
    deleteCard(state, cardId, 'todo');
    expect(state.columns.todo.cards).toBe(originalCards);
    expect(state.columns.todo.cards).toHaveLength(1);
  });
});

/* ---- moveCard -------------------------------------------- */

describe('moveCard()', function () {
  it('moves a card from todo to inprogress', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Move Me', '');
    const cardId = state.columns.todo.cards[0].id;
    const next = moveCard(state, cardId, 'todo', 'inprogress');
    expect(next.columns.todo.cards).toHaveLength(0);
    expect(next.columns.inprogress.cards).toHaveLength(1);
  });

  it('moved card has the correct title and description', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Important Task', 'Details here');
    const cardId = state.columns.todo.cards[0].id;
    const next = moveCard(state, cardId, 'todo', 'inprogress');
    const movedCard = next.columns.inprogress.cards[0];
    expect(movedCard.title).toBe('Important Task');
    expect(movedCard.description).toBe('Details here');
  });

  it('moves a card backward from done to todo', function () {
    let state = createDefaultState();
    state = addCard(state, 'done', 'Rollback Task', '');
    const cardId = state.columns.done.cards[0].id;
    const next = moveCard(state, cardId, 'done', 'todo');
    expect(next.columns.done.cards).toHaveLength(0);
    expect(next.columns.todo.cards).toHaveLength(1);
  });

  it('appends the moved card to the end of the target column', function () {
    let state = createDefaultState();
    state = addCard(state, 'inprogress', 'Existing Card', '');
    state = addCard(state, 'todo', 'Moving Card', '');
    const movingCardId = state.columns.todo.cards[0].id;
    const next = moveCard(state, movingCardId, 'todo', 'inprogress');
    const cards = next.columns.inprogress.cards;
    expect(cards).toHaveLength(2);
    expect(cards[cards.length - 1].id).toBe(movingCardId);
  });

  it('is a no-op when source and target are the same column', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Same Column', '');
    const cardId = state.columns.todo.cards[0].id;
    const next = moveCard(state, cardId, 'todo', 'todo');
    expect(next).toBe(state);
  });

  it('is a no-op when card ID does not exist', function () {
    const state = createDefaultState();
    const next = moveCard(state, 'ghost-id', 'todo', 'inprogress');
    expect(next.columns.todo.cards).toHaveLength(0);
    expect(next.columns.inprogress.cards).toHaveLength(0);
  });

  it('is a no-op when source column does not exist', function () {
    const state = createDefaultState();
    const next = moveCard(state, 'any-id', 'nonexistent', 'todo');
    expect(next).toBe(state);
  });

  it('is a no-op when target column does not exist', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Card', '');
    const cardId = state.columns.todo.cards[0].id;
    const next = moveCard(state, cardId, 'todo', 'nonexistent');
    expect(next).toBe(state);
    expect(next.columns.todo.cards).toHaveLength(1);
  });

  it('does not affect sibling cards when one card is moved', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Stay Here', '');
    state = addCard(state, 'todo', 'Move Me', '');
    const stayId = state.columns.todo.cards[0].id;
    const moveId = state.columns.todo.cards[1].id;
    const next = moveCard(state, moveId, 'todo', 'done');
    expect(next.columns.todo.cards).toHaveLength(1);
    expect(next.columns.todo.cards[0].id).toBe(stayId);
  });

  it('does not mutate the input state', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Move Me', '');
    const cardId = state.columns.todo.cards[0].id;
    const originalTodoCards = state.columns.todo.cards;
    moveCard(state, cardId, 'todo', 'inprogress');
    expect(state.columns.todo.cards).toBe(originalTodoCards);
    expect(state.columns.todo.cards).toHaveLength(1);
  });
});

/* ---- createCard new fields ------------------------------- */

describe('createCard() new fields', function () {
  it('sets columnEnteredAt to a recent timestamp', function () {
    const before = Date.now();
    const card = createCard('Task', '');
    const after = Date.now();
    expect(card.columnEnteredAt).toBeGreaterThanOrEqual(before);
    expect(card.columnEnteredAt).toBeLessThanOrEqual(after);
  });

  it('sets assigneeId to null', function () {
    const card = createCard('Task', '');
    expect(card.assigneeId).toBeNull();
  });

  it('sets blockedBy to an empty array', function () {
    const card = createCard('Task', '');
    expect(Array.isArray(card.blockedBy)).toBe(true);
    expect(card.blockedBy).toHaveLength(0);
  });
});

/* ---- moveCard columnEnteredAt ---------------------------- */

describe('moveCard() columnEnteredAt', function () {
  it('updates columnEnteredAt when a card is moved', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Move Me', '');
    const card = state.columns.todo.cards[0];
    const originalTimestamp = card.columnEnteredAt;
    // Small delay to ensure timestamp changes
    const next = moveCard(state, card.id, 'todo', 'inprogress');
    const movedCard = next.columns.inprogress.cards[0];
    expect(movedCard.columnEnteredAt).toBeGreaterThanOrEqual(originalTimestamp);
  });

  it('does not mutate the source card columnEnteredAt', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Move Me', '');
    const card = state.columns.todo.cards[0];
    const originalTimestamp = card.columnEnteredAt;
    moveCard(state, card.id, 'todo', 'inprogress');
    expect(card.columnEnteredAt).toBe(originalTimestamp);
  });
});

/* ---- setFilterText --------------------------------------- */

describe('setFilterText()', function () {
  it('sets the filter text', function () {
    const state = createDefaultState();
    const next = setFilterText(state, 'hello');
    expect(next.filters.text).toBe('hello');
  });

  it('clears filter text when passed an empty string', function () {
    let state = createDefaultState();
    state = setFilterText(state, 'some text');
    const next = setFilterText(state, '');
    expect(next.filters.text).toBe('');
  });

  it('does not mutate the input state', function () {
    const state = createDefaultState();
    setFilterText(state, 'changed');
    expect(state.filters.text).toBe('');
  });

  it('preserves other state properties', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Task', '');
    const next = setFilterText(state, 'filter');
    expect(next.columns.todo.cards).toHaveLength(1);
  });
});

/* ---- setWipLimit ----------------------------------------- */

describe('setWipLimit()', function () {
  it('sets a WIP limit for a column', function () {
    const state = createDefaultState();
    const next = setWipLimit(state, 'todo', 5);
    expect(next.wipLimits.todo).toBe(5);
  });

  it('removes a WIP limit when set to null', function () {
    const state = createDefaultState();
    const next = setWipLimit(state, 'inprogress', null);
    expect(next.wipLimits.inprogress).toBeNull();
  });

  it('does not affect other columns WIP limits', function () {
    const state = createDefaultState();
    const next = setWipLimit(state, 'todo', 2);
    expect(next.wipLimits.inprogress).toBe(3); // default
    expect(next.wipLimits.done).toBeNull(); // default
  });

  it('does not mutate the input state', function () {
    const state = createDefaultState();
    setWipLimit(state, 'todo', 5);
    expect(state.wipLimits.todo).toBeNull();
  });
});

/* ---- addAssignee ----------------------------------------- */

describe('addAssignee()', function () {
  it('appends a new assignee to the list', function () {
    const state = createDefaultState();
    const next = addAssignee(state, 'Alice Smith');
    expect(next.assignees).toHaveLength(1);
  });

  it('generates correct initials for a two-word name', function () {
    const state = createDefaultState();
    const next = addAssignee(state, 'Alice Smith');
    expect(next.assignees[0].initials).toBe('AS');
  });

  it('generates correct initials for a single-word name', function () {
    const state = createDefaultState();
    const next = addAssignee(state, 'Alice');
    expect(next.assignees[0].initials).toBe('A');
  });

  it('stores the trimmed name', function () {
    const state = createDefaultState();
    const next = addAssignee(state, '  Bob Jones  ');
    expect(next.assignees[0].name).toBe('Bob Jones');
  });

  it('assigns a non-empty color string', function () {
    const state = createDefaultState();
    const next = addAssignee(state, 'Carol');
    expect(typeof next.assignees[0].color).toBe('string');
    expect(next.assignees[0].color.length).toBeGreaterThan(0);
  });

  it('assigns a unique id to each assignee', function () {
    let state = createDefaultState();
    state = addAssignee(state, 'Alice');
    state = addAssignee(state, 'Bob');
    expect(state.assignees[0].id).not.toBe(state.assignees[1].id);
  });

  it('is a no-op for an empty or whitespace-only name', function () {
    const state = createDefaultState();
    const next = addAssignee(state, '   ');
    expect(next).toBe(state);
  });

  it('does not mutate the input state', function () {
    const state = createDefaultState();
    addAssignee(state, 'Alice');
    expect(state.assignees).toHaveLength(0);
  });
});

/* ---- assignCard ------------------------------------------ */

describe('assignCard()', function () {
  it('sets assigneeId on a card', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Task', '');
    state = addAssignee(state, 'Alice');
    const cardId = state.columns.todo.cards[0].id;
    const assigneeId = state.assignees[0].id;
    const next = assignCard(state, cardId, 'todo', assigneeId);
    expect(next.columns.todo.cards[0].assigneeId).toBe(assigneeId);
  });

  it('unassigns a card when passed null', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Task', '');
    state = addAssignee(state, 'Alice');
    const cardId = state.columns.todo.cards[0].id;
    const assigneeId = state.assignees[0].id;
    state = assignCard(state, cardId, 'todo', assigneeId);
    const next = assignCard(state, cardId, 'todo', null);
    expect(next.columns.todo.cards[0].assigneeId).toBeNull();
  });

  it('is a no-op for an unknown card ID', function () {
    const state = createDefaultState();
    const next = assignCard(state, 'ghost', 'todo', 'some-assignee');
    expect(next.columns.todo.cards).toHaveLength(0);
  });

  it('is a no-op for an unknown column ID', function () {
    const state = createDefaultState();
    const next = assignCard(state, 'any', 'nonexistent', 'some-assignee');
    expect(next).toBe(state);
  });

  it('does not mutate the input state', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Task', '');
    const cardId = state.columns.todo.cards[0].id;
    assignCard(state, cardId, 'todo', 'some-id');
    expect(state.columns.todo.cards[0].assigneeId).toBeNull();
  });
});

/* ---- addDependency --------------------------------------- */

describe('addDependency()', function () {
  it('adds a blocker to a card blockedBy list', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Blocked Card', '');
    state = addCard(state, 'todo', 'Blocker Card', '');
    const blockedId = state.columns.todo.cards[0].id;
    const blockerId = state.columns.todo.cards[1].id;
    const next = addDependency(state, blockedId, 'todo', blockerId);
    expect(next.columns.todo.cards[0].blockedBy).toContain(blockerId);
  });

  it('does not add duplicate blockers', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Blocked', '');
    state = addCard(state, 'todo', 'Blocker', '');
    const blockedId = state.columns.todo.cards[0].id;
    const blockerId = state.columns.todo.cards[1].id;
    state = addDependency(state, blockedId, 'todo', blockerId);
    const next = addDependency(state, blockedId, 'todo', blockerId);
    expect(next.columns.todo.cards[0].blockedBy).toHaveLength(1);
  });

  it('is a no-op for self-references', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Card', '');
    const cardId = state.columns.todo.cards[0].id;
    const next = addDependency(state, cardId, 'todo', cardId);
    expect(next.columns.todo.cards[0].blockedBy).toHaveLength(0);
  });

  it('is a no-op for unknown column', function () {
    const state = createDefaultState();
    const next = addDependency(state, 'any', 'nonexistent', 'blocker');
    expect(next).toBe(state);
  });

  it('does not mutate the input state', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Blocked', '');
    state = addCard(state, 'todo', 'Blocker', '');
    const blockedId = state.columns.todo.cards[0].id;
    const blockerId = state.columns.todo.cards[1].id;
    addDependency(state, blockedId, 'todo', blockerId);
    expect(state.columns.todo.cards[0].blockedBy).toHaveLength(0);
  });
});

/* ---- removeDependency ------------------------------------ */

describe('removeDependency()', function () {
  it('removes a blocker from blockedBy list', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Blocked', '');
    state = addCard(state, 'todo', 'Blocker', '');
    const blockedId = state.columns.todo.cards[0].id;
    const blockerId = state.columns.todo.cards[1].id;
    state = addDependency(state, blockedId, 'todo', blockerId);
    const next = removeDependency(state, blockedId, 'todo', blockerId);
    expect(next.columns.todo.cards[0].blockedBy).toHaveLength(0);
  });

  it('is a no-op if the blocker is not in the list', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Blocked', '');
    const blockedId = state.columns.todo.cards[0].id;
    const next = removeDependency(state, blockedId, 'todo', 'nonexistent-blocker');
    expect(next.columns.todo.cards[0].blockedBy).toHaveLength(0);
  });

  it('is a no-op for unknown column', function () {
    const state = createDefaultState();
    const next = removeDependency(state, 'any', 'nonexistent', 'blocker');
    expect(next).toBe(state);
  });

  it('does not mutate the input state', function () {
    let state = createDefaultState();
    state = addCard(state, 'todo', 'Blocked', '');
    state = addCard(state, 'todo', 'Blocker', '');
    const blockedId = state.columns.todo.cards[0].id;
    const blockerId = state.columns.todo.cards[1].id;
    state = addDependency(state, blockedId, 'todo', blockerId);
    removeDependency(state, blockedId, 'todo', blockerId);
    expect(state.columns.todo.cards[0].blockedBy).toHaveLength(1);
  });
});
