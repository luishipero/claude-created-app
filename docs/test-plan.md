# Kanban Board Task Manager — Test Plan

**Document version**: 1.0  
**Date**: 2026-03-01  
**Author**: Test Engineer  
**Input**: `docs/requirements.md`, `docs/architecture.md`, `app.js`, `index.html`, `style.css`  
**Status**: Approved

---

## 1. Test Strategy Overview

This plan applies the **test pyramid** to the Kanban board application:

```
        /\
       /E2E\         (manual browser verification — no automation tooling)
      /------\
     /Integrat\      (state + localStorage interaction — Node.js)
    /----------\
   / Unit Tests \    (pure domain functions — Node.js, no DOM)
  /--------------\
```

Because the application has no build system or framework, tests are implemented as a **self-contained Node.js test runner** with no external dependencies (`tests/kanban.test.js`). The runner implements `describe`, `it`, and `assert` primitives inline.

### Testing Approach

| Layer | Tooling | Scope |
|-------|---------|-------|
| Unit | Node.js (built-in, no deps) | Domain logic: `createCard`, `addCard`, `deleteCard`, `moveCard`, `createDefaultState` |
| Integration | Node.js + `localStorage` mock | Persistence: `saveState`, `loadState`, round-trip fidelity |
| E2E | Manual browser verification | Full user flows in Chrome/Firefox/Safari |

---

## 2. Scope

### In Scope
- `createDefaultState()` — structure and completeness
- `createCard()` — field population, trimming, ID generation
- `addCard()` — state mutation, correct column targeting, invalid column guard
- `deleteCard()` — removal by ID, no-op on unknown ID
- `moveCard()` — cross-column movement, bidirectionality, guard conditions
- `generateId()` — uniqueness, non-empty string output
- `loadState()` — valid data, empty data, malformed JSON, partial corruption
- `saveState()` — write path (via mock), skip-when-unavailable

### Out of Scope
- DOM rendering functions (`renderBoard`, `renderColumn`, `renderCard`) — require browser DOM; covered by E2E
- CSS layout and visual appearance — covered by E2E / manual review
- `handleAddCardClick` / `renderAddForm` — browser event simulation excluded from unit tests

---

## 3. Test Cases by Area

### 3.1 createDefaultState

| TC | Description | Expected Outcome |
|----|-------------|-----------------|
| TC-DS-01 | Returns object with `columns` and `columnOrder` | Both keys present |
| TC-DS-02 | Has exactly three columns | `todo`, `inprogress`, `done` |
| TC-DS-03 | Each column has empty `cards` array | `cards.length === 0` for all |
| TC-DS-04 | `columnOrder` contains all three column IDs in correct sequence | `['todo', 'inprogress', 'done']` |
| TC-DS-05 | Each call returns a new independent object | Mutation of one does not affect another |

### 3.2 createCard

| TC | Description | Expected Outcome |
|----|-------------|-----------------|
| TC-CC-01 | Returns card with provided title and description | Both fields set correctly |
| TC-CC-02 | Trims leading/trailing whitespace from title | `'  hello  '` becomes `'hello'` |
| TC-CC-03 | Trims whitespace from description | Whitespace stripped |
| TC-CC-04 | Uses empty string when description is undefined | `description === ''` |
| TC-CC-05 | Uses empty string when description is null | `description === ''` |
| TC-CC-06 | Generates a non-empty string ID | `id.length > 0` |
| TC-CC-07 | Two calls produce distinct IDs | `card1.id !== card2.id` |

### 3.3 addCard

| TC | Description | Expected Outcome |
|----|-------------|-----------------|
| TC-AC-01 | Adds card to correct column | Card appears in target column's `cards` array |
| TC-AC-02 | Card count in target column increments by 1 | `length` increases by 1 |
| TC-AC-03 | Card has correct title and description | Fields match input |
| TC-AC-04 | No-op when column ID does not exist | State unchanged; no error thrown |
| TC-AC-05 | Multiple cards added in sequence are ordered by insertion | `cards[0]` is first-added |
| TC-AC-06 | Other columns are unaffected | Card counts of other columns unchanged |

### 3.4 deleteCard

| TC | Description | Expected Outcome |
|----|-------------|-----------------|
| TC-DC-01 | Removes card with matching ID from column | Card absent after deletion |
| TC-DC-02 | Column card count decrements by 1 | `length` decreases by 1 |
| TC-DC-03 | Other cards in same column are preserved | Sibling cards unaffected |
| TC-DC-04 | No-op when card ID does not exist in column | State unchanged; no error |
| TC-DC-05 | No-op when column ID does not exist | No error thrown |
| TC-DC-06 | Cards in other columns are unaffected | Cross-column isolation |

### 3.5 moveCard

