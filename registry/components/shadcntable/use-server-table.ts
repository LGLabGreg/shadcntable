'use client'

import {
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type SortingState,
  functionalUpdate,
} from '@tanstack/react-table'
import { useEffect, useMemo, useState } from 'react'

import { narrowFeatures } from './lib/features'
import { type DataTableFilter, readFilterValue } from './lib/filter'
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

interface ColumnSource {
  id?: string
  accessorKey?: PropertyKey
  header?: unknown
  filterFn?: unknown
  columns?: readonly object[]
  meta?: { filter?: DataTableFilter }
}

/** The filters by column id. A column with its own `filterFn` doesn't use its rules. */
function getFilters(columns: readonly object[]): Map<string, DataTableFilter> {
  return new Map(
    columns.flatMap((column) => {
      const source = narrowFeatures<ColumnSource>(column)
      const { accessorKey, header, filterFn, columns: children, meta } = source
      if (children) return [...getFilters(children)]
      // The same as TanStack does for a column without an id.
      const key =
        accessorKey === undefined ? header : String(accessorKey).replaceAll('.', '_')
      const id = String(source.id ?? key)
      const isOwn = filterFn !== undefined && filterFn !== meta?.filter?.filterFn
      return meta?.filter && !isOwn ? [[id, meta.filter] as const] : []
    }),
  )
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
}: ServerTableOptions & { paging?: 'page' | 'cursor' }): ServerTable<
  ServerPageRequest | ServerCursorRequest,
  [isPrevious?: boolean]
> {
  const [sorting, setSorting] = useState(initialState.sorting ?? [])
  const [columnFilters, setColumnFilters] = useState(initialState.columnFilters ?? [])
  const [globalFilter, setGlobalFilter] = useState(initialState.globalFilter ?? '')
  const search = useDebounced(globalFilter.trim(), SEARCH_DELAY)

  // As text, the same query is equal, and what it holds is plain JSON.
  const queryKey = useMemo(() => {
    const filters = getFilters(columns)
    return JSON.stringify({
      sort: sorting.map(({ id, desc }) => ({ id, desc })),
      filters: columnFilters.map((filter) =>
        getFilterRequest(filter, filters.get(filter.id)),
      ),
      search,
    })
  }, [columns, sorting, columnFilters, search])

  const [page, setPage] = useState<Page>({
    query: queryKey,
    index: 0,
    size: initialState.pageSize ?? DEFAULT_PAGE_SIZE,
    cursors: [null],
  })
  if (page.query !== queryKey)
    setPage({ query: queryKey, index: 0, size: page.size, cursors: [null] })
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
      // The last rows of the page were deleted. The same rows again come from a
      // cache, and staying on the page is what gets new ones.
      if (isCounted && !isPrevious && pageIndex > lastIndex && rows !== page.pastEnd)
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
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        onGlobalFilterChange: (updater) =>
          setGlobalFilter((last) => functionalUpdate(updater, last) ?? ''),
        onPaginationChange: (updater) =>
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
          }),
      }
    },
  }
}
