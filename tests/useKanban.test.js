/* ============================================================
   tests/useKanban.test.js — Vitest suite for hooks/useKanban.js
   Uses @testing-library/react renderHook + happy-dom environment
   (configured in vitest.config.js).
   ============================================================ */

import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useKanban } from '../hooks/useKanban.js';

// Clear localStorage before every test so tests are fully isolated.
beforeEach(function () {
  localStorage.clear();
});

/* ---- initial state --------------------------------------- */

describe('useKanban() — initial state', function () {
  it('exposes a state object on first render', function () {
    const { result } = renderHook(function () { return useKanban(); });
    expect(result.current.state).toBeDefined();
  });

  it('initialises with the three default columns', function () {
    const { result } = renderHook(function () { return useKanban(); });
    expect(result.current.state.columnOrder).toEqual(['todo', 'inprogress', 'done']);
  });

  it('starts with empty card lists in all columns', function () {
    const { result } = renderHook(function () { return useKanban(); });
    const { columns } = result.current.state;
    expect(columns.todo.cards).toHaveLength(0);
    expect(columns.inprogress.cards).toHaveLength(0);
    expect(columns.done.cards).toHaveLength(0);
  });

  it('exposes all required action callbacks', function () {
    const { result } = renderHook(function () { return useKanban(); });
    expect(typeof result.current.addCard).toBe('function');
    expect(typeof result.current.deleteCard).toBe('function');
    expect(typeof result.current.moveCard).toBe('function');
    expect(typeof result.current.setFilterText).toBe('function');
    expect(typeof result.current.setWipLimit).toBe('function');
    expect(typeof result.current.addAssignee).toBe('function');
    expect(typeof result.current.assignCard).toBe('function');
    expect(typeof result.current.addDependency).toBe('function');
    expect(typeof result.current.removeDependency).toBe('function');
  });

  it('exposes storageAvailable as a boolean', function () {
    const { result } = renderHook(function () { return useKanban(); });
    expect(typeof result.current.storageAvailable).toBe('boolean');
  });
});

/* ---- addCard --------------------------------------------- */

describe('useKanban() — addCard', function () {
  it('adds a card to the specified column', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () {
      result.current.addCard('todo', 'My Task', '');
    });
    expect(result.current.state.columns.todo.cards).toHaveLength(1);
  });

  it('card has the correct title', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () {
      result.current.addCard('todo', 'Fix Bug', 'Details here');
    });
    const card = result.current.state.columns.todo.cards[0];
    expect(card.title).toBe('Fix Bug');
    expect(card.description).toBe('Details here');
  });

  it('does not add to other columns', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () {
      result.current.addCard('inprogress', 'Task', '');
    });
    expect(result.current.state.columns.todo.cards).toHaveLength(0);
    expect(result.current.state.columns.done.cards).toHaveLength(0);
  });

  it('accumulates multiple cards in order', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () {
      result.current.addCard('todo', 'First', '');
      result.current.addCard('todo', 'Second', '');
    });
    expect(result.current.state.columns.todo.cards).toHaveLength(2);
    expect(result.current.state.columns.todo.cards[0].title).toBe('First');
    expect(result.current.state.columns.todo.cards[1].title).toBe('Second');
  });
});

/* ---- deleteCard ------------------------------------------ */

describe('useKanban() — deleteCard', function () {
  it('removes the card from the column', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.addCard('todo', 'To Remove', ''); });
    const cardId = result.current.state.columns.todo.cards[0].id;
    act(function () { result.current.deleteCard(cardId, 'todo'); });
    expect(result.current.state.columns.todo.cards).toHaveLength(0);
  });

  it('leaves other cards intact', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () {
      result.current.addCard('todo', 'Keep', '');
      result.current.addCard('todo', 'Delete', '');
    });
    const deleteId = result.current.state.columns.todo.cards[1].id;
    act(function () { result.current.deleteCard(deleteId, 'todo'); });
    expect(result.current.state.columns.todo.cards).toHaveLength(1);
    expect(result.current.state.columns.todo.cards[0].title).toBe('Keep');
  });
});

/* ---- moveCard -------------------------------------------- */

