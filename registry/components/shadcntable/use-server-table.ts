'use client'

import {
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type SortingState,
  functionalUpdate,
} from '@tanstack/react-table'
import { useEffect, useMemo, useState } from 'react'

import { type DataTableFilter, getColumnFilters, readFilterValue } from './lib/filter'
import type {
  ServerCursorRequest,
  ServerPageRequest,
  ServerQuery,
  ServerResponse,
} from './lib/server-request'

// Long enough that typing sends one request, at the end.
const SEARCH_DELAY = 300
const DEFAULT_PAGE_SIZE = 10
const NO_ROWS: never[] = []

/** The request that was open when an answer first came, by the rows in it. */
const answers = new WeakMap<unknown[], { rowCount?: number; request: string }>()

function isAnswerTo(request: string, rows: unknown[], rowCount: number | undefined) {
  let answer = answers.get(rows)
  // Empty rows can be the same array with another count.
  if (!answer || answer.rowCount !== rowCount) {
    answer = { rowCount, request }
    answers.set(rows, answer)
  }
  return answer.request === request
}

interface ServerTableOptions {
  /** The table's columns. Their filters tell what each filter in the request means. */
  columns: readonly object[]
  /** What the table starts with. */
  initialState?: {
    sorting?: SortingState
    columnFilters?: ColumnFiltersState
    globalFilter?: string
    pageSize?: number
  }
  /** Holds the state somewhere else, such as `useTableUrlState`. Pass the callbacks too. */
  state?: ServerTableState<unknown>['state']
  onSortingChange?: OnChangeFn<SortingState>
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>
  onGlobalFilterChange?: OnChangeFn<string | undefined>
  /** Goes back to the first page itself when the query changes. */
  onPaginationChange?: OnChangeFn<PaginationState>
}

/** The options to spread into `useDataTable`. */
export interface ServerTableState<TData> {
  data: TData[]
  rowCount: number | undefined
  pageCount: number | undefined
  manualSorting: true
  manualFiltering: true
  manualPagination: true
  state: {
    sorting: SortingState
    columnFilters: ColumnFiltersState
    globalFilter: string
    pagination: PaginationState
  }
  onSortingChange: OnChangeFn<SortingState>
  onColumnFiltersChange: OnChangeFn<ColumnFiltersState>
  onGlobalFilterChange: OnChangeFn<string | undefined>
  onPaginationChange: OnChangeFn<PaginationState>
}

export interface ServerTable<TRequest, TArgs extends unknown[] = []> {
  /**
   * What to ask the server for. It is plain JSON, and stays the same object until
   * something in it changes, so it works as a query key.
   */
  request: TRequest
  getTableOptions<TData>(
    this: void,
    response: ServerResponse<TData> | undefined,
    ...args: TArgs
  ): ServerTableState<TData>
}

function getFilterRequest(
  { id, value: stored }: ColumnFiltersState[number],
  filter: DataTableFilter | undefined,
) {
  const { rule = 'is', value } = readFilterValue(stored, filter?.rules)
  return { id, rule, value: filter?.toRequest?.(value, rule) ?? value }
}

/** The value after a pause. An empty one doesn't wait. */
function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value)
  if (value === '' && debounced !== '') setDebounced('')
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return value === '' ? '' : debounced
}

interface Page {
  /** The query it is a page of. Another query starts at the first page again. */
  query: string
  index: number
  size: number
  /** Where each page up to this one starts. */
  cursors: Array<string | null>
  /** The rows of a page that was past the end. */
  pastEnd?: unknown[]
  /** The last `state.pagination` that this page followed. */
  held?: PaginationState
}

/**
 * Turns what people do with a table into one request for your server, and your
 * server's answer into the options of the table.
 *
 * @example
 * const server = useServerTable({ columns })
 * const query = useQuery({
 *   queryKey: ['users', server.request],
 *   queryFn: () => fetchUsers(server.request),
 *   placeholderData: keepPreviousData,
 * })
 * const table = useDataTable({
 *   features,
 *   columns,
 *   ...server.getTableOptions(query.data),
 * })
 *
 * Without a `rowCount`, also pass `isPrevious`: whether the response is still the
 * one of the request before. It is `isPlaceholderData` in TanStack Query.
 */
export function useServerTable(
  options: ServerTableOptions & { paging?: 'page' },
): ServerTable<ServerPageRequest, [isPrevious?: boolean]>
/**
 * Asks for the next page with the `nextCursor` of the last one. `isPrevious` says
 * that the response is still the one of the request before, which has the wrong
 * cursor. It is `isPlaceholderData` in TanStack Query.
 */
export function useServerTable(
  options: ServerTableOptions & { paging: 'cursor' },
): ServerTable<ServerCursorRequest, [isPrevious: boolean]>
export function useServerTable({
  columns,
  initialState = {},
  paging = 'page',
  state: held,
  ...callbacks
}: ServerTableOptions & { paging?: 'page' | 'cursor' }): ServerTable<
  ServerPageRequest | ServerCursorRequest,
  [isPrevious?: boolean]
