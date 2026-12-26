'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { type ComponentProps, Fragment, type ReactNode, useContext } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { cn } from '@/lib/utils'

import { CellContent } from './lib/cell-content'
import {
  COLUMN_LAYOUT,
  HEADER_CLIP,
  getColumnLayout,
  getFooters,
  getHeaderRows,
  getPinnedProps,
} from './lib/columns'
import { getDensity, getRowRoom } from './lib/density'
import { narrowFeatures } from './lib/features'
import { tableLocale, useLocale } from './lib/locale'
import { RowMenuContext, getRowProps } from './lib/row-props'
import { getRowSections, isDetailOpen } from './lib/rows'
import { getSpans } from './lib/spans'
import {
  LoadMore,
  NoRows,
  RefreshError,
  type TableStateProps,
  getRowTotal,
} from './lib/table-states'
import type {
  DataTableColumn,
  DataTableInstance,
  DataTableRow,
  WithFeatures,
} from './lib/types'

// shadcn's table drops the right padding of a cell that contains a checkbox. Limit that
// to checkbox columns, so opening a popup with a checkbox doesn't resize the column.
const CELL_PADDING = '[&:has([role=checkbox])]:pr-2 [&:has(>[role=checkbox])]:pr-0'

// Stock TanStack methods that exist only when their feature is turned on.
type OptionalColumn = Partial<DataTableColumn<WithFeatures<'rowSortingFeature'>, RowData>>

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

function getAriaSort(column: object) {
  const sorted = narrowFeatures<OptionalColumn>(column).getIsSorted?.()
  return sorted ? ARIA_SORT[sorted] : undefined
}

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]'

/**
 * Lets the arrow keys scroll a table with nothing in it to focus. Chrome and Firefox
 * do that themselves, but Safari doesn't.
 */
function makeScrollable(table: HTMLTableElement | null) {
  const container = table?.parentElement
  if (!table || !container) return undefined
  const observer = new ResizeObserver(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = container
    const canScroll = scrollWidth > clientWidth || scrollHeight > clientHeight
    if (canScroll && !table.querySelector(FOCUSABLE)) container.tabIndex = 0
    else container.removeAttribute('tabindex')
  })
  observer.observe(container)
  observer.observe(table)
  return () => observer.disconnect()
}

export interface DataTableProps<TFeatures extends TableFeatures, TData extends RowData>
  extends ComponentProps<'div'>, TableStateProps {
  table: DataTableInstance<TFeatures, TData>
  /** Renders skeleton rows instead of data, for the initial load. */
  isLoading?: boolean
  /** Overlays a spinner on the current rows, for background refetches. */
  isFetching?: boolean
  /** Replaces the default "no results" message. */
  emptyState?: ReactNode
  onRowClick?: (row: DataTableRow<TFeatures, TData>) => void
  /** The panel below an open row. Needs the `expanding` feature and `getRowCanExpand`. */
  renderDetail?: (row: DataTableRow<TFeatures, TData>) => ReactNode
  skeletonRowCount?: number
  /**
   * Keeps the header and footer in view: inside the table, for a table with its own height,
   * or on the page.
   */
  stickyHeader?: 'table' | 'page'
}

