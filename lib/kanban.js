/* ============================================================
   lib/kanban.js — Pure Domain Layer
   No DOM, no side effects, no React.
   All functions receive state as a parameter and return new state.
   ============================================================ */

'use strict';

export const STORAGE_KEY = 'kanban_board';

export const SCHEMA_VERSION = 2;

export const COLUMN_DEFINITIONS = [
  { id: 'todo',       label: 'To Do' },
  { id: 'inprogress', label: 'In Progress' },
  { id: 'done',       label: 'Done' },
];

/**
 * Generates a unique card ID.
 * Prefers crypto.randomUUID(); falls back to timestamp + random for older environments.
 * @returns {string}
 */
export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/**
 * Returns a fresh default board state with empty columns.
 * @returns {Object}
 */
export function createDefaultState() {
  const columns = {};
  COLUMN_DEFINITIONS.forEach(function (def) {
    columns[def.id] = { id: def.id, label: def.label, cards: [] };
  });
  return {
    schemaVersion: 2,
    columns: columns,
    columnOrder: COLUMN_DEFINITIONS.map(function (def) { return def.id; }),
    filters: { text: '' },
    wipLimits: { todo: null, inprogress: 3, done: null },
    assignees: [],
  };
}

/**
 * Constructs a new card object.
 * @param {string} title
 * @param {string} description
 * @returns {Object} card
 */
export function createCard(title, description) {
  return {
    id: generateId(),
    title: title.trim(),
    description: (description || '').trim(),
    columnEnteredAt: Date.now(),
    assigneeId: null,
    blockedBy: [],
  };
}

/**
 * Returns new state with a card added to the specified column.
 * Pure — does not mutate the input state.
 * @param {Object} state
 * @param {string} columnId
 * @param {string} title
 * @param {string} description
 * @returns {Object} new state
 */
export function addCard(state, columnId, title, description) {
  const column = state.columns[columnId];
  if (!column) return state;

  const card = createCard(title, description);
  return {
    ...state,
    columns: {
      ...state.columns,
      [columnId]: {
        ...column,
        cards: [...column.cards, card],
      },
    },
  };
}

/**
 * Returns new state with the specified card removed from the column.
 * Pure — does not mutate the input state.
 * @param {Object} state
 * @param {string} cardId
 * @param {string} columnId
 * @returns {Object} new state
 */
export function deleteCard(state, cardId, columnId) {
  const column = state.columns[columnId];
  if (!column) return state;

  return {
    ...state,
    columns: {
      ...state.columns,
      [columnId]: {
        ...column,
        cards: column.cards.filter(function (c) { return c.id !== cardId; }),
      },
    },
  };
}

/**
 * Returns new state with a card moved from sourceColumnId to targetColumnId.
 * No-op if card not found or columns are invalid/identical.
 * Pure — does not mutate the input state.
 * @param {Object} state
 * @param {string} cardId
 * @param {string} sourceColumnId
 * @param {string} targetColumnId
 * @returns {Object} new state
 */
export function moveCard(state, cardId, sourceColumnId, targetColumnId) {
  const sourceColumn = state.columns[sourceColumnId];
  const targetColumn = state.columns[targetColumnId];
  if (!sourceColumn || !targetColumn || sourceColumnId === targetColumnId) return state;

  const cardIndex = sourceColumn.cards.findIndex(function (c) { return c.id === cardId; });
  if (cardIndex === -1) return state;

  const card = { ...sourceColumn.cards[cardIndex], columnEnteredAt: Date.now() };
  const newSourceCards = sourceColumn.cards.filter(function (c) { return c.id !== cardId; });
  const newTargetCards = [...targetColumn.cards, card];

  return {
    ...state,
    columns: {
      ...state.columns,
      [sourceColumnId]: {
        ...sourceColumn,
        cards: newSourceCards,
      },
      [targetColumnId]: {
        ...targetColumn,
        cards: newTargetCards,
      },
    },
  };
}

/**
 * Returns new state with board filter text updated.
 * @param {Object} state
 * @param {string} text
 * @returns {Object} new state
 */
export function setFilterText(state, text) {
  return {
    ...state,
    filters: { ...state.filters, text: text },
  };
}

/**
 * Returns new state with the WIP limit set for a column.
 * Pass null to remove the limit.
 * @param {Object} state
 * @param {string} columnId
 * @param {number|null} limit
 * @returns {Object} new state
 */