describe('useKanban() — moveCard', function () {
  it('moves a card from one column to another', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.addCard('todo', 'Moving Task', ''); });
    const cardId = result.current.state.columns.todo.cards[0].id;
    act(function () { result.current.moveCard(cardId, 'todo', 'inprogress'); });
    expect(result.current.state.columns.todo.cards).toHaveLength(0);
    expect(result.current.state.columns.inprogress.cards).toHaveLength(1);
  });

  it('moved card retains its title and description', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.addCard('todo', 'Title', 'Desc'); });
    const cardId = result.current.state.columns.todo.cards[0].id;
    act(function () { result.current.moveCard(cardId, 'todo', 'done'); });
    const moved = result.current.state.columns.done.cards[0];
    expect(moved.title).toBe('Title');
    expect(moved.description).toBe('Desc');
  });
});

/* ---- setFilterText --------------------------------------- */

describe('useKanban() — setFilterText', function () {
  it('updates the filter text in state', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.setFilterText('hello'); });
    expect(result.current.state.filters.text).toBe('hello');
  });

  it('clears the filter text when set to empty string', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.setFilterText('something'); });
    act(function () { result.current.setFilterText(''); });
    expect(result.current.state.filters.text).toBe('');
  });
});

/* ---- setWipLimit ----------------------------------------- */

describe('useKanban() — setWipLimit', function () {
  it('sets a WIP limit for a column', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.setWipLimit('todo', 3); });
    expect(result.current.state.wipLimits.todo).toBe(3);
  });

  it('clears a WIP limit when set to null', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.setWipLimit('inprogress', null); });
    expect(result.current.state.wipLimits.inprogress).toBeNull();
  });
});

/* ---- addAssignee ----------------------------------------- */

describe('useKanban() — addAssignee', function () {
  it('adds an assignee to the state', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.addAssignee('Alice Smith'); });
    expect(result.current.state.assignees).toHaveLength(1);
    expect(result.current.state.assignees[0].name).toBe('Alice Smith');
  });

  it('generates correct initials', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.addAssignee('Bob Jones'); });
    expect(result.current.state.assignees[0].initials).toBe('BJ');
  });

  it('ignores empty or whitespace-only names', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () { result.current.addAssignee('   '); });
    expect(result.current.state.assignees).toHaveLength(0);
  });
});

/* ---- assignCard ------------------------------------------ */

describe('useKanban() — assignCard', function () {
  it('assigns an assignee to a card', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () {
      result.current.addCard('todo', 'Task', '');
      result.current.addAssignee('Alice');
    });
    const cardId = result.current.state.columns.todo.cards[0].id;
    const assigneeId = result.current.state.assignees[0].id;
    act(function () { result.current.assignCard(cardId, 'todo', assigneeId); });
    expect(result.current.state.columns.todo.cards[0].assigneeId).toBe(assigneeId);
  });

  it('unassigns a card when passed null', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () {
      result.current.addCard('todo', 'Task', '');
      result.current.addAssignee('Alice');
    });
    const cardId = result.current.state.columns.todo.cards[0].id;
    const assigneeId = result.current.state.assignees[0].id;
    act(function () { result.current.assignCard(cardId, 'todo', assigneeId); });
    act(function () { result.current.assignCard(cardId, 'todo', null); });
    expect(result.current.state.columns.todo.cards[0].assigneeId).toBeNull();
  });
});

/* ---- addDependency / removeDependency -------------------- */

describe('useKanban() — addDependency / removeDependency', function () {
  it('adds a blocker to a card', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () {
      result.current.addCard('todo', 'Blocked', '');
      result.current.addCard('todo', 'Blocker', '');
    });
    const blockedId = result.current.state.columns.todo.cards[0].id;
    const blockerId = result.current.state.columns.todo.cards[1].id;
    act(function () { result.current.addDependency(blockedId, 'todo', blockerId); });
    expect(result.current.state.columns.todo.cards[0].blockedBy).toContain(blockerId);
  });

  it('removes a blocker from a card', function () {
    const { result } = renderHook(function () { return useKanban(); });
    act(function () {
      result.current.addCard('todo', 'Blocked', '');
      result.current.addCard('todo', 'Blocker', '');
    });
    const blockedId = result.current.state.columns.todo.cards[0].id;
    const blockerId = result.current.state.columns.todo.cards[1].id;
    act(function () { result.current.addDependency(blockedId, 'todo', blockerId); });
    act(function () { result.current.removeDependency(blockedId, 'todo', blockerId); });
    expect(result.current.state.columns.todo.cards[0].blockedBy).toHaveLength(0);
  });
});
