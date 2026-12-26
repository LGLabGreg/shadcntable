'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { Inbox, TriangleAlert } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'

import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'

import { cn } from '@/lib/utils'

import { narrowFeatures } from './features'
import { tableLocale, useLocale } from './locale'
import type { DataTableInstance, WithFeatures } from './types'

type OptionalFeatures = WithFeatures<
  'columnFilteringFeature' | 'globalFilteringFeature' | 'rowSortingFeature'
>
type OptionalTable = Partial<DataTableInstance<OptionalFeatures, RowData>>
type OptionalState = Partial<DataTableInstance<OptionalFeatures, RowData>['state']>

/** Loads more rows when the last ones come close to view. */
export interface InfiniteScroll {
  /** Whether the server has rows after the last loaded one. */
  hasMore: boolean
  /** Whether the next rows are loading. */
  isLoading: boolean
  /** Shown below the rows when the next ones failed. `true` shows a default message. */
  error?: ReactNode
  /** Loads the next rows. Also runs when someone tries again after an error. */
  onLoadMore: () => void | Promise<unknown>
}

export interface TableStateProps {
  /**
   * Shows that loading failed, in place of the rows or above the ones that are
   * there. `true` shows a default message.
   */
  error?: ReactNode
  /** Adds a button to the error. */
  onRetry?: () => void | Promise<unknown>
  /** Loads more rows when the last ones come close to view. */
  infiniteScroll?: InfiniteScroll
}

interface ActionButtonProps {
  onClick: () => void | Promise<unknown>
  children: ReactNode
}

/** A button that is gone after a click, so it leaves focus on what is around it. */
function ActionButton({ onClick, children }: ActionButtonProps) {
  return (
    <Button
      variant='outline'
      size='sm'
      className='pointer-coarse:h-10'
      onClick={(event) => {
        const around = (event.target as HTMLElement).closest<HTMLElement>(
          '[data-slot=data-table-load-more], [data-slot=data-table], [data-slot=data-grid-container], [data-slot=data-table-cards]',
        )
        if (around) {
          around.tabIndex = -1
          around.focus({ preventScroll: true })
        }
        void onClick()
      }}
    >
      {children}
    </Button>
  )
}

interface NoRowsProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> extends Pick<TableStateProps, 'error' | 'onRetry'> {
  table: DataTableInstance<TFeatures, TData>
  emptyState: ReactNode
}

/** What a table without rows shows: an error, or that nothing was found. */
export function NoRows<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  emptyState,
  error,
  onRetry,
}: NoRowsProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(tableLocale)
  const { columnFilters, globalFilter } = narrowFeatures<OptionalState>(table.store.get())
  const { resetColumnFilters, resetGlobalFilter } = narrowFeatures<OptionalTable>(table)

  if (error) {
    return (
      <Empty role='alert'>
        <EmptyHeader>
          <EmptyMedia variant='icon'>
            <TriangleAlert />
          </EmptyMedia>
          <EmptyTitle>{error === true ? locale.loadFailed : error}</EmptyTitle>
        </EmptyHeader>
        {onRetry && (
          <EmptyContent>
            <ActionButton onClick={onRetry}>{locale.retry}</ActionButton>
          </EmptyContent>
        )}
      </Empty>
    )
  }
  if (emptyState != null) return emptyState
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant='icon'>
          <Inbox />
        </EmptyMedia>
        <EmptyTitle>{locale.noResults}</EmptyTitle>
      </EmptyHeader>
      {(!!columnFilters?.length || !!globalFilter) && (
        <EmptyContent>
          <ActionButton
            onClick={() => {
              resetGlobalFilter?.(true)
              resetColumnFilters?.(true)
            }}
          >
            {locale.clearFilters}
          </ActionButton>
        </EmptyContent>
      )}
    </Empty>
  )
}

/** The error above rows that are still there. */
export function RefreshError({
  error,
  onRetry,
}: Pick<TableStateProps, 'error' | 'onRetry'>) {
  const locale = useLocale(tableLocale)
  return (
    <div
      role='alert'
      className='flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2 text-sm'
    >
      <TriangleAlert className='size-4 text-destructive' />
      <span className='me-auto'>{error === true ? locale.loadFailed : error}</span>
      {onRetry && <ActionButton onClick={onRetry}>{locale.retry}</ActionButton>}
    </div>
  )
}

