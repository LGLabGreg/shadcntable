'use client'

import {
  type RowData,
  type TableFeatures,
  type TableOptions,
  useTable,
} from '@tanstack/react-table'
import { useLayoutEffect } from 'react'

import { narrowFeatures } from './lib/features'
import type { DataTableInstance, WithFeatures } from './lib/types'

export type UseDataTableOptions<
  TFeatures extends TableFeatures,
  TData extends RowData,
> = TableOptions<TFeatures, TData>

/**
 * Creates a table with the features you pass, built with `dataTableFeatures`.
 *
 * Accepts every TanStack Table option, so any slice of state can be left to
 * the table, seeded with `initialState`, or controlled with `state` and its
 * matching `on[Slice]Change` callback. Pass `manualPagination`,
 * `manualSorting` or `manualFiltering` with `rowCount` for server-side data, or let
 * `useServerTable` do it.
 *
 * Keep `features`, `data` and `columns` referentially stable between renders.
 */
export function useDataTable<TFeatures extends TableFeatures, TData extends RowData>(
  options: UseDataTableOptions<TFeatures, TData>,
): DataTableInstance<TFeatures, TData> {
  'use no memo'
  const table = useTable(options)
  useLastPage(table)
  return table
}

/** Goes to the last page when the open one is gone, for example with closed groups. */
function useLastPage(instance: object) {
  'use no memo'
  const table =
    narrowFeatures<
      Partial<DataTableInstance<WithFeatures<'rowPaginationFeature'>, RowData>>
    >(instance)

  useLayoutEffect(() => {
    const { pageIndex = 0 } = table.state?.pagination ?? {}
    // Only the server knows its last page.
    if (pageIndex === 0 || table.options?.manualPagination) return
    const pageCount = table.getPageCount?.() ?? 0
    // Without rows, the data may still load, and a link's page is kept.
    if (pageCount > 0 && pageIndex >= pageCount)
      table.setPagination?.((old) => ({
        ...old,
        pageIndex: Math.min(old.pageIndex, pageCount - 1),
      }))
  })
}
