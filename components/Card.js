/* ============================================================
   components/Card.js — Single Card
   Renders title, optional description, age badge, assignee avatar,
   blocked indicator, move buttons, and delete button.
   Receives pre-computed moveTargets from Column — has no knowledge of
   the full board structure.
   ============================================================ */

import { useState } from 'react';
import styles from '../styles/Card.module.css';

/**
 * Returns a human-readable age label and severity class based on
 * how long a card has been in its current column.
 * @param {number} columnEnteredAt - timestamp in ms
 * @returns {{ label: string, severity: string }}
 */
function getAgeLabel(columnEnteredAt) {
  const ms = Date.now() - columnEnteredAt;
  const days = Math.floor(ms / 86400000);
  if (days === 0) return { label: 'today', severity: 'fresh' };
  if (days === 1) return { label: '1 day', severity: 'fresh' };
  if (days <= 3) return { label: days + ' days', severity: 'aging' };
  if (days <= 7) return { label: days + ' days', severity: 'stale' };
  return { label: days + ' days', severity: 'overdue' };
}

/**
 * @param {{
 *   card: Object,
 *   columnId: string,
 *   moveTargets: Array<{ id: string, label: string }>,
 *   assignees: Array<{ id: string, name: string, initials: string, color: string }>,
 *   allCards: Array<{ id: string, title: string, columnId: string }>,
 *   onMoveCard: Function,
 *   onDeleteCard: Function,
 *   onAssignCard: Function,
 *   onAddDependency: Function,
 *   onRemoveDependency: Function,
 *   onSnoozeCard: Function,
 * }} props
 */
