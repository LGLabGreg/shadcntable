'use client'

import type { RowData } from '@tanstack/react-table'
import { useLayoutEffect } from 'react'

import { applyColumns, cleanColumns } from './lib/saved-columns'
import type { DataTableInstance, WithFeatures } from './lib/types'

type ColumnFeatures =
  | WithFeatures<'columnSizingFeature'>
  | WithFeatures<'columnOrderingFeature'>
  | WithFeatures<'columnPinningFeature'>
  | WithFeatures<'columnVisibilityFeature'>

/**
 * Remembers the widths, order, pinned places and visibility of the columns on this
 * device. `key` names the table, and is part of the name in `localStorage`.
 *
 * The saved columns are applied right after the first render, so the HTML of a page
 * that was rendered on a server still matches.
 *
 * @example
 * const table = useDataTable({ features, columns, data })
 * useColumnMemory(table, 'users')
 */
export function useColumnMemory<TFeatures extends ColumnFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
  key: string,
) {
  'use no memo'
  // It stays the same for the life of the table, which is a new object in each render.
  const { store } = table

  useLayoutEffect(() => {
    const name = `shadcntable:columns:${key}`
    const read = () => JSON.stringify(cleanColumns(table, store.get()))
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(name) ?? '{}')
      applyColumns(table, Object(saved))
    } catch {
      // People can turn storage off, and it can hold something else.
    }

    let last = read()
    const { unsubscribe } = store.subscribe(() => {
      const next = read()
      if (next === last) return
      last = next
      try {
        localStorage.setItem(name, next)
      } catch {
        // It is off or full.
      }
    })
    return unsubscribe
    // The methods of the first `table` work for all of them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, key]) // oxlint-disable-line react/exhaustive-effect-dependencies
}
