# Next.js Migration Plan — Kanban Board

**Document version**: 1.0
**Date**: 2026-03-01
**Author**: Software Architect
**Status**: Approved — Ready for Implementation

---

## 1. Migration Context and Objectives

The existing Kanban board is a vanilla HTML/CSS/JS SPA operating with a four-layer architecture (State, Persistence, Domain, Render) all contained in `app.js`. The migration targets **Next.js 14 with Pages Router**, decomposing the monolithic `app.js` into a properly layered React application while preserving all eight MVP user stories.

### Goals
- Preserve 100% of existing functionality (US-01 through US-08)
- Eliminate the architectural violations identified in the pipeline report (ARCH-01: domain functions calling `saveState()` + `renderBoard()` directly)
- Establish clean layer separation: pure domain logic, pure persistence, React state management via custom hook, and declarative UI components
- Maintain zero external UI library dependency — CSS Modules replace the single `style.css`
- SSR-safe by design — all `localStorage` access gated behind `typeof window !== 'undefined'`

---

## 2. Architectural Decision Records (ADRs)

### ADR-M01: Pages Router over App Router

**Context**: Next.js 13+ introduced the App Router with React Server Components. The existing app is entirely client-side with no server-side data needs.

**Decision**: Use Pages Router (`pages/` directory).

**Consequences**:
- (+) Simpler mental model — all components remain client components by default
- (+) No `"use client"` directives needed throughout the component tree
- (+) `localStorage` integration is straightforward — no RSC hydration concerns
- (-) Not aligned with Next.js future direction (App Router is the long-term default)
- (-) Missing Server Components optimization — acceptable since there is no server-side data

---

### ADR-M02: CSS Modules over Global CSS

**Context**: The original `style.css` is a single 373-line global stylesheet. React components benefit from scoped styles to prevent class name collisions.

**Decision**: Split into `styles/globals.css` (reset, body, header, board layout, storage warning) and per-component CSS Modules (`Column.module.css`, `Card.module.css`, `AddCardForm.module.css`).

**Consequences**:
- (+) Class names are locally scoped — no accidental style bleed between components
- (+) CSS Modules are a Next.js built-in feature — zero additional dependency
- (-) Column accent colors (data-column attribute selectors) cannot use attribute selectors in CSS Modules directly — solved by passing `columnId` as a prop and using per-column class variants or inline style for the accent color

---

### ADR-M03: Custom Hook as the Single State Owner

**Context**: The original app uses a single mutable `state` object manipulated by domain functions that also call `saveState()` and `renderBoard()` as side effects (ARCH-01 violation). React requires immutable state updates.

**Decision**: A single `useKanban` custom hook in `hooks/useKanban.js` owns all board state via `useState`. It exposes action callbacks (`addCard`, `deleteCard`, `moveCard`) that call pure domain functions from `lib/kanban.js` to compute new state, then call `setState` and `saveState`.

**Consequences**:
- (+) Domain functions in `lib/kanban.js` are now truly pure — they receive state in and return new state out, with no side effects (fixes ARCH-01)
- (+) Single `useEffect` on mount loads persisted state — clean lifecycle management
- (+) Components are fully controlled — they receive state and callbacks as props
- (-) `useKanban` is a single hook; a larger app might split into context + reducer pattern

---

### ADR-M04: Pure Domain Functions Return New State

**Context**: In the original `app.js`, `addCard`, `deleteCard`, and `moveCard` mutate the global `state` object in place. In React, state must be treated as immutable.

**Decision**: All domain functions in `lib/kanban.js` accept the current state as a parameter and return a new state object (shallow clone at the board level, deep clone at the column level). No mutation.

**Consequences**:
- (+) Functions are referentially transparent and trivially unit-testable
- (+) Compatible with React's `setState` — each call produces a new object reference
- (-) Slight verbosity — each function must destructure and reconstruct state

---

### ADR-M05: SSR Guard in storage.js

