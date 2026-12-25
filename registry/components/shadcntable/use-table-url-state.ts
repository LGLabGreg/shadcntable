'use client'

import {
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type SortingState,
  functionalUpdate,
} from '@tanstack/react-table'
import {
  createParser,
  parseAsInteger,
  parseAsJson,
  parseAsString,
  useQueryStates,
} from 'nuqs'
import { useMemo } from 'react'

import { getColumnFilters } from './lib/filter'
import { parseColumnFilters, toJson } from './lib/saved-filters'

const DEFAULT_PAGE_SIZE = 10
// Anyone can write a link. A page of a million rows would stop the browser or the server.
const MAX_PAGE_SIZE = 1000

export interface TableUrlOptions {
  /** The table's columns. A link's filters and sorting for other columns are ignored. */
  columns: readonly object[]
  /**
   * What the table starts with. It isn't in the URL. A link can't ask for more than
   * 1,000 rows on a page, or your `pageSize` when that is more.
   */
  initialState?: {
    sorting?: SortingState
    columnFilters?: ColumnFiltersState
    globalFilter?: string
    pageSize?: number
  }
  /** Goes before the names in the URL. Two tables on a page need it. */
  prefix?: string
}

/** The options to spread into `useDataTable` or `useServerTable`. */
export interface TableUrlState {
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
  /** Rows that load later would leave the page of the link. */
  autoResetPageIndex: false
}

/** `price.desc,name.asc` */
const parseAsSorting = createParser<SortingState>({
  parse: (text) =>
    text
      .split(',')
      .filter(Boolean)
      .map((part) => {
        const dot = part.lastIndexOf('.')
        const id = part.slice(0, dot === -1 ? undefined : dot)
        return { id: id.replaceAll('%2C', ','), desc: part.slice(id.length) === '.desc' }
      }),
  serialize: (sorting) =>
    sorting
      .map(({ id, desc }) => `${id.replaceAll(',', '%2C')}.${desc ? 'desc' : 'asc'}`)
      .join(','),
  eq: (a, b) => JSON.stringify(a) === JSON.stringify(b),
})

/** `{ "status": ["active"], "born": { "from": "2026-01-15" } }` */
const parseAsFilters = parseAsJson((json) =>
  typeof json === 'object' && json !== null && !Array.isArray(json)
    ? (json as Record<string, unknown>)
    : null,
)

const filtersToJson = (filters: ColumnFiltersState) =>
  Object.fromEntries(filters.map(({ id, value }) => [id, toJson(value)]))

interface UrlQuery {
  sort: SortingState
  filters: Record<string, unknown>
  q: string
  page: number
  size: number
}

/** The state in the URL, without what this table can't use. */
const readState = (
  { sort, filters, q, page, size }: UrlQuery,
  columns: ReturnType<typeof getColumnFilters>,
  maxSize: number,
): TableUrlState['state'] => ({
  sorting: sort.filter(({ id }) => columns.has(id)),
  columnFilters: parseColumnFilters(
    Object.entries(filters).map(([id, value]) => ({ id, value })),
    columns,
  ),
  globalFilter: q,
  pagination: {
    pageIndex: Math.max(page, 1) - 1,
    pageSize: Math.min(Math.max(size, 1), maxSize),
  },
})

/**
 * Keeps the filters, sorting, search and page of a table in the URL, so a link
 * opens the same view. The app needs the adapter of `nuqs` for its framework.
 *
 * @example
 * const url = useTableUrlState({ columns })
 * const table = useDataTable({ features, columns, data, ...url })
 *
 * @example
 * // With a server.
 * const server = useServerTable({ columns, ...useTableUrlState({ columns }) })
 */
export function useTableUrlState({
  columns,
  initialState = {},
  prefix = '',
}: TableUrlOptions): TableUrlState {
  const { sorting = [], columnFilters = [], globalFilter = '', pageSize } = initialState
  const [query, setQuery] = useQueryStates(
    {
      sort: parseAsSorting.withDefault(sorting),
      filters: parseAsFilters.withDefault(filtersToJson(columnFilters)),
      q: parseAsString.withDefault(globalFilter),
      page: parseAsInteger.withDefault(1),
      size: parseAsInteger.withDefault(pageSize ?? DEFAULT_PAGE_SIZE),
    },
    {
      urlKeys: {
        sort: `${prefix}sort`,
        filters: `${prefix}filters`,
        q: `${prefix}q`,
        page: `${prefix}page`,
        size: `${prefix}size`,
      },
    },
  )

  const filters = useMemo(() => getColumnFilters(columns), [columns])
  const maxSize = Math.max(MAX_PAGE_SIZE, pageSize ?? 0)
  const state = useMemo(
    () => readState(query, filters, maxSize),
    [query, filters, maxSize],
  )

  // A change can come right after another one, so each starts from the latest values.
  // Other rows start at the first page.
  return {
    state,
    onSortingChange: (updater) =>
      void setQuery((last) => ({
        sort: functionalUpdate(updater, readState(last, filters, maxSize).sorting),
        page: 1,
      })),
    onColumnFiltersChange: (updater) =>
      void setQuery((last) => ({
        filters: filtersToJson(
          functionalUpdate(updater, readState(last, filters, maxSize).columnFilters),
        ),
        page: 1,
      })),
    onGlobalFilterChange: (updater) =>
      void setQuery((last) => ({
        q:
          functionalUpdate(updater, readState(last, filters, maxSize).globalFilter) ?? '',
        page: 1,
      })),
    onPaginationChange: (updater) =>
      void setQuery((last) => {
        const next = functionalUpdate(
          updater,
          readState(last, filters, maxSize).pagination,
        )
        return { page: next.pageIndex + 1, size: next.pageSize }
      }),
    autoResetPageIndex: false,
  }
}
