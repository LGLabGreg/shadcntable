'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { Inbox } from 'lucide-react'
import type { ReactNode } from 'react'

import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'

import { cn } from '@/lib/utils'

import { GridRoot, type GridRootProps } from './grid/grid-root'
import { type GridPrimitive, createGridPrimitive } from './grid/primitive'
import { tableLocale, useLocale } from './lib/locale'
import type { DataTableInstance, DataTableRow } from './lib/types'

export { tableCell, valueCell } from './grid/cell-redraws'

/** What a screen reader calls the grid. It can't be left out. */
type AccessibleName =
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-labelledby': string; 'aria-label'?: never }

interface DataGridOptions<TFeatures extends TableFeatures, TData extends RowData> {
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
  /** Pixels per row. With `measureRows`, the smallest height. */
  rowHeight?: number
  /** Lets rows grow with their content. Slower, since each new row is measured. */
  measureRows?: boolean
  /** A grid with extensions, from `createGridPrimitive`. Create it outside your component. */
  grid?: GridPrimitive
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
  const locale = useLocale(tableLocale)
  const root: GridRootProps<TFeatures, TData> = {
    ...props,
    primitive: grid,
    table,
    isLoading,
    isBusy: isLoading || isFetching,
    skeletonRowCount,
    skeleton: <Skeleton className='h-4 w-full' />,
    emptyState: emptyState ?? (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant='icon'>
            <Inbox />
          </EmptyMedia>
          <EmptyTitle>{locale.noResults}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    ),
    isVirtual: virtual,
    rowHeight,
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
      <GridRoot {...root} />
      {isFetching && !isLoading && (
        <div className='absolute inset-0 z-30 flex items-center justify-center bg-background/50'>
          <Spinner />
        </div>
      )}
    </div>
  )
}
