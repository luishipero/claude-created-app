# Kanban Board Task Manager — Architecture Document

**Document version**: 1.0  
**Date**: 2026-03-01  
**Author**: Software Architect  
**Input**: `docs/requirements.md` v1.0  
**Status**: Approved

---

## 1. Constraints and Assumptions

| Constraint | Source |
|-----------|--------|
| Vanilla HTML/CSS/JS only — no frameworks, no build tools | Requirements §6 |
| Single-page application, opened directly as a file (file:// or simple HTTP) | Requirements §1 |
| Data persistence via localStorage only | Requirements §4 |
| No backend, no network calls | Requirements §4 |
| Must work without installation or compilation step | Requirements §1 |

**Assumptions made:**
- A single `index.html` served locally; no bundling or module system is required
- Cards do not need to be reordered within a column (v1 scope)
- A flat data model is sufficient — no hierarchical relationships between cards
- ID generation using `Date.now() + Math.random()` is collision-safe for single-user local use

---

## 2. System Overview

The application is a **client-side single-page application (SPA)** with a layered architecture split across three files. There is no server, no API, and no external dependencies.

```
┌──────────────────────────────────────────────────────┐
│                    Browser (Client)                   │
│                                                       │
│  ┌───────────┐   ┌──────────────┐   ┌─────────────┐  │
│  │ index.html│   │  style.css   │   │   app.js    │  │
│  │ (Structure)│  │(Presentation)│   │   (Logic)   │  │
│  └─────┬─────┘   └──────────────┘   └──────┬──────┘  │
│        │                                    │         │
│        └──────────────┬─────────────────────┘         │
│                       │                               │
│              ┌────────▼────────┐                      │
│              │   DOM (View)    │                      │
│              └────────┬────────┘                      │
│                       │                               │
│              ┌────────▼────────┐                      │
│              │  localStorage   │                      │
│              │   (Persistence) │                      │
│              └─────────────────┘                      │
└──────────────────────────────────────────────────────┘
```

---

## 3. Technology Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Structure | HTML5 | Semantic markup; no framework needed at this scale |
| Presentation | CSS3 (Flexbox) | Flexbox gives natural column layout; no CSS preprocessor needed |
| Logic | Vanilla JavaScript (ES6+) | `const`/`let`, arrow functions, template literals, `Array` methods — broadly supported, zero overhead |
| Persistence | Web Storage API (`localStorage`) | Synchronous, no async complexity, sufficient for single-user local data |
| ID generation | `crypto.randomUUID()` with `Date.now()` fallback | Collision-safe; built into modern browsers |

**Rejected alternatives:**
- React/Vue/Svelte: Over-engineered for a 3-file SPA; adds build tool complexity
- IndexedDB: Asynchronous complexity not justified for this data volume
- Cookies: Size-limited (4KB); not designed for structured data

---

## 4. File Structure

```
/home/luis/documents/git/claude-created-app/
├── index.html          # Application shell and static HTML skeleton
├── style.css           # All visual styling — layout, cards, columns, forms
├── app.js              # All application logic — state, DOM, persistence
├── docs/
│   ├── requirements.md # Product requirements (PM artifact)
│   └── architecture.md # This document
└── tests/
    ├── kanban.test.js  # Unit tests for core logic
    └── test-plan.md    # Test strategy document
```

---

## 5. Component Architecture

The JavaScript module (`app.js`) is organized into four logical layers, implemented as plain functions and a single state object. No class-based OOP is used — functions over methods keeps the code flat and testable.

```
app.js
├── STATE LAYER
│   └── state{}              — Single source of truth (in-memory board state)
│
├── PERSISTENCE LAYER
│   ├── saveState()          — Serializes state → localStorage
│   ├── loadState()          — Deserializes localStorage → state
│   └── generateId()         — Produces unique card IDs
│
├── DOMAIN LAYER (pure logic)
│   ├── createCard()         — Constructs a new card object
│   ├── addCard()            — Adds card to a column in state
│   ├── deleteCard()         — Removes card from state by ID
│   └── moveCard()           — Moves card between columns in state
│
└── RENDER LAYER (DOM mutations)
    ├── renderBoard()        — Full re-render of all three columns
    ├── renderColumn()       — Renders a single column's card list
    ├── renderCard()         — Creates a card DOM element
    ├── renderAddForm()      — Creates and inserts the inline add-card form
    └── renderEmptyState()   — Renders "No tasks here" placeholder
```

### Rendering Strategy

The application uses a **full re-render on every state change** strategy. On any mutation (add, delete, move):

1. Update in-memory `state`
2. Call `saveState()` to persist to localStorage
3. Call `renderBoard()` to re-render all columns from state

This is intentionally simple and correct for the data volumes involved (tens to low hundreds of cards). It avoids the complexity of diffing or incremental DOM updates.

**Trade-off acknowledged**: Full re-render is O(n) on total card count. At MVP scale this is imperceptible. If card counts exceed hundreds, targeted column re-render would be the next optimization.

---

## 6. Data Model

### Card Object

```json
{
  "id": "string",          // Unique identifier (crypto.randomUUID or timestamp-based)
  "title": "string",       // Required. Max display ~100 chars (truncated in UI)
  "description": "string"  // Optional. Empty string if not provided.
}
```

### Board State Object (in-memory and persisted)

```json
{
  "columns": {
    "todo": {
      "id": "todo",
      "label": "To Do",
      "cards": [ /* Card[] ordered by insertion */ ]
    },
    "inprogress": {
      "id": "inprogress",
      "label": "In Progress",
      "cards": [ /* Card[] */ ]
    },
    "done": {
      "id": "done",
      "label": "Done",
      "cards": [ /* Card[] */ ]
    }
  },
  "columnOrder": ["todo", "inprogress", "done"]
}
```

**Design decisions:**
- `columnOrder` array defines display order and allows future reordering without changing the columns map
- Cards are stored as arrays within each column — insertion order is preserved naturally
- Column IDs are fixed strings (`todo`, `inprogress`, `done`) — no UUID needed since columns are a fixed set

### localStorage Schema

| Key | Value | Description |
|-----|-------|-------------|
| `kanban_board` | JSON string of board state object | Full serialized board state |

**Versioning**: The state object does not include a schema version field in v1. If the schema changes in v2, a migration function should check for missing fields and apply defaults.

---

## 7. User Interaction Flow

```
User clicks "Add Card"
        │
        ▼
renderAddForm() inserts inline form into column DOM
        │
        ▼
User fills title (required), description (optional), clicks "Add"
        │
        ├─── [title empty] ──► show validation error, halt
        │
        ▼
addCard(columnId, title, description)
        │
        ├──► state.columns[columnId].cards.push(newCard)
        ├──► saveState()  →  localStorage.setItem(...)
        └──► renderBoard()  →  DOM updated

User clicks "Move" button on a card
        │
        ▼
moveCard(cardId, sourceColumnId, targetColumnId)
        │
        ├──► Remove card from source column array
        ├──► Push card to target column array
        ├──► saveState()
        └──► renderBoard()

User clicks "Delete" on a card
        │
        ▼
deleteCard(cardId, columnId)
        │
        ├──► Filter card out of column array
        ├──► saveState()
        └──► renderBoard()

Page load
        │
        ▼
loadState()  →  localStorage.getItem(...)
        │
        ├─── [data exists] ──► parse JSON → state
        ├─── [no data]     ──► use default empty state
        └──► renderBoard()
```

---

## 8. Architecture Decision Records (ADRs)

### ADR-01: Full Re-render Over Targeted DOM Updates

**Context**: When state changes, we need to update the DOM. Options are: (a) full re-render of the board, (b) targeted per-column re-render, (c) granular DOM node updates.

**Decision**: Full re-render (option a).

**Consequences**:
- (+) Eliminates entire class of bugs where DOM and state get out of sync
- (+) Simplest implementation — one render path for all changes
- (+) Easy to test — state in, expected DOM out
- (-) O(n) on card count — acceptable at MVP scale; revisit if card count exceeds ~500

---

### ADR-02: Single Flat State Object Over Per-Column State

**Context**: Board state could be stored as a single object or split across multiple localStorage keys (one per column).

**Decision**: Single state object under one localStorage key (`kanban_board`).

**Consequences**:
- (+) Atomic save — one write, always consistent
- (+) Simpler serialization/deserialization
- (-) Entire state serialized on every change — at MVP data volumes, this is negligible (<10KB typical)

---

### ADR-03: Click-to-Move via Select/Buttons Over Drag-and-Drop

**Context**: Requirements explicitly defer drag-and-drop (see requirements §4 Out of Scope). Need an accessible, simple move mechanism.

**Decision**: Each card exposes move buttons for each non-current column.

**Consequences**:
- (+) Accessible (keyboard and mouse)
- (+) No touch event complexity
- (+) Testable via unit tests (no browser drag simulation needed)
- (-) More clicks than drag-and-drop — acceptable trade-off for MVP

---

### ADR-04: No Module System or Build Step

**Context**: Using `<script type="module">` enables ES modules (import/export) without a bundler. Alternatively, all code can be in a single script file without modules.

**Decision**: Single `app.js` with no module system. Functions are defined in file scope.

**Consequences**:
- (+) Works with `file://` protocol (ES modules have CORS restrictions on file://)
- (+) Zero setup — open `index.html` directly in any browser
- (-) No code splitting — all logic in one file; acceptable at this scale
- (-) Global function scope — mitigated by keeping the single state object explicit

---

## 9. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| localStorage unavailable (private mode, quota exceeded) | Low | High (data loss) | Wrap all storage calls in try/catch; operate in-memory with user notification |
| State corruption from malformed localStorage data | Low | Medium | Wrap `JSON.parse` in try/catch; fall back to empty state on parse failure |
| DOM and state desync if re-render is skipped | Low | High | Always call `renderBoard()` after every state mutation — no exceptions |
| Card ID collision | Very Low | Medium | Use `crypto.randomUUID()` (RFC 4122); fall back to `Date.now() + Math.random()` |

---

## 10. Out of Scope (Architecture v1)

- Drag-and-drop rearrangement
- Card editing (title/description update after creation)
- Multiple board support
- Server-side persistence or sync
- Authentication or multi-user
- Offline PWA/Service Worker support
- Automated CI/CD pipeline
