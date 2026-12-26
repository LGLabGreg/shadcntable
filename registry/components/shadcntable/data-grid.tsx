'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import type { ReactNode } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'

import { cn } from '@/lib/utils'

import { GridRoot, type GridRootProps } from './grid/grid-root'
import { type GridPrimitive, createGridPrimitive } from './grid/primitive'
import { getRowRoom } from './lib/density'
import { tableLocale, useLocale } from './lib/locale'
import {
  LoadMore,
  NoRows,
  RefreshError,
  type TableStateProps,
  getRowTotal,
} from './lib/table-states'
import type { DataTableInstance, DataTableRow } from './lib/types'

export { tableCell, valueCell } from './grid/cell-redraws'

/** What a screen reader calls the grid. It can't be left out. */
type AccessibleName =
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-labelledby': string; 'aria-label'?: never }

interface DataGridOptions<
  TFeatures extends TableFeatures,
  TData extends RowData,
> extends TableStateProps {
  table: DataTableInstance<TFeatures, TData>
  /** Renders skeleton rows instead of data, for the initial load. */
  isLoading?: boolean
  /** Overlays a spinner on the current rows, for background refetches. */
  isFetching?: boolean
  /** Replaces the default "no results" message. */
  emptyState?: ReactNode
  /** Runs on a click, and on Enter or Space in a cell without a control. */
  onRowClick?: (row: DataTableRow<TFeatures, TData>) => void
  /** The panel below an open row. Needs the `expanding` feature and `getRowCanExpand`. */
  renderDetail?: (row: DataTableRow<TFeatures, TData>) => ReactNode
  skeletonRowCount?: number
  /**
   * Renders only the rows in view. On by default from 100 rows. The grid needs a
   * limited height for it, and has a `max-height` of its own that you can replace.
   */
  virtual?: boolean
  /**
   * Pixels per row. With `measureRows`, the smallest height. The `density` feature
   * makes rows 8 less or 12 more.
   */
  rowHeight?: number
  /** Lets rows grow with their content. Slower, since each new row is measured. */
  measureRows?: boolean
  /** A grid that does more, such as `cellSelectionGrid` or `cellEditingGrid`. */
  grid?: GridPrimitive<NoInfer<TFeatures>>
  className?: string
}

export type DataGridProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> = DataGridOptions<TFeatures, TData> & AccessibleName

const plainGrid = createGridPrimitive()

// Above this, rendering every row takes longer than one frame.
const VIRTUAL_FROM = 100

/**
 * A data table that moves with the arrow keys and renders only the rows in view.
 * It takes the same `table` as `DataTable`.
 */
export function DataGrid<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  isLoading = false,
  isFetching = false,
  emptyState,
  error,
  onRetry,
  infiniteScroll,
  skeletonRowCount = 5,
  // With the rows that are closed, so opening one doesn't switch it on.
  virtual = table.getRowModel().flatRows.length >= VIRTUAL_FROM,
  rowHeight = 40,
  measureRows = false,
  grid = plainGrid,
  className,
  ...props
}: DataGridProps<TFeatures, TData>) {
  'use no memo'
  const { loading } = useLocale(tableLocale)
  const hasRows = table.getRowModel().rows.length > 0
  // Loading more rows has its own place, below the last one.
  const isRefreshing = isFetching && !isLoading && !infiniteScroll?.isLoading
  const root: GridRootProps<TFeatures, TData> = {
    ...props,
    primitive: grid,
    table,
    isLoading,
    isBusy: isLoading || isRefreshing,
    skeletonRowCount,
    skeleton: <Skeleton className='h-4 w-full' />,
    emptyState: (
      <NoRows table={table} emptyState={emptyState} error={error} onRetry={onRetry} />
    ),
    rowTotal: getRowTotal(table, infiniteScroll),
    loadMore: infiniteScroll && (
      <LoadMore table={table} infiniteScroll={infiniteScroll} isPaused={isFetching} />
    ),
    isVirtual: virtual,
    rowHeight: rowHeight + getRowRoom(table).height,
    measureRows,
  }

  return (
    <div
      data-slot='data-grid-container'
      className={cn(
        'relative flex flex-col overflow-hidden rounded-md border bg-background text-sm',
        virtual && 'max-h-160',
        className,
      )}
    >
      {!!error && !isLoading && hasRows && !infiniteScroll?.error && (
        <RefreshError error={error} onRetry={onRetry} />
      )}
      <GridRoot {...root} />
      {isRefreshing && (
        <div className='absolute inset-0 z-30 flex items-center justify-center bg-background/50'>
          <Spinner aria-label={loading} />
        </div>
      )}
    </div>
  )
}