| TC | Description | Expected Outcome |
|----|-------------|-----------------|
| TC-MC-01 | Card appears in target column after move | Card in target `cards` array |
| TC-MC-02 | Card absent from source column after move | Source column does not contain card |
| TC-MC-03 | Source column card count decrements | `length` decreases by 1 |
| TC-MC-04 | Target column card count increments | `length` increases by 1 |
| TC-MC-05 | Move from `todo` to `inprogress` | Forward move works |
| TC-MC-06 | Move from `done` to `todo` | Backward (reverse) move works |
| TC-MC-07 | No-op when source and target are the same column | State unchanged |
| TC-MC-08 | No-op when card ID does not exist | State unchanged; no error |
| TC-MC-09 | No-op when source column does not exist | No error thrown |
| TC-MC-10 | No-op when target column does not exist | No error thrown |
| TC-MC-11 | Card moved to end of target column (appended) | `cards[cards.length-1]` is the moved card |
| TC-MC-12 | Moving one card does not affect sibling cards | Other cards remain in place |

### 3.6 generateId

| TC | Description | Expected Outcome |
|----|-------------|-----------------|
| TC-GI-01 | Returns a non-empty string | `typeof id === 'string' && id.length > 0` |
| TC-GI-02 | Two consecutive calls return different values | `id1 !== id2` |
| TC-GI-03 | Returns string (not number or object) | `typeof id === 'string'` |

### 3.7 loadState (with localStorage mock)

| TC | Description | Expected Outcome |
|----|-------------|-----------------|
| TC-LS-01 | Returns default state when localStorage is empty | Three empty columns |
| TC-LS-02 | Correctly restores valid persisted state | Cards in correct columns |
| TC-LS-03 | Returns default state on malformed JSON | Graceful fallback, no error thrown |
| TC-LS-04 | Returns default state when parsed object lacks `columns` | Graceful fallback |
| TC-LS-05 | Returns default state when parsed object lacks `columnOrder` | Graceful fallback |
| TC-LS-06 | Returns default state when `storageAvailable` is false | Does not attempt read |
| TC-LS-07 | Repairs missing column by inserting empty default | Partial corruption handled |
| TC-LS-08 | Repairs column with non-array `cards` field | Sets `cards` to `[]` |

### 3.8 saveState (with localStorage mock)

| TC | Description | Expected Outcome |
|----|-------------|-----------------|
| TC-SS-01 | Writes serialized state to correct localStorage key | `localStorage[STORAGE_KEY]` set |
| TC-SS-02 | Skips write when `storageAvailable` is false | `localStorage.setItem` not called |
| TC-SS-03 | Written value can be parsed back to original state | Round-trip fidelity |

---

## 4. Edge Cases and Risk Areas

| Risk | Test Coverage |
|------|---------------|
| Empty title creates card | Tested via `createCard` (input layer validates before calling) |
| Card ID collision | `generateId` uniqueness test (TC-GI-02) |
| Moving non-existent card | TC-MC-08 |
| localStorage unavailable | TC-LS-06, TC-SS-02 |
| Corrupted JSON in storage | TC-LS-03 |
| Partial state corruption | TC-LS-07, TC-LS-08 |
| Same-column move | TC-MC-07 |
| Cross-column isolation on delete | TC-DC-06 |

---

## 5. E2E Manual Test Scenarios

These scenarios are verified manually in a browser. No automation tooling is required.

| Scenario | Steps | Pass Criteria |
|----------|-------|---------------|
| Full add flow | Open app, click "+ Add a card" in To Do, enter title + description, click "Add Card" | Card appears in To Do column |
| Validation — empty title | Open form, click "Add Card" without entering title | Error message shown; no card created |
| Validation — cancel | Open form, click "Cancel" | Form closes; no card created |
| Validation — Escape | Open form, press Escape | Form closes; no card created |
| Move card forward | Add card to To Do, click "Move to In Progress" | Card moves to In Progress; absent from To Do |
| Move card backward | Move card to Done, click "Move to To Do" | Card moves back to To Do |
| Delete card | Add card, click "Delete" | Card removed immediately |
| Persistence — refresh | Add cards, refresh page | Cards restored in correct columns |
| Persistence — close/reopen | Add cards, close tab, reopen | Cards restored |
| Empty state | Clear all cards from a column | "No tasks here" placeholder shown |
| Card count badge | Add 3 cards to a column | Column header shows count "3" |
| Long title | Enter 200-character title | Title truncates with ellipsis; tooltip shows full text |
| No description | Add card with title only | Description area not rendered on card |
| One form at a time | Click "+ Add a card" in To Do, then click it in In Progress | Previous form closes; new form opens in In Progress |

---

## 6. Quality Gates

| Gate | Threshold | Action if Failed |
|------|-----------|-----------------|
| Unit test pass rate | 100% | Block release; investigate failures |
| E2E manual scenarios | All pass | Block release |
| No console errors on load | Zero errors | Investigate and fix before release |
| localStorage round-trip | All persisted data restores correctly | Block release |

---

## 7. Test Execution

```bash
# Run unit tests (requires Node.js >= 14)
node tests/kanban.test.js
```

Expected output: all tests passing with a summary of pass/fail counts.

---

## 8. Known Limitations and Flaky Patterns

| Risk | Assessment |
|------|-----------|
| `generateId` uniqueness — relies on `Date.now()` fallback | Very low collision probability in single-user local context; crypto.randomUUID preferred |
| No DOM-level tests | Render layer tested manually only; acceptable for MVP |
| localStorage mock in Node.js requires manual implementation | Provided in `kanban.test.js` setup |
