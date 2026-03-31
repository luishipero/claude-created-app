/* ============================================================
   pages/index.js — Root Page
   Consumes useKanban hook and renders the Board component.
   Board is wrapped in BoardErrorBoundary for fault containment.
   ============================================================ */

import Head from 'next/head';
import { useKanban } from '../hooks/useKanban.js';
import Board from '../components/Board.js';
import BoardErrorBoundary from '../components/BoardErrorBoundary.js';

export default function HomePage() {
  const {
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
  } = useKanban();

  return (
    <>
      <Head>
        <title>Kanban Board</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta charSet="UTF-8" />
      </Head>
      <BoardErrorBoundary>
        <Board
          state={state}
          addCard={addCard}
          deleteCard={deleteCard}
          moveCard={moveCard}
          setFilterText={setFilterText}
          setWipLimit={setWipLimit}
          addAssignee={addAssignee}
          assignCard={assignCard}
          addDependency={addDependency}
          removeDependency={removeDependency}
          snoozeCard={snoozeCard}
          storageAvailable={storageAvailable}
        />
      </BoardErrorBoundary>
    </>
  );
}
