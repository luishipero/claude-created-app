/* ============================================================
   components/Column.js — Single Column
   Manages addFormOpen local state.
   Renders header (with WIP badge), card list, and add form/button.
   ============================================================ */

import { useState, useEffect } from 'react';
import Card from './Card.js';
import AddCardForm from './AddCardForm.js';
import styles from '../styles/Column.module.css';

// Presentation-only: accent colour per column ID.
const COLUMN_ACCENT_COLORS = {
  todo:       '#38bdf8',
  inprogress: '#fb923c',
  done:       '#4ade80',
};

/**
 * @param {{
 *   column: Object,
 *   totalCards: number,
 *   wipLimit: number|null,
 *   moveTargets: Array<{ id: string, label: string }>,
 *   assignees: Array,
 *   allCards: Array,
 *   keyboardShortcut: string|null,
 *   forceOpen: boolean,
 *   onForceOpenDone: Function,
 *   onAddCard: Function,
 *   onDeleteCard: Function,
 *   onMoveCard: Function,
 *   onAssignCard: Function,
 *   onAddDependency: Function,
 *   onRemoveDependency: Function,
 *   onSnoozeCard: Function,
 * }} props
 */
export default function Column({
  column,
  totalCards,
  wipLimit,
  moveTargets,
  assignees,
  allCards,
  keyboardShortcut,
  forceOpen,
  onForceOpenDone,
  onAddCard,
  onDeleteCard,
  onMoveCard,
  onAssignCard,
  onAddDependency,
  onRemoveDependency,
  onSnoozeCard,
}) {
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [wipConfirmOpen, setWipConfirmOpen] = useState(false);

  const accentColor = COLUMN_ACCENT_COLORS[column.id] || '#4b5563';
  const wipExceeded = wipLimit != null && totalCards >= wipLimit;

  // US-04: keyboard shortcut triggers form open from Board
  useEffect(function () {
    if (forceOpen) {
      setAddFormOpen(true);
      onForceOpenDone();
    }
  }, [forceOpen, onForceOpenDone]);

  function handleAddCardClick() {
    // US-01: if WIP limit exceeded, show confirmation before opening form
    if (wipExceeded) {
      setWipConfirmOpen(true);
    } else {
      setAddFormOpen(true);
    }
  }

  function handleWipConfirmProceed() {
    setWipConfirmOpen(false);
    setAddFormOpen(true);
  }

  function handleWipConfirmCancel() {
    setWipConfirmOpen(false);
  }

  function handleFormSubmit(columnId, title, description) {
    onAddCard(columnId, title, description);
    setAddFormOpen(false);
  }

  function handleFormCancel() {
    setAddFormOpen(false);
  }

  return (
    <section
      className={styles.column + (wipExceeded ? ' ' + styles.columnWipWarning : '')}
      data-column={column.id}
      aria-label={column.label + ' column'}
    >
      {/* Column Header */}
      <div className={styles['column-header']}>
        <h2
          className={styles['column-title']}
          style={{ color: accentColor }}
        >
          {column.label}
          {/* US-04: keyboard shortcut hint */}
          {keyboardShortcut && (
            <span className={styles.kbdHint} aria-hidden="true">{keyboardShortcut}</span>
          )}
        </h2>
        <span
          className={styles.wipBadge + (wipExceeded ? ' ' + styles.wipExceeded : '')}
          aria-label={totalCards + (wipLimit != null ? ' of ' + wipLimit + ' WIP limit' : '') + ' cards'}
        >
          {totalCards}{wipLimit != null ? '/' + wipLimit : ''}
        </span>
      </div>

      {/* Card List */}
      <div className={styles['card-list']} role="list">
        {column.cards.length === 0 ? (
          <p className={styles['empty-state']}>
            No tasks here
          </p>
        ) : (
          column.cards.map(function (card) {
            return (
              <Card
                key={card.id}
                card={card}
                columnId={column.id}
                moveTargets={moveTargets}
                assignees={assignees}
                allCards={allCards}
                onMoveCard={onMoveCard}
                onDeleteCard={onDeleteCard}
                onAssignCard={onAssignCard}
                onAddDependency={onAddDependency}
                onRemoveDependency={onRemoveDependency}
                onSnoozeCard={onSnoozeCard}
              />
            );
          })
        )}
      </div>

      {/* US-01: WIP Limit Confirmation Dialog */}
      {wipConfirmOpen && (
        <div className={styles.wipConfirm} role="alertdialog" aria-modal="true">
          <p className={styles.wipConfirmText}>
            This column has {totalCards}/{wipLimit} cards (WIP limit).
            Adding a new card means something else must wait.
          </p>
          <div className={styles.wipConfirmActions}>
            <button
              className={styles.wipConfirmProceed}
              onClick={handleWipConfirmProceed}
              type="button"
            >
              Add anyway
            </button>
            <button
              className={styles.wipConfirmCancel}
              onClick={handleWipConfirmCancel}
              type="button"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Add Card Form or Add Card Button */}
      {addFormOpen && (
        <AddCardForm
          columnId={column.id}
          onSubmit={handleFormSubmit}
          onCancel={handleFormCancel}
        />
      )}

      {/* Column Footer */}
      <div className={styles['column-footer']}>
        {!addFormOpen && !wipConfirmOpen && (
          <button
            className={styles['btn-add-card']}
            aria-label={'Add a card to ' + column.label}
            onClick={handleAddCardClick}
          >
            + Add a card
          </button>
        )}
      </div>
    </section>
  );
}