> {
  const [own, setOwn] = useState({
    sorting: initialState.sorting ?? [],
    columnFilters: initialState.columnFilters ?? [],
    globalFilter: initialState.globalFilter ?? '',
  })
  const { sorting, columnFilters, globalFilter } = held ?? own
  const search = useDebounced(globalFilter.trim(), SEARCH_DELAY)

  // As text, the same query is equal, and what it holds is plain JSON.
  const queryKey = useMemo(() => {
    const filters = getColumnFilters(columns)
    return JSON.stringify({
      sort: sorting.map(({ id, desc }) => ({ id, desc })),
      filters: columnFilters.map((filter) =>
        getFilterRequest(filter, filters.get(filter.id)),
      ),
      search,
    })
  }, [columns, sorting, columnFilters, search])

  // A cursor only works after the pages before it, so it always starts at the first.
  const start = {
    query: queryKey,
    index: held && paging === 'page' ? held.pagination.pageIndex : 0,
    cursors: [null],
    held: held?.pagination,
  }
  const [page, setPage] = useState<Page>({
    ...start,
    size: held?.pagination.pageSize ?? initialState.pageSize ?? DEFAULT_PAGE_SIZE,
  })
  const isMoved =
    held?.pagination.pageIndex !== page.held?.pageIndex ||
    held?.pagination.pageSize !== page.held?.pageSize
  if (page.query !== queryKey || isMoved)
    setPage({ ...start, size: held?.pagination.pageSize ?? page.size })
  const { index: pageIndex, size: pageSize, cursors } = page
  const cursor = cursors[pageIndex] ?? null

  const request = useMemo(() => {
    const query: Omit<ServerQuery, 'pageSize'> = JSON.parse(queryKey)
    return paging === 'cursor'
      ? { ...query, cursor, pageSize }
      : { ...query, page: pageIndex + 1, pageSize }
  }, [queryKey, paging, cursor, pageIndex, pageSize])
  const pagination = useMemo(() => ({ pageIndex, pageSize }), [pageIndex, pageSize])

  return {
    request,
    getTableOptions: (response, isPrevious = false) => {
      const { rows = NO_ROWS, rowCount, nextCursor } = response ?? {}
      // The pages before this one were asked for with their cursors.
      const next = cursors[pageIndex + 1] ?? (isPrevious ? undefined : nextCursor)
      const isLastPage =
        !!response &&
        !isPrevious &&
        (paging === 'cursor' ? next == null : rows.length < pageSize)
      const isCounted = paging === 'page' && rowCount !== undefined
      const lastIndex = isCounted ? Math.max(Math.ceil(rowCount / pageSize) - 1, 0) : 0
      // The rows of the request before may still show, and their count says nothing
      // about this page.
      const isAnswer =
        !!response && !isPrevious && isAnswerTo(JSON.stringify(request), rows, rowCount)
      // The last rows of the page were deleted. The same rows again come from a
      // cache, and staying on the page is what gets new ones.
      if (isCounted && isAnswer && pageIndex > lastIndex && rows !== page.pastEnd)
        setPage({ ...page, index: lastIndex, pastEnd: rows })

      return {
        data: rows,
        rowCount,
        // `-1` when nobody knows.
        pageCount: isCounted ? undefined : isLastPage ? pageIndex + 1 : -1,
        manualSorting: true,
        manualFiltering: true,
        manualPagination: true,
        state: { sorting, columnFilters, globalFilter, pagination },
        onSortingChange: (updater) =>
          held
            ? callbacks.onSortingChange?.(updater)
            : setOwn((last) => ({
                ...last,
                sorting: functionalUpdate(updater, last.sorting),
              })),
        onColumnFiltersChange: (updater) =>
          held
            ? callbacks.onColumnFiltersChange?.(updater)
            : setOwn((last) => ({
                ...last,
                columnFilters: functionalUpdate(updater, last.columnFilters),
              })),
        onGlobalFilterChange: (updater) =>
          held
            ? callbacks.onGlobalFilterChange?.(updater)
            : setOwn((last) => ({
                ...last,
                globalFilter: functionalUpdate(updater, last.globalFilter) ?? '',
              })),
        onPaginationChange: (updater) => {
          const { pageSize: nextSize } = functionalUpdate(updater, pagination)
          if (held && paging === 'page') {
            callbacks.onPaginationChange?.((last) =>
              functionalUpdate(updater, page.pastEnd ? pagination : last),
            )
            return
          }
          if (held && nextSize !== pageSize) {
            callbacks.onPaginationChange?.({ pageIndex: 0, pageSize: nextSize })
            return
          }
          setPage((last) => {
            const { pageIndex: index, pageSize: size } = functionalUpdate(updater, {
              pageIndex: last.index,
              pageSize: last.size,
            })
            if (size !== last.size) return { ...last, index: 0, size, cursors: [null] }
            if (paging === 'page' || index < last.cursors.length)
              return { ...last, index }
            // A second click before the next page is here has no cursor yet.
            if (next == null || index !== pageIndex + 1) return last
            return { ...last, index, cursors: [...last.cursors, next] }
          })
        },
      }
    },
  }
}
