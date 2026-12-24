'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { Inbox } from 'lucide-react'
import type { ComponentProps, KeyboardEvent, MouseEvent, ReactNode } from 'react'

import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { cn } from '@/lib/utils'

import { narrowFeatures } from './lib/features'
import { tableLocale, useLocale } from './lib/locale'
import type {
  DataTableColumn,
  DataTableInstance,
  DataTableRow,
  WithFeatures,
} from './lib/types'

// Clicks on these elements inside a row never trigger `onRowClick`. Popups render
// inside the row they belong to, so a click anywhere in an open menu lands here too.
const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, dialog, [popover], [role="checkbox"], [role="menuitem"], [role="option"]'

// shadcn's table drops the right padding of a cell that contains a checkbox. Limit that
// to checkbox columns, so opening a popup with a checkbox doesn't resize the column.
const CELL_PADDING = '[&:has([role=checkbox])]:pr-2 [&:has(>[role=checkbox])]:pr-0'

// Stock TanStack methods that exist only when their feature is turned on.
type OptionalFeatures = WithFeatures<
  'columnVisibilityFeature' | 'rowSelectionFeature' | 'rowSortingFeature'
>
type OptionalTable<TData extends RowData> = Partial<
  DataTableInstance<OptionalFeatures, TData>
>
type OptionalRow<TData extends RowData> = Partial<DataTableRow<OptionalFeatures, TData>>
type OptionalColumn = Partial<DataTableColumn<OptionalFeatures, RowData>>

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

function getAriaSort(column: object) {
  const sorted = narrowFeatures<OptionalColumn>(column).getIsSorted?.()
  return sorted ? ARIA_SORT[sorted] : undefined
}

function getCells<TFeatures extends TableFeatures, TData extends RowData>(
  row: DataTableRow<TFeatures, TData>,
) {
  const cells = row.getAllCells()
  const visible = narrowFeatures<OptionalRow<TData>>(row).getVisibleCells?.()
  return visible ? narrowFeatures<typeof cells>(visible) : cells
}

export interface DataTableProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> extends ComponentProps<'div'> {
  table: DataTableInstance<TFeatures, TData>
  /** Renders skeleton rows instead of data, for the initial load. */
  isLoading?: boolean
  /** Overlays a spinner on the current rows, for background refetches. */
  isFetching?: boolean
  /** Replaces the default "no results" message. */
  emptyState?: ReactNode
  onRowClick?: (row: DataTableRow<TFeatures, TData>) => void
  skeletonRowCount?: number
}

export function DataTable<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  isLoading = false,
  isFetching = false,
  emptyState,
  onRowClick,
  skeletonRowCount = 5,
  className,
  ...props
}: DataTableProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(tableLocale)
  const rows = table.getRowModel().rows
  const columns =
    narrowFeatures<OptionalTable<TData>>(table).getVisibleLeafColumns?.() ??
    table.getAllLeafColumns()
  const columnCount = columns.length

  const handleRowClick = (
    event: MouseEvent<HTMLElement>,
    row: DataTableRow<TFeatures, TData>,
  ) => {
    const interactive = (event.target as HTMLElement).closest(INTERACTIVE_SELECTOR)
    if (interactive && event.currentTarget.contains(interactive)) return
    onRowClick?.(row)
  }

  const handleRowKeyDown = (
    event: KeyboardEvent<HTMLElement>,
    row: DataTableRow<TFeatures, TData>,
  ) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onRowClick?.(row)
    }
  }

  return (
    <div
      className={cn('relative overflow-hidden rounded-md border', className)}
      aria-busy={isLoading || isFetching}
      {...props}
    >
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  colSpan={header.colSpan}
                  className={CELL_PADDING}
                  aria-sort={getAriaSort(header.column)}
                >
                  {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: skeletonRowCount }, (_, rowIndex) => (
              <TableRow key={rowIndex} data-slot='data-table-skeleton-row'>
                {Array.from({ length: columnCount }, (_, cellIndex) => (
                  <TableCell key={cellIndex}>
                    <Skeleton className='h-4 w-full' />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : rows.length > 0 ? (
            rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={
                  narrowFeatures<OptionalRow<TData>>(row).getIsSelected?.()
                    ? 'selected'
                    : undefined
                }
                className={cn(onRowClick && 'cursor-pointer')}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick ? (event) => handleRowClick(event, row) : undefined}
                onKeyDown={
                  onRowClick ? (event) => handleRowKeyDown(event, row) : undefined
                }
              >
                {getCells(row).map((cell) => (
                  <TableCell key={cell.id} className={CELL_PADDING}>
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={columnCount} className='h-24'>
                {emptyState ?? (
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant='icon'>
                        <Inbox />
                      </EmptyMedia>
                      <EmptyTitle>{locale.noResults}</EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                )}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {isFetching && !isLoading && (
        <div className='absolute inset-0 flex items-center justify-center bg-background/50'>
          <Spinner />
        </div>
      )}
    </div>
  )
}