**Context**: Next.js pre-renders pages on the server where `localStorage` does not exist. Direct `localStorage` access would throw `ReferenceError` during SSR.

**Decision**: All `localStorage` calls in `lib/storage.js` are wrapped in `typeof window !== 'undefined'` guards. `loadState` returns `null` on the server; `saveState` is a no-op on the server. The `useKanban` hook loads state in a `useEffect` (client-only).

**Consequences**:
- (+) No SSR errors — build and static generation succeed
- (+) Hydration is clean — initial server render and client render both start from `createDefaultState()`, client then hydrates from localStorage in the effect
- (-) Brief flash of empty state before hydration is theoretically possible — mitigated in practice by Next.js fast hydration

---

## 3. Target File Structure

```
/home/luis/documents/git/claude-created-app/
├── package.json                    # Next.js 14 + React 18 dependencies
├── next.config.js                  # Minimal Next.js configuration
│
├── lib/
│   ├── kanban.js                   # Pure domain logic — no DOM, no React, no side effects
│   └── storage.js                  # localStorage persistence with SSR guard
│
├── hooks/
│   └── useKanban.js                # Custom hook: state owner, loads/saves, exposes actions
│
├── pages/
│   ├── _app.js                     # Next.js app wrapper — imports globals.css
│   └── index.js                    # Page component — uses useKanban, renders <Board>
│
├── components/
│   ├── Board.js                    # Board shell — maps columnOrder to <Column>
│   ├── Column.js                   # Column — header, card list, add button, addFormOpen state
│   ├── Card.js                     # Card — title, description, move buttons, delete button
│   └── AddCardForm.js              # Controlled form — title/description, validation, submit/cancel
│
└── styles/
    ├── globals.css                 # Reset, body, app-header, board layout, storage-warning
    ├── Column.module.css           # Column-scoped styles
    ├── Card.module.css             # Card-scoped styles
    └── AddCardForm.module.css      # Form-scoped styles
```

---

## 4. Layer Decomposition

### 4.1 lib/kanban.js — Pure Domain Layer

Exports the following. All functions are pure (no side effects):

| Export | Type | Description |
|--------|------|-------------|
| `STORAGE_KEY` | constant | `'kanban_board'` |
| `COLUMN_DEFINITIONS` | constant | Array of `{ id, label }` for the 3 columns |
| `generateId()` | function | Returns a unique string ID via `crypto.randomUUID` or fallback |
| `createCard(title, description)` | function | Returns a new card object `{ id, title, description }` |
| `createDefaultState()` | function | Returns empty board state with 3 columns |
| `addCard(state, columnId, title, description)` | function | Returns new state with card added to column |
| `deleteCard(state, cardId, columnId)` | function | Returns new state with card removed |
| `moveCard(state, cardId, sourceColumnId, targetColumnId)` | function | Returns new state with card moved |

**Key change from original**: Functions now receive `state` as first argument and return new state. They do NOT call `saveState()` or `renderBoard()`.

### 4.2 lib/storage.js — Persistence Layer

| Export | Description |
|--------|-------------|
| `checkStorageAvailability()` | Tests localStorage write/read; returns boolean; SSR-safe (returns `false` on server) |
| `saveState(state)` | Serializes state to localStorage; no-op on server or if storage unavailable |
| `loadState()` | Reads and validates state from localStorage; returns `null` on server; returns `createDefaultState()` on missing/corrupt data |

### 4.3 hooks/useKanban.js — State Management Layer

Single hook that encapsulates all state logic. Returns:

```js
{
  state,            // Current board state object
  addCard,          // (columnId, title, description) => void
  deleteCard,       // (cardId, columnId) => void
  moveCard,         // (cardId, sourceColumnId, targetColumnId) => void
  storageAvailable, // boolean — drives the storage warning banner
}
```

Lifecycle:
1. `useState(createDefaultState())` — initial state (SSR-safe)
2. `useEffect(() => { /* load from storage, check availability */ }, [])` — client-only hydration

