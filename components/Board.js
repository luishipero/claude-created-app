/* ============================================================
   components/Board.js — Board Shell
   Renders the app header, filter input, optional storage warning,
   health bar, keyboard listener, and all columns.
   ============================================================ */

import { useState, useEffect, useCallback } from 'react';
import Column from './Column.js';
import styles from '../styles/Board.module.css';

const THEME_KEY = 'kanban_theme';

// Days threshold for "overdue" — must match Card.js getAgeLabel
const OVERDUE_DAYS = 8;

/**
 * @param {{
 *   state: Object,
 *   addCard: Function,
 *   deleteCard: Function,
 *   moveCard: Function,
 *   setFilterText: Function,
 *   setWipLimit: Function,
 *   addAssignee: Function,
 *   assignCard: Function,
 *   addDependency: Function,
 *   removeDependency: Function,
 *   snoozeCard: Function,
 *   storageAvailable: boolean,
 * }} props
 */
export default function Board({
  state,
  addCard,
  deleteCard,
  moveCard,
  setFilterText,
  setWipLimit,
  addAssignee,
  assignCard,
  addDependency,
  removeDependency,
  snoozeCard,
  storageAvailable,
}) {
  const [newAssigneeName, setNewAssigneeName] = useState('');
  // US-04: which column to force-open (set by keyboard shortcut)
  const [keyboardOpenColumn, setKeyboardOpenColumn] = useState(null);
  // Theme: 'dark' (default) or 'light'
  const [theme, setTheme] = useState('dark');

  // Load persisted theme on mount and apply to <html>
  useEffect(function () {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(THEME_KEY) : null;
    const initial = saved === 'light' ? 'light' : 'dark';
    setTheme(initial);
    document.documentElement.setAttribute('data-theme', initial);
  }, []);

  function handleThemeToggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch (_e) { /* ignore */ }
  }

  const filterText = state.filters ? state.filters.text : '';

  function handleAddAssignee(e) {
    e.preventDefault();
    if (newAssigneeName.trim()) {
      addAssignee(newAssigneeName.trim());
      setNewAssigneeName('');
    }
  }

  // Build a flat list of all cards across all columns (for dependency picker)
  const allCards = state.columnOrder.flatMap(function (colId) {
    return (state.columns[colId] ? state.columns[colId].cards : []).map(function (c) {
      return { ...c, columnId: colId };
    });
  });

  // US-04: global keyboard handler — '1'/'2'/'3' open column form when no input focused
  const handleKeyDown = useCallback(function (e) {
    // Ignore when typing in an input/textarea/select
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    // Ignore when modifier keys are held
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    const colIndex = parseInt(e.key, 10) - 1;
    if (colIndex >= 0 && colIndex < state.columnOrder.length) {
      e.preventDefault();
      setKeyboardOpenColumn(state.columnOrder[colIndex]);
    }
  }, [state.columnOrder]);

  useEffect(function () {
    document.addEventListener('keydown', handleKeyDown);
    return function () { document.removeEventListener('keydown', handleKeyDown); };
  }, [handleKeyDown]);

  const handleForceOpenDone = useCallback(function () {
    setKeyboardOpenColumn(null);
  }, []);

  // US-03: compute board health metrics from state
  const healthStats = (function () {
    let blocked = 0;
    let overdue = 0;
    let wipViolations = 0;
    const now = Date.now();

    state.columnOrder.forEach(function (colId) {
      const column = state.columns[colId];
      if (!column) return;

      column.cards.forEach(function (card) {
        if (card.blockedBy && card.blockedBy.length > 0) blocked++;
        if (card.columnEnteredAt) {
          const days = Math.floor((now - card.columnEnteredAt) / 86400000);
          if (days >= OVERDUE_DAYS) overdue++;
        }
      });

      const wipLimit = state.wipLimits ? state.wipLimits[colId] : null;
      if (wipLimit != null && column.cards.length >= wipLimit) wipViolations++;
    });

    return { blocked, overdue, wipViolations };
  })();

  const hasIssues = healthStats.blocked > 0 || healthStats.overdue > 0 || healthStats.wipViolations > 0;

  return (
    <>
      <header className="app-header">
        <h1 className="app-title">Kanban Board</h1>
        <p className="app-subtitle">Your tasks, organized.</p>
        <button
          className="theme-toggle"
          onClick={handleThemeToggle}
          aria-label={'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode'}
          type="button"
        >
          <span className="theme-toggle-icon">{theme === 'dark' ? '☀' : '☾'}</span>
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </header>

      {/* Board toolbar: filter + assignee manager */}
      <div className={styles.toolbar}>
        <input
          type="search"
          placeholder="Filter cards…"
          value={filterText}
          onChange={function (e) { setFilterText(e.target.value); }}
          className={styles.filterInput}
          aria-label="Filter cards by title or description"
        />

        <div className={styles.assigneeManager}>
          {state.assignees && state.assignees.length > 0 && (
            <div className={styles.assigneeList} aria-label="Team members">
              {state.assignees.map(function (a) {
                return (
                  <span
                    key={a.id}
                    className={styles.assigneeChip}
                    style={{ background: a.color }}
                    title={a.name}
                  >
                    {a.initials}
                  </span>
                );
              })}
            </div>
          )}
          <form onSubmit={handleAddAssignee} className={styles.addAssigneeForm}>
            <input
              type="text"
              placeholder="Add person…"
              value={newAssigneeName}
              onChange={function (e) { setNewAssigneeName(e.target.value); }}
              className={styles.addAssigneeInput}
              aria-label="New team member name"
            />
            <button type="submit" className={styles.addAssigneeBtn} aria-label="Add team member">
              +
            </button>
          </form>
        </div>
      </div>

      {/* Workload summary — shown when there are assignees */}
      {state.assignees && state.assignees.length > 0 && (
        <div className={styles.workloadBar} aria-label="Workload summary">
          {(function () {
            const nonDoneColIds = state.columnOrder.filter(function (id) { return id !== 'done'; });
            const counts = {};
            state.assignees.forEach(function (a) { counts[a.id] = 0; });
            let unassigned = 0;
            nonDoneColIds.forEach(function (colId) {
              (state.columns[colId] ? state.columns[colId].cards : []).forEach(function (c) {
                if (c.assigneeId && counts[c.assigneeId] !== undefined) {
                  counts[c.assigneeId]++;
                } else {
                  unassigned++;
                }
              });
            });
            return (
              <>
                {state.assignees.map(function (a) {
                  return (
                    <span key={a.id} className={styles.workloadItem}>
                      <span className={styles.workloadAvatar} style={{ background: a.color }}>{a.initials}</span>
                      {a.name.split(' ')[0]} ({counts[a.id]})
                    </span>
                  );
                })}
                <span className={styles.workloadItem}>Unassigned ({unassigned})</span>
              </>
            );
          })()}
        </div>
      )}

      {/* US-03: Board Health Bar */}
      <div
        className={styles.healthBar + (hasIssues ? ' ' + styles.healthBarActive : '')}
        aria-label="Board health"
      >
        <span className={styles.healthLabel}>Board health</span>
        <span
          className={styles.healthStat + (healthStats.blocked > 0 ? ' ' + styles.healthStatDanger : ' ' + styles.healthStatOk)}
          title="Cards blocked by a dependency"
        >
          ⊘ {healthStats.blocked} blocked
        </span>
        <span
          className={styles.healthStat + (healthStats.wipViolations > 0 ? ' ' + styles.healthStatWarn : ' ' + styles.healthStatOk)}
          title="Columns exceeding WIP limit"
        >
          ⚠ {healthStats.wipViolations} WIP over
        </span>
        <span
          className={styles.healthStat + (healthStats.overdue > 0 ? ' ' + styles.healthStatDanger : ' ' + styles.healthStatOk)}
          title={'Cards in column for ' + OVERDUE_DAYS + '+ days'}
        >
          ⏱ {healthStats.overdue} overdue
        </span>
        <span className={styles.healthHint} aria-hidden="true">
          Press 1 · 2 · 3 to add a card
        </span>
      </div>

      {!storageAvailable && (
        <div className="storage-warning" role="alert">
          localStorage is unavailable. Changes will not be saved after you close this tab.
        </div>
      )}

      <main className="board" id="board">
        {state.columnOrder.map(function (columnId, colIndex) {
          const column = state.columns[columnId];
          if (!column) return null;
          const moveTargets = state.columnOrder
            .filter(function (id) { return id !== columnId; })
            .map(function (id) { return { id: id, label: state.columns[id].label }; });

          // Apply filter to cards for display
          const lower = filterText.toLowerCase();
          const visibleCards = filterText
            ? column.cards.filter(function (c) {
                return c.title.toLowerCase().includes(lower) ||
                  (c.description && c.description.toLowerCase().includes(lower));
              })
            : column.cards;

          const wipLimit = state.wipLimits ? (state.wipLimits[columnId] !== undefined ? state.wipLimits[columnId] : null) : null;

          return (
            <Column
              key={columnId}
              column={{ ...column, cards: visibleCards }}
              totalCards={column.cards.length}
              wipLimit={wipLimit}
              moveTargets={moveTargets}
              assignees={state.assignees || []}
              allCards={allCards}
              keyboardShortcut={String(colIndex + 1)}
              forceOpen={keyboardOpenColumn === columnId}
              onForceOpenDone={handleForceOpenDone}
              onAddCard={addCard}
              onDeleteCard={deleteCard}
              onMoveCard={moveCard}
              onAssignCard={assignCard}
              onAddDependency={addDependency}
              onRemoveDependency={removeDependency}
              onSnoozeCard={snoozeCard}
            />
          );
        })}
      </main>
    </>
  );
}