export function setWipLimit(state, columnId, limit) {
  return {
    ...state,
    wipLimits: { ...state.wipLimits, [columnId]: limit },
  };
}

// 10 preset colors for assignee avatars (round-robin by index)
const ASSIGNEE_COLORS = [
  '#ef4444','#f97316','#eab308','#22c55e','#14b8a6',
  '#3b82f6','#8b5cf6','#ec4899','#06b6d4','#84cc16',
];

function toInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('');
}

/**
 * Returns new state with a new assignee appended.
 * Generates id, initials, and color from the name.
 * @param {Object} state
 * @param {string} name
 * @returns {Object} new state
 */
export function addAssignee(state, name) {
  const trimmed = name.trim();
  if (!trimmed) return state;
  const id = generateId();
  const initials = toInitials(trimmed);
  const color = ASSIGNEE_COLORS[state.assignees.length % ASSIGNEE_COLORS.length];
  return {
    ...state,
    assignees: [...state.assignees, { id, name: trimmed, initials, color }],
  };
}

/**
 * Returns new state with a card's assigneeId updated.
 * Pass null to unassign.
 * @param {Object} state
 * @param {string} cardId
 * @param {string} columnId
 * @param {string|null} assigneeId
 * @returns {Object} new state
 */
export function assignCard(state, cardId, columnId, assigneeId) {
  const column = state.columns[columnId];
  if (!column) return state;
  const cardIndex = column.cards.findIndex(function (c) { return c.id === cardId; });
  if (cardIndex === -1) return state;
  const updatedCards = column.cards.map(function (c) {
    return c.id === cardId ? { ...c, assigneeId: assigneeId } : c;
  });
  return {
    ...state,
    columns: {
      ...state.columns,
      [columnId]: { ...column, cards: updatedCards },
    },
  };
}

/**
 * Returns new state with a blocker card added to a card's blockedBy list.
 * No-op for self-references or duplicate blockers.
 * @param {Object} state
 * @param {string} blockedCardId
 * @param {string} blockedCardColumnId
 * @param {string} blockerCardId
 * @returns {Object} new state
 */
export function addDependency(state, blockedCardId, blockedCardColumnId, blockerCardId) {
  if (blockedCardId === blockerCardId) return state;
  const column = state.columns[blockedCardColumnId];
  if (!column) return state;
  const cardIndex = column.cards.findIndex(function (c) { return c.id === blockedCardId; });
  if (cardIndex === -1) return state;
  const card = column.cards[cardIndex];
  if (card.blockedBy.includes(blockerCardId)) return state;
  const updatedCards = column.cards.map(function (c) {
    return c.id === blockedCardId ? { ...c, blockedBy: [...c.blockedBy, blockerCardId] } : c;
  });
  return {
    ...state,
    columns: {
      ...state.columns,
      [blockedCardColumnId]: { ...column, cards: updatedCards },
    },
  };
}

/**
 * Returns new state with a blocker card removed from a card's blockedBy list.
 * No-op if the blocker is not in the list.
 * @param {Object} state
 * @param {string} blockedCardId
 * @param {string} blockedCardColumnId
 * @param {string} blockerCardId
 * @returns {Object} new state
 */
/**
 * Returns new state with a card's columnEnteredAt reset to now.
 * Used by the "Snooze" quick action — restarts the age clock without moving the card.
 * @param {Object} state
 * @param {string} cardId
 * @param {string} columnId
 * @returns {Object} new state
 */
export function snoozeCard(state, cardId, columnId) {
  const column = state.columns[columnId];
  if (!column) return state;
  const updatedCards = column.cards.map(function (c) {
    return c.id === cardId ? { ...c, columnEnteredAt: Date.now() } : c;
  });
  return {
    ...state,
    columns: {
      ...state.columns,
      [columnId]: { ...column, cards: updatedCards },
    },
  };
}

export function removeDependency(state, blockedCardId, blockedCardColumnId, blockerCardId) {
  const column = state.columns[blockedCardColumnId];
  if (!column) return state;
  const cardIndex = column.cards.findIndex(function (c) { return c.id === blockedCardId; });
  if (cardIndex === -1) return state;
  const updatedCards = column.cards.map(function (c) {
    return c.id === blockedCardId ? { ...c, blockedBy: c.blockedBy.filter(function (id) { return id !== blockerCardId; }) } : c;
  });
  return {
    ...state,
    columns: {
      ...state.columns,
      [blockedCardColumnId]: { ...column, cards: updatedCards },
    },
  };
}