### 4.4 Components

#### Board.js
Props: `{ state, addCard, deleteCard, moveCard, storageAvailable }`
Renders: Storage warning banner (conditionally), the board container, maps `state.columnOrder` to `<Column>` instances.

#### Column.js
Props: `{ column, columnOrder, onAddCard, onDeleteCard, onMoveCard }`
Local state: `addFormOpen` (boolean) — controls visibility of `<AddCardForm>`
Renders: Column header (label + card count), card list or empty state, `<Card>` instances, add button or `<AddCardForm>`.

#### Card.js
Props: `{ card, columnId, columnOrder, columns, onMoveCard, onDeleteCard }`
Renders: Card title, optional description, move buttons for each non-current column, delete button.

#### AddCardForm.js
Props: `{ columnId, onSubmit, onCancel }`
Local state: `title` (string), `description` (string), `titleError` (boolean)
Renders: Controlled form with title input, description textarea, submit and cancel buttons.
Behavior: Validates title on submit; calls `onSubmit(columnId, title, description)` on success; calls `onCancel()` on cancel or Escape key.

---

## 5. CSS Migration Strategy

### globals.css (from style.css)
Sections to include:
- Reset (`*, *::before, *::after`)
- `body` styles
- `.app-header`, `.app-title`, `.app-subtitle`
- `.storage-warning`, `.storage-warning.hidden`
- `.board` layout

### Column.module.css (from style.css)
Sections to migrate:
- `.column`, `.column-header`, `.column-title`, `.column-count`
- `.card-list`, `.empty-state`
- `.column-footer`, `.btn-add-card` (including hover/focus states)

**Column accent color handling**: The original uses `[data-column="todo"] .column-title`. In CSS Modules, this is handled by passing a `columnId` prop to `Column.js` and applying an additional class (e.g., `styles['title-todo']`) or using an inline style for the color only.

### Card.module.css (from style.css)
Sections to migrate:
- `.card` (including hover, transform)
- `.card-title`, `.card-description`
- `.card-actions`
- `.btn`, `.btn-move`, `.btn-delete` (including hover/focus states)

### AddCardForm.module.css (from style.css)
Sections to migrate:
- `.add-card-form`, `label`, `input`, `textarea` (including focus/invalid states)
- `.validation-error`, `.visible`
- `.form-field`, `.form-buttons`
- `.btn-submit`, `.btn-cancel` (including hover/focus states)

---

## 6. Data Flow Diagram

```
User Action (click Add/Move/Delete)
         │
         ▼
   Component (Column/Card/AddCardForm)
         │  calls onAddCard / onMoveCard / onDeleteCard
         ▼
   useKanban hook
         │  calls lib/kanban.js pure function(currentState, ...args)
         │  receives new state
         ├─► setState(newState)       — triggers React re-render
         └─► saveState(newState)      — persists to localStorage
                   │
                   ▼
           lib/storage.js
                   │
                   ▼
             localStorage

Page Load:
   useEffect → loadState() → setState(loaded) → re-render with persisted data
```

---

## 7. Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| SSR hydration mismatch (empty → populated state) | Medium | Low | `useEffect` timing ensures hydration happens client-side only; Next.js handles the mismatch gracefully |
| Column accent colors broken by CSS Modules scoping | Medium | Low | Use inline style for `color` property on column title, driven by a `COLUMN_ACCENT_COLORS` map in `lib/kanban.js` |
| `crypto.randomUUID` unavailable in Node build context | Low | Low | Fallback to `Date.now().toString(36) + Math.random().toString(36).slice(2)` already present |
| localStorage unavailable (SSR) causes build failure | High | High | SSR guard `typeof window !== 'undefined'` in all storage functions — tested at build time |

---

## 8. Implementation Checklist