export function DataTable<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  isLoading = false,
  isFetching = false,
  emptyState,
  error,
  onRetry,
  infiniteScroll,
  onRowClick,
  renderDetail,
  skeletonRowCount = 5,
  stickyHeader,
  className,
  style,
  ...props
}: DataTableProps<TFeatures, TData>) {
  'use no memo'
  const { loading } = useLocale(tableLocale)
  const hasMenu = useContext(RowMenuContext)
  const { top, center, bottom } = getRowSections(table)
  const headerRows = getHeaderRows(table)
  // The last header row has the columns in the order they show in.
  const columnIds = headerRows.at(-1)?.cells.map(({ header }) => header.column.id) ?? []
  const columnCount = columnIds.length
  const footers = getFooters(table)
  const hasRows = top.length + center.length + bottom.length > 0
  const rowTotal = isLoading ? undefined : getRowTotal(table, infiniteScroll)
  // Loading more rows has its own place, below the last one.
  const isRefreshing = isFetching && !isLoading && !infiniteScroll?.isLoading
  // Without column sizes, the browser fits the columns to their content.
  const layout =
    'columnSizingFeature' in table.options.features ? getColumnLayout(table) : undefined
  // Shared borders don't move with a sticky cell, so each cell draws its own.
  const isSeparate =
    layout !== undefined ||
    stickyHeader !== undefined ||
    'rowPinningFeature' in table.options.features
  const { padding } = getRowRoom(table)
  // Header cells are `h-10`. A row has any height, so this leaves enough for most.
  const rowHeight = `(2rem + 2 * ${padding})`
  const headerHeight = `${stickyHeader ? headerRows.length * 2.5 : 0}rem`
  const footerHeight = `${stickyHeader && footers.length > 0 ? 2.5 : 0}rem`
  const scrollPadding = {
    '--rows-pinned-top': `calc(${headerHeight} + ${top.length} * ${rowHeight})`,
    '--rows-pinned-bottom': `calc(${footerHeight} + ${bottom.length} * ${rowHeight})`,
  }
  const cellClassName = cn(
    CELL_PADDING,
    isSeparate && 'border-b group-last/row:border-b-0',
    layout && 'overflow-hidden text-ellipsis transition-colors',
  )

  const rowClassName = cn(
    cellClassName,
    // Otherwise the padding is the one of your `TableCell`.
    getDensity(table) !== 'normal' && 'py-(--row-padding)',
  )

  // As wide as the table on screen, and in view when the columns scroll sideways.
  const wideClassName = cn(layout && 'sticky start-0 w-[100cqi]')

  const renderRow = (
    row: DataTableRow<TFeatures, TData>,
    index: number,
    rows: DataTableRow<TFeatures, TData>[],
    pinned?: 'top' | 'bottom',
  ) => {
    const edgeClassName = cn(
      pinned === 'top' && 'group-last/row:border-b',
      pinned === 'bottom' && 'group-first/row:border-t',
    )
    const rowProps = getRowProps(row, onRowClick, hasMenu)
    return (
      <Fragment key={row.id}>
        <TableRow
          {...rowProps}
          className={cn(isSeparate && 'group/row', rowProps.onClick && 'cursor-pointer')}
        >
          {columnIds.map((id, column) => {
            const cell = row.getAllCellsByColumnId()[id]
            const { rowSpan, colSpan } = getSpans(cell)
            // Another cell covers this one.
            if (rowSpan === 0 || colSpan === 0) return null
            const pinnedColumn = layout && getPinnedProps(layout.columns, column, colSpan)
            const reachesEnd = rowSpan > 1 && index + rowSpan === rows.length
            return (
              <TableCell
                key={cell.id}
                rowSpan={rowSpan > 1 ? rowSpan : undefined}
                colSpan={colSpan > 1 ? colSpan : undefined}
                className={cn(
                  rowClassName,
                  edgeClassName,
                  isSeparate && reachesEnd && pinned !== 'top' && 'border-b-0',
                  pinnedColumn?.className,
                )}
                style={pinnedColumn?.style}
                aria-colindex={column + 1}
              >
                <CellContent table={table} cell={cell} />
              </TableCell>
            )
          })}
        </TableRow>
        {renderDetail && isDetailOpen(row) && (
          <TableRow
            data-slot='data-table-detail'
            className={cn(isSeparate && 'group/row')}
          >
            <TableCell
              colSpan={columnCount}
              className={cn(
                cellClassName,
                edgeClassName,
                'overflow-visible p-0 whitespace-normal',
              )}
            >
              <div className={cn('p-4', wideClassName)}>{renderDetail(row)}</div>
            </TableCell>
          </TableRow>
        )}
      </Fragment>
    )
  }

  return (
    <div
      data-slot='data-table'
      className={cn(
        'relative overflow-hidden rounded-md border *:data-[slot=table-container]:-outline-offset-2',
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
      style={{
        ...layout?.variables,
        ...{ '--row-padding': padding },
        ...(stickyHeader && scrollPadding),
        ...style,
      }}
      aria-busy={isLoading || isRefreshing}
      {...(layout && { [COLUMN_LAYOUT]: '' })}
      {...props}
    >
      {!!error && !isLoading && hasRows && !infiniteScroll?.error && (
        <RefreshError error={error} onRetry={onRetry} />
      )}
      <Table
        // With a header that sticks to the page, the table doesn't scroll itself.
        ref={stickyHeader === 'page' ? undefined : makeScrollable}
        aria-rowcount={
          rowTotal === undefined || rowTotal === -1
            ? rowTotal
            : headerRows.length + rowTotal
        }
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
                    aria-colindex={start + 1}
                    aria-colspan={layout && span > 1 ? span : undefined}
                    aria-sort={isPlaceholder ? undefined : getAriaSort(header.column)}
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
            {top.map((row, index) => renderRow(row, index, top, 'top'))}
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
                  <TableCell key={cellIndex} className={rowClassName}>
                    <Skeleton className='h-4 w-full' />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : hasRows ? (
            center.map((row, index) => renderRow(row, index, center))
          ) : (
            <TableRow>
              <TableCell colSpan={columnCount} className='h-24 p-0 whitespace-normal'>
                <div className={cn('p-2', wideClassName)}>
                  <NoRows
                    table={table}
                    emptyState={emptyState}
                    error={error}
                    onRetry={onRetry}
                  />
                </div>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
        {!isLoading && infiniteScroll && (
          <TableBody>
            <TableRow className='hover:bg-transparent'>
              <TableCell colSpan={columnCount} className='p-0'>
                <div className={wideClassName}>
                  <LoadMore
                    table={table}
                    infiniteScroll={infiniteScroll}
                    isPaused={isFetching}
                  />
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        )}
        {!isLoading && bottom.length > 0 && (
          <TableBody
            className='sticky z-10 bg-background'
            style={{ bottom: footerHeight }}
          >
            {bottom.map((row, index) => renderRow(row, index, bottom, 'bottom'))}
          </TableBody>
        )}
        {!isLoading && hasRows && footers.length > 0 && (
          <TableFooter
            className={cn('bg-background', stickyHeader && 'sticky bottom-0 z-20')}
          >
            <TableRow className={cn(isSeparate && 'group/row')}>
              {footers.map((footer, index) => {
                const pinned = layout && getPinnedProps(layout.columns, index)
                return (
                  <TableCell
                    key={footer.id}
                    className={cn(
                      cellClassName,
                      'h-10',
                      isSeparate && 'border-t',
                      pinned?.className,
                    )}
                    style={pinned?.style}
                    aria-colindex={index + 1}
                  >
                    <table.FlexRender footer={footer} />
                  </TableCell>
                )
              })}
            </TableRow>
          </TableFooter>
        )}
      </Table>
      {isRefreshing && (
        <div className='absolute inset-0 z-30 flex items-center justify-center bg-background/50'>
          <Spinner aria-label={loading} />
        </div>
      )}
    </div>
  )
}
