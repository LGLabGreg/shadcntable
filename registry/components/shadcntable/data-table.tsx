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

import {
  COLUMN_LAYOUT,
  HEADER_CLIP,
  getColumnLayout,
  getHeaderRows,
  getPinnedProps,
} from './lib/columns'
import { narrowFeatures } from './lib/features'
import { tableLocale, useLocale } from './lib/locale'
import { getRowSections } from './lib/rows'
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
type OptionalFeatures = WithFeatures<'rowSelectionFeature' | 'rowSortingFeature'>
type OptionalRow<TData extends RowData> = Partial<DataTableRow<OptionalFeatures, TData>>
type OptionalColumn = Partial<DataTableColumn<OptionalFeatures, RowData>>

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

function getAriaSort(column: object) {
  const sorted = narrowFeatures<OptionalColumn>(column).getIsSorted?.()
  return sorted ? ARIA_SORT[sorted] : undefined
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
  /**
   * Keeps the header in view: inside the table, for a table with its own height,
   * or on the page.
   */
  stickyHeader?: 'table' | 'page'
}

export function DataTable<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  isLoading = false,
  isFetching = false,
  emptyState,
  onRowClick,
  skeletonRowCount = 5,
  stickyHeader,
  className,
  style,
  ...props
}: DataTableProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(tableLocale)
  const { top, center, bottom } = getRowSections(table)
  const headerRows = getHeaderRows(table)
  // The last header row has the columns in the order they show in.
  const columnIds = headerRows.at(-1)?.cells.map(({ header }) => header.column.id) ?? []
  const columnCount = columnIds.length
  // Without column sizes, the browser fits the columns to their content.
  const layout =
    'columnSizingFeature' in table.options.features ? getColumnLayout(table) : undefined
  // Shared borders don't move with a sticky cell, so each cell draws its own.
  const isSeparate =
    layout !== undefined ||
    stickyHeader !== undefined ||
    'rowPinningFeature' in table.options.features
  // Header cells are `h-10`. A row has any height, so this leaves enough for most.
  const headerHeight = `${stickyHeader ? headerRows.length * 2.5 : 0}rem`
  const scrollPadding = {
    '--rows-pinned-top': `calc(${headerHeight} + ${top.length * 3}rem)`,
    '--rows-pinned-bottom': `${bottom.length * 3}rem`,
  }
  const cellClassName = cn(
    CELL_PADDING,
    isSeparate && 'border-b group-last/row:border-b-0',
    layout && 'overflow-hidden text-ellipsis transition-colors',
  )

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

  const renderRow = (row: DataTableRow<TFeatures, TData>, pinned?: 'top' | 'bottom') => (
    <TableRow
      key={row.id}
      data-row-id={row.id}
      data-state={
        narrowFeatures<OptionalRow<TData>>(row).getIsSelected?.() ? 'selected' : undefined
      }
      className={cn(isSeparate && 'group/row', onRowClick && 'cursor-pointer')}
      tabIndex={onRowClick ? 0 : undefined}
      onClick={onRowClick ? (event) => handleRowClick(event, row) : undefined}
      onKeyDown={onRowClick ? (event) => handleRowKeyDown(event, row) : undefined}
    >
      {columnIds.map((id, index) => {
        const cell = row.getAllCellsByColumnId()[id]
        const pinnedColumn = layout && getPinnedProps(layout.columns, index)
        return (
          <TableCell
            key={cell.id}
            className={cn(
              cellClassName,
              pinned === 'top' && 'group-last/row:border-b',
              pinned === 'bottom' && 'group-first/row:border-t',
              pinnedColumn?.className,
            )}
            style={pinnedColumn?.style}
            aria-colindex={layout && index + 1}
          >
            <table.FlexRender cell={cell} />
          </TableCell>
        )
      })}
    </TableRow>
  )

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-md border',
        // Sticky cells are solid, so the rest has to match them.
        isSeparate && 'isolate bg-background',
        layout &&
          '*:data-[slot=table-container]:@container *:data-[slot=table-container]:[scroll-padding-inline:var(--columns-pinned-start)_var(--columns-pinned-end)]',
        stickyHeader === 'table' &&
          'flex flex-col *:data-[slot=table-container]:min-h-0 *:data-[slot=table-container]:scroll-pt-(--rows-pinned-top) *:data-[slot=table-container]:scroll-pb-(--rows-pinned-bottom)',
        // Anything that scrolls or hides would keep the header from the page.
        stickyHeader === 'page' &&
          'overflow-clip *:data-[slot=table-container]:overflow-visible',
        className,
      )}
      style={{ ...layout?.variables, ...(stickyHeader && scrollPadding), ...style }}
      aria-busy={isLoading || isFetching}
      {...(layout && { [COLUMN_LAYOUT]: '' })}
      {...props}
    >
      <Table
        className={cn(
          isSeparate && 'border-separate border-spacing-0',
          // As wide as its columns, which are what grows.
          layout && 'w-px table-fixed',
        )}
      >
        {layout && (
          <colgroup>
            {columnIds.map((id, index) => (
              <col key={id} style={{ width: `var(--column-${index})` }} />
            ))}
          </colgroup>
        )}
        <TableHeader className={cn(stickyHeader && 'sticky top-0 z-20 bg-background')}>
          {headerRows.map(({ id, cells }) => (
            <TableRow key={id} className={cn(isSeparate && 'group/row')}>
              {cells.map(({ header, start, span, isPlaceholder }) => {
                const pinned = layout && getPinnedProps(layout.columns, start, span)
                // An empty header is an error to a screen reader.
                const HeaderCell = isPlaceholder ? TableCell : TableHead
                return (
                  <HeaderCell
                    key={header.id}
                    colSpan={span}
                    className={cn(
                      CELL_PADDING,
                      isSeparate && 'border-b',
                      layout && ['relative transition-colors', HEADER_CLIP],
                      pinned?.className,
                    )}
                    style={pinned?.style}
                    data-column-id={isPlaceholder ? undefined : header.column.id}
                    aria-colindex={layout && start + 1}
                    aria-colspan={layout && span > 1 ? span : undefined}
                    aria-sort={getAriaSort(header.column)}
                  >
                    {isPlaceholder ? null : <table.FlexRender header={header} />}
                  </HeaderCell>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        {!isLoading && top.length > 0 && (
          <TableBody className='sticky z-10 bg-background' style={{ top: headerHeight }}>
            {top.map((row) => renderRow(row, 'top'))}
          </TableBody>
        )}
        <TableBody>
          {isLoading ? (
            Array.from({ length: skeletonRowCount }, (_, rowIndex) => (
              <TableRow
                key={rowIndex}
                data-slot='data-table-skeleton-row'
                className={cn(isSeparate && 'group/row')}
              >
                {Array.from({ length: columnCount }, (_, cellIndex) => (
                  <TableCell key={cellIndex} className={cellClassName}>
                    <Skeleton className='h-4 w-full' />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : top.length + center.length + bottom.length > 0 ? (
            center.map((row) => renderRow(row))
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
        {!isLoading && bottom.length > 0 && (
          <TableBody className='sticky bottom-0 z-10 bg-background'>
            {bottom.map((row) => renderRow(row, 'bottom'))}
          </TableBody>
        )}
      </Table>
      {isFetching && !isLoading && (
        <div className='absolute inset-0 z-30 flex items-center justify-center bg-background/50'>
          <Spinner />
        </div>
      )}
    </div>
  )
}