export default function Card({
  card,
  columnId,
  moveTargets,
  assignees,
  allCards,
  onMoveCard,
  onDeleteCard,
  onAssignCard,
  onAddDependency,
  onRemoveDependency,
  onSnoozeCard,
}) {
  const [assigneeDropdownOpen, setAssigneeDropdownOpen] = useState(false);
  const [depPanelOpen, setDepPanelOpen] = useState(false);
  const [depPickerOpen, setDepPickerOpen] = useState(false);
  // US-02: quick-action menu on stale/overdue age badge
  const [ageMenuOpen, setAgeMenuOpen] = useState(false);
  // US-05: inline delete confirmation
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const assignee = assignees && card.assigneeId
    ? assignees.find(function (a) { return a.id === card.assigneeId; })
    : null;

  const isBlocked = card.blockedBy && card.blockedBy.length > 0;

  // Cards that are blocking this card (resolve to titles for display)
  const blockerCards = isBlocked
    ? card.blockedBy.map(function (blockerId) {
        return allCards ? allCards.find(function (c) { return c.id === blockerId; }) : null;
      }).filter(Boolean)
    : [];

  // Cards available to add as blockers (exclude self and already-blocking cards)
  const availableBlockers = allCards
    ? allCards.filter(function (c) {
        return c.id !== card.id && !(card.blockedBy && card.blockedBy.includes(c.id));
      })
    : [];

  const age = card.columnEnteredAt ? getAgeLabel(card.columnEnteredAt) : null;

  // US-02: only stale (4–7 days) and overdue (8+ days) show the quick-action menu
  const ageIsActionable = age && (age.severity === 'stale' || age.severity === 'overdue');

  function handleAgeBadgeClick() {
    if (ageIsActionable) {
      setAgeMenuOpen(function (v) { return !v; });
    }
  }

  function handleAgeMenuMoveForward() {
    if (moveTargets.length > 0) {
      onMoveCard(card.id, columnId, moveTargets[0].id);
    }
    setAgeMenuOpen(false);
  }

  function handleAgeMenuBlock() {
    setAgeMenuOpen(false);
    setDepPickerOpen(true);
  }

  function handleAgeMenuSnooze() {
    onSnoozeCard(card.id, columnId);
    setAgeMenuOpen(false);
  }

  return (
    <article
      className={styles.card + (isBlocked ? ' ' + styles.cardBlocked : '')}
      data-card-id={card.id}
      role="listitem"
    >
      {/* Card meta row: age badge + assignee avatar */}
      <div className={styles.cardMeta}>
        {age && (
          <span
            className={
              styles.ageBadge + ' ' + styles[age.severity] +
              (ageIsActionable ? ' ' + styles.ageBadgeClickable : '')
            }
            onClick={ageIsActionable ? handleAgeBadgeClick : undefined}
            role={ageIsActionable ? 'button' : undefined}
            tabIndex={ageIsActionable ? 0 : undefined}
            onKeyDown={ageIsActionable ? function (e) { if (e.key === 'Enter' || e.key === ' ') handleAgeBadgeClick(); } : undefined}
            aria-expanded={ageIsActionable ? ageMenuOpen : undefined}
            title={ageIsActionable ? 'Quick actions for this card' : undefined}
          >
            {age.label}
          </span>
        )}

        {/* US-02: Age quick-action menu */}
        {ageMenuOpen && (
          <div className={styles.ageMenu} role="menu">
            {moveTargets.length > 0 && (
              <button
                className={styles.ageMenuItem}
                onClick={handleAgeMenuMoveForward}
                role="menuitem"
                type="button"
              >
                → Move to {moveTargets[0].label}
              </button>
            )}
            <button
              className={styles.ageMenuItem}
              onClick={handleAgeMenuBlock}
              role="menuitem"
              type="button"
            >
              ⊘ Mark as blocked
            </button>
            <button
              className={styles.ageMenuItem}
              onClick={handleAgeMenuSnooze}
              role="menuitem"
              type="button"
            >
              ⏸ Snooze 2 days
            </button>
          </div>
        )}

        {/* Assignee avatar / picker */}
        <div className={styles.assigneeWrapper}>
          {assignee ? (
            <button
              className={styles.assigneeAvatar}
              style={{ background: assignee.color }}
              title={assignee.name + ' — click to change'}
              aria-label={'Assigned to ' + assignee.name + '. Click to change.'}
              onClick={function () { setAssigneeDropdownOpen(function (v) { return !v; }); }}
              type="button"
            >
              {assignee.initials}
            </button>
          ) : (
            assignees && assignees.length > 0 && (
              <button
                className={styles.assigneeEmpty}
                title="Assign to someone"
                aria-label="Assign card"
                onClick={function () { setAssigneeDropdownOpen(function (v) { return !v; }); }}
                type="button"
              >
                +
              </button>
            )
          )}

          {assigneeDropdownOpen && (
            <div className={styles.assigneeDropdown} role="listbox" aria-label="Assignees">
              <button
                className={styles.assigneeOption}
                onClick={function () {
                  onAssignCard(card.id, columnId, null);
                  setAssigneeDropdownOpen(false);
                }}
              >
                Unassign
              </button>
              {assignees.map(function (a) {
                return (
                  <button
                    key={a.id}
                    className={styles.assigneeOption + (card.assigneeId === a.id ? ' ' + styles.assigneeOptionActive : '')}
                    onClick={function () {
                      onAssignCard(card.id, columnId, a.id);
                      setAssigneeDropdownOpen(false);
                    }}
                  >
                    <span
                      className={styles.assigneeOptionDot}
                      style={{ background: a.color }}
                    />
                    {a.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Title */}
      <div className={styles['card-title']} title={card.title}>
        {card.title}
      </div>

      {/* Description — only rendered when non-empty */}
      {card.description && (
        <div className={styles['card-description']}>
          {card.description}
        </div>
      )}

      {/* Blocked indicator */}
      {isBlocked && (
        <div className={styles.blockedSection}>
          <button
            className={styles.blockedBadge}
            onClick={function () { setDepPanelOpen(function (v) { return !v; }); }}
            aria-expanded={depPanelOpen}
            type="button"
          >
            ⊘ Blocked by {card.blockedBy.length}
          </button>

          {depPanelOpen && (
            <div className={styles.depPanel}>
              <p className={styles.depPanelTitle}>Blocked by:</p>
              {blockerCards.map(function (blocker) {
                return (
                  <div key={blocker.id} className={styles.depItem}>
                    <span className={styles.depItemTitle}>{blocker.title}</span>
                    <button
                      className={styles.depRemoveBtn}
                      onClick={function () {
                        onRemoveDependency(card.id, columnId, blocker.id);
                      }}
                      aria-label={'Remove blocker: ' + blocker.title}
                      type="button"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Actions row */}
      <div className={styles['card-actions']}>
        {/* Move buttons — one per valid target column */}
        {moveTargets.map(function (target) {
          return (
            <button
              key={target.id}
              className={styles.btn + ' ' + styles['btn-move']}
              aria-label={'Move card "' + card.title + '" to ' + target.label}
              onClick={function () { onMoveCard(card.id, columnId, target.id); }}
              type="button"
            >
              {'Move to ' + target.label}
            </button>
          );
        })}

        {/* Add blocker button */}
        {availableBlockers.length > 0 && (
          <div className={styles.depPickerWrapper}>
            <button
              className={styles.btn + ' ' + styles['btn-block']}
              onClick={function () { setDepPickerOpen(function (v) { return !v; }); }}
              aria-label="Add blocker dependency"
              type="button"
            >
              + Block
            </button>
            {depPickerOpen && (
              <div className={styles.depPickerDropdown} role="listbox" aria-label="Select blocker card">
                <p className={styles.depPickerTitle}>Blocked by:</p>
                {availableBlockers.map(function (c) {
                  return (
                    <button
                      key={c.id}
                      className={styles.depPickerOption}
                      onClick={function () {
                        onAddDependency(card.id, columnId, c.id);
                        setDepPickerOpen(false);
                      }}
                    >
                      {c.title}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* US-05: Delete button with inline confirmation */}
        {confirmingDelete ? (
          <div className={styles.deleteConfirm}>
            <span className={styles.deleteConfirmText}>Delete?</span>
            <button
              className={styles.btn + ' ' + styles['btn-delete-confirm']}
              aria-label={'Confirm delete card "' + card.title + '"'}
              onClick={function () { onDeleteCard(card.id, columnId); }}
              type="button"
            >
              Yes
            </button>
            <button
              className={styles.btn + ' ' + styles['btn-delete-cancel']}
              aria-label="Cancel delete"
              onClick={function () { setConfirmingDelete(false); }}
              type="button"
            >
              No
            </button>
          </div>
        ) : (
          <button
            className={styles.btn + ' ' + styles['btn-delete']}
            aria-label={'Delete card "' + card.title + '"'}
            onClick={function () { setConfirmingDelete(true); }}
            type="button"
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}
