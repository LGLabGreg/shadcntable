import { useSyncExternalStore } from 'react'

import type { EditingTable } from '../features/editing'

/**
 * For undo and redo buttons.
 *
 * @example
 * const { undo, canUndo } = useCellHistory(table)
 * <Button onClick={undo} disabled={!canUndo}>Undo</Button>
 */
export function useCellHistory({ cellChanges }: EditingTable) {
  const { canUndo, canRedo, undo, redo, subscribeToHistory } = cellChanges
  return {
    undo: () => void undo(),
    redo: () => void redo(),
    canUndo: useSyncExternalStore(subscribeToHistory, canUndo, canUndo),
    canRedo: useSyncExternalStore(subscribeToHistory, canRedo, canRedo),
  }
}
