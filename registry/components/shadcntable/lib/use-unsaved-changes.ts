import { useSyncExternalStore } from 'react'

import type { EditingTable } from '../features/editing'

/**
 * For save and discard buttons, in a table with `collectCellChanges`.
 *
 * @example
 * const { count, isSaving, save, discard } = useUnsavedChanges(table)
 * <Button onClick={save} disabled={count === 0 || isSaving}>Save</Button>
 */
export function useUnsavedChanges({ cellChanges }: EditingTable) {
  const { subscribe, unsavedCount, isSaving, save, discard } = cellChanges
  return {
    /** How many cells wait to be saved. */
    count: useSyncExternalStore(subscribe, unsavedCount, unsavedCount),
    isSaving: useSyncExternalStore(subscribe, isSaving, isSaving),
    save: () => void save(),
    discard: () => void discard(),
  }
}
