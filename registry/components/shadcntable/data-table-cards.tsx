'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import {
  type ComponentProps,
  type ReactNode,
  useContext,
  useSyncExternalStore,
} from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'

import { cn } from '@/lib/utils'

import { CellContent } from './lib/cell-content'
import { getHeaderRows } from './lib/columns'
import { getRowRoom } from './lib/density'
import { getColumnTitle, narrowFeatures } from './lib/features'
import { tableLocale, useLocale } from './lib/locale'
import { RowMenuContext, getRowProps } from './lib/row-props'
import { getRowSections, isDetailOpen, isGroupRow } from './lib/rows'
import { LoadMore, NoRows, RefreshError, type TableStateProps } from './lib/table-states'
import type { DataTableColumn, DataTableInstance, DataTableRow } from './lib/types'

// The same widths as Tailwind's breakpoints.
const BREAKPOINTS = {
  sm: { cards: 'sm:hidden', table: 'max-sm:hidden', query: '(min-width: 40rem)' },
  md: { cards: 'md:hidden', table: 'max-md:hidden', query: '(min-width: 48rem)' },
  lg: { cards: 'lg:hidden', table: 'max-lg:hidden', query: '(min-width: 64rem)' },
}

/**
 * Whether the page is as wide as the breakpoint, or `undefined` on the server and
 * in the first render, which don't know it.
 */
const useIsWide = (query: string) =>
  useSyncExternalStore<boolean | undefined>(
    (onChange) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => undefined,
  )

/** The column's `meta.label`, its header if that is text, or its id. */
function getLabel<TFeatures extends TableFeatures, TData extends RowData>(
  column: DataTableColumn<TFeatures, TData>,
) {
  const { header } = column.columnDef
  const title = getColumnTitle(column)
  return title === column.id && typeof header === 'string' ? header : title
}

export interface DataTableCardsProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
>
  extends ComponentProps<'div'>, TableStateProps {
  table: DataTableInstance<TFeatures, TData>
  /** Shows the cards below this width, and `children` from it. */
  breakpoint?: keyof typeof BREAKPOINTS
  /** The `DataTable` or `DataGrid` for wider screens. */
  children: ReactNode
  /** Renders skeleton cards instead of data, for the initial load. */
  isLoading?: boolean
  /** Overlays a spinner on the current rows, for background refetches. */
  isFetching?: boolean
  /** Replaces the default "no results" message. */
  emptyState?: ReactNode
  onRowClick?: (row: DataTableRow<TFeatures, TData>) => void
  /** The panel in an open card. Needs the `expanding` feature and `getRowCanExpand`. */
  renderDetail?: (row: DataTableRow<TFeatures, TData>) => ReactNode
  skeletonRowCount?: number
}

type CardListProps<TFeatures extends TableFeatures, TData extends RowData> = Omit<
  DataTableCardsProps<TFeatures, TData>,
  'breakpoint' | 'children'
>

