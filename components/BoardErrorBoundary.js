/* ============================================================
   components/BoardErrorBoundary.js — Board-level Error Boundary
   Catches unhandled render errors in the Board tree and displays a
   recovery fallback instead of a blank page.

   React error boundaries must be class components — there is no hook
   equivalent for componentDidCatch / getDerivedStateFromError.

   Future upgrade: consider per-Column boundaries for finer fault isolation
   (a corrupted card in one column would not kill the others).
   ============================================================ */

import React from 'react';
import styles from '../styles/BoardErrorBoundary.module.css';
import { STORAGE_KEY } from '../lib/kanban.js';

export default class BoardErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Log for development visibility.
    // In production, forward to an error monitoring service here.
    console.error('[BoardErrorBoundary] Uncaught render error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className={styles.container}>
          <h2 className={styles.heading}>Something went wrong</h2>
          <p className={styles.message}>
            The board encountered an unexpected error. Reload the page to try again,
            or reset the board to clear all data and start fresh.
          </p>
          <div className={styles.actions}>
            <button
              onClick={function () { window.location.reload(); }}
              className={styles.reloadBtn}
            >
              Reload page
            </button>
            <button
              onClick={function () {
                localStorage.removeItem(STORAGE_KEY);
                window.location.reload();
              }}
              className={styles.resetBtn}
            >
              Reset board data
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