/** The rows a screen reader counts, `-1` when nobody knows, or `undefined` when all are loaded. */
export function getRowTotal(
  table: object & { options: object },
  infiniteScroll: InfiniteScroll | undefined,
) {
  if (!infiniteScroll?.hasMore) return undefined
  return narrowFeatures<{ rowCount?: number }>(table.options).rowCount ?? -1
}

/**
 * Runs once, when the end of the rows comes close to view. A new one after each
 * page goes on until the rows fill the table.
 */
function EndOfRows({ onReach }: { onReach: () => void | Promise<unknown> }) {
  const end = useRef<HTMLDivElement>(null)
  const reach = useRef(onReach)
  useEffect(() => {
    reach.current = onReach
  })
  useEffect(() => {
    // Its first call says whether the end is in view already.
    const observer = new IntersectionObserver((entries) => {
      if (!entries.at(-1)?.isIntersecting) return
      observer.disconnect()
      void reach.current()
    })
    if (end.current) observer.observe(end.current)
    return () => observer.disconnect()
  }, [])

  // Reaches up over the last rows, so that more load before the end is in view.
  return (
    <div
      ref={end}
      aria-hidden
      className='pointer-events-none absolute inset-x-0 bottom-0 h-75'
    />
  )
}

interface LoadMoreProps<TFeatures extends TableFeatures, TData extends RowData> {
  table: DataTableInstance<TFeatures, TData>
  infiniteScroll: InfiniteScroll
  /** While other rows are on their way, the next ones would be of the old request. */
  isPaused: boolean
}

/** The end of the loaded rows. It asks for more when it comes close to view. */
export function LoadMore<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  infiniteScroll: { hasMore, isLoading, error, onLoadMore },
  isPaused,
}: LoadMoreProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(tableLocale)
  const root = useRef<HTMLDivElement>(null)
  const rowCount = table.getRowModel().rows.length
  const { rowCount: total } = narrowFeatures<{ rowCount?: number }>(table.options)
  const isReady = hasMore && !isLoading && !error && !isPaused

  // Other rows start at the top. Without this, the first page would show its end.
  const { sorting, columnFilters, globalFilter } = narrowFeatures<OptionalState>(
    table.store.get(),
  )
  const query = useRef({ sorting, columnFilters, globalFilter })
  useEffect(() => {
    const last = query.current
    query.current = { sorting, columnFilters, globalFilter }
    if (
      last.sorting === sorting &&
      last.columnFilters === columnFilters &&
      last.globalFilter === globalFilter
    ) {
      return
    }
    root.current
      ?.closest('[data-slot=table-container], [role=grid], [role=treegrid]')
      ?.scrollTo({ top: 0 })
  }, [sorting, columnFilters, globalFilter])

  return (
    <div
      ref={root}
      data-slot='data-table-load-more'
      className={cn(
        'relative flex items-center justify-center gap-3 px-3 text-sm whitespace-normal [overflow-anchor:none]',
        (hasMore || isLoading || !!error) && 'min-h-12 border-t py-1',
      )}
    >
      {isReady && <EndOfRows key={rowCount} onReach={onLoadMore} />}
      <div role='status' className='flex items-center gap-2 text-muted-foreground'>
        {isLoading ? (
          <>
            <Spinner role='presentation' aria-label={undefined} aria-hidden />
            {locale.loadingMore}
          </>
        ) : (
          !error && <span className='sr-only'>{locale.rowsLoaded(rowCount, total)}</span>
        )}
      </div>
      {!!error && !isLoading && (
        <div
          role='alert'
          className='flex flex-wrap items-center justify-center gap-x-3 gap-y-2'
        >
          <TriangleAlert className='size-4 text-destructive' />
          {error === true ? locale.loadMoreFailed : error}
          <ActionButton onClick={onLoadMore}>{locale.retry}</ActionButton>
        </div>
      )}
    </div>
  )
}