- [ ] `package.json` with Next.js 14.2.3, React 18
- [ ] `next.config.js` — minimal config
- [ ] `lib/kanban.js` — pure functions, no side effects
- [ ] `lib/storage.js` — SSR-safe localStorage wrapper
- [ ] `hooks/useKanban.js` — state + lifecycle management
- [ ] `pages/_app.js` — imports `globals.css`
- [ ] `pages/index.js` — uses `useKanban`, renders `<Board>`
- [ ] `components/Board.js`
- [ ] `components/Column.js`
- [ ] `components/Card.js`
- [ ] `components/AddCardForm.js`
- [ ] `styles/globals.css`
- [ ] `styles/Column.module.css`
- [ ] `styles/Card.module.css`
- [ ] `styles/AddCardForm.module.css`
- [ ] `npm install` succeeds
- [ ] `npm run build` succeeds with zero errors

---

---

## ADR-H01: Persistence via `useEffect` + `hydratedRef`

**Date**: 2026-03-02
**Status**: Accepted

### Context

`useKanban.js` needs to persist board state to `localStorage` after every mutation. Three implementation options were evaluated:

**(a) saveState inside setState updater (original approach)**
```js
setState(function (currentState) {
  const newState = domainFn(currentState, ...args);
  saveState(newState); // ← side effect inside a pure function
  return newState;
});
```
React requires `setState` updater functions to be pure (no side effects). React StrictMode invokes updaters more than once in development, causing `saveState` to fire twice per action. Calling `setStorageAvailable(false)` from inside an updater also nests a `setState` inside a `setState`, a pattern React warns against.

**(b) useEffect watching state (chosen approach)**
```js
useEffect(function () {
  if (!hydratedRef.current) return;
  saveState(state);
}, [state, storageAvailable]);
```
Separates persistence as a reaction to state change. Updater functions remain pure. However, this approach has a hydration timing hazard: on mount, the hook initialises with `createDefaultState()`. If the persistence effect fires before the hydration effect has loaded persisted state, it would overwrite the user's data with an empty board. Mitigated by the `hydratedRef` guard (see Decision below).

**(c) Ref-mirrored state**
Using `useRef` to mirror the latest state value and calling `saveState` directly inside the action handlers. Eliminates both the purity problem and the hydration risk, but introduces ref+state duplication and the same hydration ordering issue in a different form.

### Decision

Adopt option **(b)** — `useEffect` with a `hydratedRef` boolean guard:

```js
const hydratedRef = useRef(false);

// Effect 1: hydration — runs once on mount
useEffect(function () {
  const available = checkStorageAvailability();
  setStorageAvailable(available);
  const loaded = loadState();
  if (loaded) setState(loaded);
  hydratedRef.current = true; // mark hydration complete
}, []);

// Effect 2: persistence — skips until hydration is complete
useEffect(function () {
  if (!hydratedRef.current) return;
  if (storageAvailable) saveState(state);
}, [state, storageAvailable]);
```

Action functions become pure `setState` wrappers with no persistence logic:
```js
function addCard(columnId, title, description) {
  setState(function (currentState) {
    return domainAddCard(currentState, columnId, title, description);
  });
}
```

### Consequences

- (+) `setState` updater functions are pure — StrictMode double-invocation is safe
- (+) Persistence is a declarative reaction to state, consistent with React's data flow model
- (+) Action functions are trivially testable — they only call `setState`
- (+) The `hydratedRef` pattern is well-understood and documented here
- (-) The `hydratedRef` guard adds a small amount of complexity that must be preserved
- (-) **Do not remove `hydratedRef`** — without it, Effect 2 fires on the initial render and writes empty default state to `localStorage`, overwriting persisted data

---

## 9. Out of Scope (this migration)

- Unit test migration (existing `tests/kanban.test.js` targets vanilla JS; a separate Next.js test suite is a follow-on task)
- Drag-and-drop (out of scope per original requirements)
- CI/CD pipeline configuration
- Deployment configuration (Vercel, Docker, etc.)