function CardList<TFeatures extends TableFeatures, TData extends RowData>({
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
  className,
  'aria-label': label,
  'aria-labelledby': labelledBy,
  ...props
}: CardListProps<TFeatures, TData>) {
  'use no memo'
  const { loading } = useLocale(tableLocale)
  const hasMenu = useContext(RowMenuContext)
  const { top, center, bottom } = getRowSections(table)
  const rows = [...top, ...center, ...bottom]
  // The last header row has the columns in the order they show in.
  const columns =
    getHeaderRows(table)
      .at(-1)
      ?.cells.map(({ header }) => header.column) ?? []
  // The first column with data is the title. The buttons and checkboxes around it
  // have no label, so they go next to it.
  const title = columns.find(({ accessorFn }) => accessorFn !== undefined)
  const heading = columns.filter(
    (column) => column === title || column.accessorFn === undefined,
  )
  const details = columns.filter((column) => !heading.includes(column))
  const isRefreshing = isFetching && !isLoading && !infiniteScroll?.isLoading
  const cardStyle = { padding: `calc(${getRowRoom(table).padding} + 0.25rem)` }
  const cardClassName =
    'min-w-0 space-y-2 rounded-md border bg-background text-sm data-[state=selected]:bg-muted'

  const renderCard = (row: DataTableRow<TFeatures, TData>) => {
    const cells = row.getAllCellsByColumnId()
    // The columns that a group is made of show in its title.
    const groupId = narrowFeatures<{ groupingColumnId?: string }>(row).groupingColumnId
    const cardTitle = isGroupRow(row)
      ? columns.filter(({ id, accessorFn }) => id === groupId || accessorFn === undefined)
      : heading
    const cardDetails = isGroupRow(row)
      ? columns.filter((column) => !cardTitle.includes(column))
      : details
    const rowProps = getRowProps(row, onRowClick, hasMenu)
    return (
      <li
        key={row.id}
        {...rowProps}
        style={cardStyle}
        className={cn(
          cardClassName,
          // Cards out of view cost no layout.
          '[contain-intrinsic-size:auto_10rem] [content-visibility:auto]',
          rowProps.onClick && 'cursor-pointer',
        )}
      >
        <div className='flex min-h-6 items-center gap-3'>
          {cardTitle.map((column) => (
            <div
              key={column.id}
              className={cn(
                'empty:hidden',
                column.accessorFn && 'min-w-0 flex-1 font-medium wrap-anywhere',
              )}
            >
              <CellContent table={table} cell={cells[column.id]} />
            </div>
          ))}
        </div>
        {cardDetails.length > 0 && (
          <dl className='space-y-1'>
            {cardDetails.map((column) => (
              <div
                key={column.id}
                className={cn(
                  'flex justify-between gap-4',
                  // Most columns have nothing to show for a group.
                  isGroupRow(row) && 'has-[dd:empty]:hidden',
                )}
              >
                <dt className='shrink-0 text-muted-foreground in-data-[state=selected]:text-foreground'>
                  {getLabel(column)}
                </dt>
                <dd className='min-w-0 text-end wrap-anywhere'>
                  <CellContent table={table} cell={cells[column.id]} />
                </dd>
              </div>
            ))}
          </dl>
        )}
        {renderDetail && isDetailOpen(row) && (
          <div data-slot='data-table-detail' className='border-t pt-2'>
            {renderDetail(row)}
          </div>
        )}
      </li>
    )
  }

  return (
    <div
      data-slot='data-table-cards'
      className={cn('relative', className)}
      aria-busy={isLoading || isRefreshing}
      {...props}
    >
      {!!error && !isLoading && rows.length > 0 && !infiniteScroll?.error && (
        <RefreshError error={error} onRetry={onRetry} />
      )}
      {isLoading || rows.length > 0 ? (
        <ul
          // Safari drops the role of a list without markers.
          // oxlint-disable-next-line jsx-a11y/no-redundant-roles
          role='list'
          aria-label={label}
          aria-labelledby={labelledBy}
          data-slot='data-table-card-list'
          className='space-y-2'
        >
          {isLoading
            ? Array.from({ length: skeletonRowCount }, (_, index) => (
                <li key={index} style={cardStyle} className={cardClassName}>
                  <Skeleton className='h-5 w-1/2' />
                  <Skeleton className='h-4 w-full' />
                  <Skeleton className='h-4 w-full' />
                </li>
              ))
            : rows.map(renderCard)}
        </ul>
      ) : (
        <div className='rounded-md border p-2'>
          <NoRows table={table} emptyState={emptyState} error={error} onRetry={onRetry} />
        </div>
      )}
      {!isLoading && infiniteScroll && (
        <LoadMore table={table} infiniteScroll={infiniteScroll} isPaused={isFetching} />
      )}
      {isRefreshing && (
        <div className='absolute inset-0 z-30 flex items-center justify-center bg-background/50'>
          <Spinner aria-label={loading} />
        </div>
      )}
    </div>
  )
}

/**
 * Shows each row as a card on a phone, and `children` on a wider screen. The
 * server renders both, and CSS hides one, so nothing moves when the page loads.
 */
export function DataTableCards<TFeatures extends TableFeatures, TData extends RowData>({
  breakpoint = 'md',
  children,
  className,
  ...props
}: DataTableCardsProps<TFeatures, TData>) {
  'use no memo'
  const { cards, table, query } = BREAKPOINTS[breakpoint]
  const isWide = useIsWide(query)

  return (
    <>
      {isWide !== true && <CardList {...props} className={cn(cards, className)} />}
      {isWide !== false && <div className={cn('contents', table)}>{children}</div>}
    </>
  )
}
