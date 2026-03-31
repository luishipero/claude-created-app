/* ============================================================
   components/AddCardForm.js — Inline Add Card Form
   Controlled form component with title validation.
   Calls onSubmit with (columnId, title, description) on success.
   Calls onCancel on cancel or Escape key.
   ============================================================ */

import { useState, useEffect, useRef } from 'react';
import styles from '../styles/AddCardForm.module.css';

/**
 * @param {{
 *   columnId: string,
 *   onSubmit: Function,
 *   onCancel: Function,
 * }} props
 */
export default function AddCardForm({ columnId, onSubmit, onCancel }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [titleError, setTitleError] = useState(false);
  const titleInputRef = useRef(null);

  // Focus title input when form mounts
  useEffect(function () {
    if (titleInputRef.current) {
      titleInputRef.current.focus();
    }
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setTitleError(true);
      if (titleInputRef.current) {
        titleInputRef.current.focus();
      }
      return;
    }

    setTitleError(false);
    onSubmit(columnId, trimmedTitle, description);
  }

  function handleTitleChange(e) {
    setTitle(e.target.value);
    if (e.target.value.trim()) {
      setTitleError(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      onCancel();
    }
  }

  const titleInputId = 'card-title-' + columnId;
  const titleErrorId = 'title-error-' + columnId;
  const descInputId = 'card-desc-' + columnId;

  return (
    <form
      className={styles['add-card-form']}
      aria-label="New card form"
      noValidate
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
    >
      {/* Title field */}
      <div className={styles['form-field']}>
        <label htmlFor={titleInputId}>Title *</label>
        <input
          ref={titleInputRef}
          type="text"
          id={titleInputId}
          name="title"
          placeholder="What needs to be done?"
          maxLength={200}
          autoComplete="off"
          value={title}
          onChange={handleTitleChange}
          className={titleError ? styles.invalid : ''}
          aria-describedby={titleError ? titleErrorId : undefined}
        />
        {titleError && (
          <span
            id={titleErrorId}
            className={styles['validation-error'] + ' ' + styles.visible}
            role="alert"
          >
            Title is required
          </span>
        )}
      </div>

      {/* Description field */}
      <div className={styles['form-field']}>
        <label htmlFor={descInputId}>Description</label>
        <textarea
          id={descInputId}
          name="description"
          placeholder="Optional details..."
          rows={3}
          maxLength={1000}
          value={description}
          onChange={function (e) { setDescription(e.target.value); }}
        />
      </div>

      {/* Form buttons */}
      <div className={styles['form-buttons']}>
        <button type="submit" className={styles['btn-submit']}>
          Add Card
        </button>
        <button type="button" className={styles['btn-cancel']} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
