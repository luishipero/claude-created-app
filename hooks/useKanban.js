/* ============================================================
   hooks/useKanban.js — State Management Layer
   Owns all board state. Loads from storage on mount.
   Exposes pure action callbacks to components.

   ADR-H01: Persistence is handled by a dedicated useEffect (Effect 2),
   not inside setState updater functions. See docs/nextjs-migration-plan.md.
   ============================================================ */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  createDefaultState,
  addCard as domainAddCard,
  deleteCard as domainDeleteCard,
  moveCard as domainMoveCard,
  setFilterText as domainSetFilterText,
  setWipLimit as domainSetWipLimit,
  addAssignee as domainAddAssignee,
  assignCard as domainAssignCard,
  addDependency as domainAddDependency,
  removeDependency as domainRemoveDependency,
  snoozeCard as domainSnoozeCard,
} from '../lib/kanban.js';
import { checkStorageAvailability, loadState, saveState } from '../lib/storage.js';

/**
 * Custom hook that manages Kanban board state.
 *
 * @returns {{
 *   state: Object,
 *   addCard: Function,
 *   deleteCard: Function,
 *   moveCard: Function,
 *   storageAvailable: boolean,
 * }}
 */
export function useKanban() {
  const [state, setState] = useState(createDefaultState);
  const [storageAvailable, setStorageAvailable] = useState(true);

  // Guards Effect 2 from firing before hydration completes.
  // Without this, Effect 2 would run on the initial render and write the
  // empty default state to localStorage, overwriting the user's persisted data.
  const hydratedRef = useRef(false);

  // Effect 1: hydration — runs once on client mount.
  // Checks storage availability, loads persisted state, marks as hydrated.
  useEffect(function () {
    const available = checkStorageAvailability();
    setStorageAvailable(available);

    const loaded = loadState();
    if (loaded) {
      setState(loaded);
    }

    hydratedRef.current = true;
  }, []);

  // Effect 2: persistence — runs after every state or storageAvailable change,
  // but only after hydration has completed (guarded by hydratedRef).
  // Keeping saveState here (not inside setState updaters) ensures updater
  // functions remain pure — React StrictMode may invoke them more than once.
  useEffect(function () {
    if (!hydratedRef.current) return;
    if (storageAvailable) {
      try {
        saveState(state);
      } catch (_e) {
        setStorageAvailable(false);
      }
    }
  }, [state, storageAvailable]);

  /**
   * Adds a card to the specified column.
   * @param {string} columnId
   * @param {string} title
   * @param {string} description
   */
  const addCard = useCallback(function (columnId, title, description) {
    setState(function (currentState) {
      return domainAddCard(currentState, columnId, title, description);
    });
  }, []);

  /**
   * Deletes a card from the specified column.
   * @param {string} cardId
   * @param {string} columnId
   */
  const deleteCard = useCallback(function (cardId, columnId) {
    setState(function (currentState) {
      return domainDeleteCard(currentState, cardId, columnId);
    });
  }, []);

  /**
   * Moves a card from one column to another.
   * @param {string} cardId
   * @param {string} sourceColumnId
   * @param {string} targetColumnId
   */
  const moveCard = useCallback(function (cardId, sourceColumnId, targetColumnId) {
    setState(function (currentState) {
      return domainMoveCard(currentState, cardId, sourceColumnId, targetColumnId);
    });
  }, []);

  const setFilterText = useCallback(function (text) {
    setState(function (s) { return domainSetFilterText(s, text); });
  }, []);

  const setWipLimit = useCallback(function (columnId, limit) {
    setState(function (s) { return domainSetWipLimit(s, columnId, limit); });
  }, []);

  const addAssignee = useCallback(function (name) {
    setState(function (s) { return domainAddAssignee(s, name); });
  }, []);

  const assignCard = useCallback(function (cardId, columnId, assigneeId) {
    setState(function (s) { return domainAssignCard(s, cardId, columnId, assigneeId); });
  }, []);

  const addDependency = useCallback(function (blockedCardId, blockedCardColumnId, blockerCardId) {
    setState(function (s) { return domainAddDependency(s, blockedCardId, blockedCardColumnId, blockerCardId); });
  }, []);

  const removeDependency = useCallback(function (blockedCardId, blockedCardColumnId, blockerCardId) {
    setState(function (s) { return domainRemoveDependency(s, blockedCardId, blockedCardColumnId, blockerCardId); });
  }, []);

  const snoozeCard = useCallback(function (cardId, columnId) {
    setState(function (s) { return domainSnoozeCard(s, cardId, columnId); });
  }, []);

  return { state, addCard, deleteCard, moveCard, setFilterText, setWipLimit, addAssignee, assignCard, addDependency, removeDependency, snoozeCard, storageAvailable };
}
