'use client'

import {
  type RowData,
  type TableFeatures,
  type TableOptions,
  useTable,
} from '@tanstack/react-table'

import type { DataTableInstance } from './lib/types'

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
  return useTable(options)
}
