import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type Product, TestTable, getRenderedNames, products } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import {
  DataTable,
  type DataTableProps,
} from '@/registry/components/shadcntable/data-table'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { useServerTable } from '@/registry/components/shadcntable/use-server-table'
import { render } from '@/vitest.utils'

const helper = createDataTableColumnHelper<FullFeatures, Product>()
const columns = helper.columns([
  helper.accessor('name', {
    header: 'Name',
    cell: ({ getValue }) => <span data-testid='name'>{getValue()}</span>,
    meta: { label: 'Name', filter: textFilter() },
  }),
  helper.accessor('category', {
    header: 'Category',
    meta: { filter: multiSelectFilter() },
  }),
  helper.group({
    id: 'details',
    header: 'Details',
    columns: helper.columns([
      helper.accessor('price', {
        header: 'Price',
        meta: { filter: numberRangeFilter() },
      }),
      helper.accessor('createdAt', {
        header: 'Created',
        cell: ({ getValue }) => getValue().getFullYear(),
        meta: { filter: dateRangeFilter() },
      }),
    ]),
  }),
])

const page = (rows = products.slice(0, 2)) => ({ rows, rowCount: 5 })

describe('useServerTable', () => {
  beforeEach(() => void vi.useFakeTimers())

  it('puts sort, filters, search and page in one plain request', () => {
    const { result } = renderHook(() =>
      useServerTable({ columns, initialState: { pageSize: 2 } }),
    )
    expect(result.current.request).toEqual({
      sort: [],
      filters: [],
      search: '',
      page: 1,
      pageSize: 2,
    })

    act(() => {
      const options = result.current.getTableOptions(page())
      options.onSortingChange([{ id: 'price', desc: true }])
      options.onColumnFiltersChange([
        { id: 'name', value: 'a' },
        { id: 'category', value: ['Electronics'] },
        { id: 'price', value: [null, 500] },
        { id: 'other', value: 1 },
      ])
    })
    expect(result.current.request).toEqual({
      sort: [{ id: 'price', desc: true }],
      filters: [
        { id: 'name', rule: 'contains', value: 'a' },
        { id: 'category', rule: 'anyOf', value: ['Electronics'] },
        { id: 'price', rule: 'between', value: [null, 500] },
        { id: 'other', rule: 'is', value: 1 },
      ],
      search: '',
      page: 1,
      pageSize: 2,
    })
    expect(JSON.parse(JSON.stringify(result.current.request))).toEqual(
      result.current.request,
    )
  })

  it('sends dates as moments, with whole days', () => {
    const from = new Date(2024, 0, 15)
    const to = new Date(2024, 0, 20)
    const { result } = renderHook(() =>
      useServerTable({
        columns,
        initialState: { columnFilters: [{ id: 'createdAt', value: { from, to } }] },
      }),
    )
    expect(result.current.request.filters).toEqual([
      {
        id: 'createdAt',
        rule: 'between',
        value: {
          from: from.toISOString(),
          to: new Date(2024, 0, 20, 23, 59, 59, 999).toISOString(),
        },
      },
    ])
  })

  it('keeps the same request object until something in it changes', () => {
    const { result, rerender } = renderHook(() =>
      useServerTable({ columns: [...columns] }),
    )
    const { request } = result.current
    rerender()
    act(() => result.current.getTableOptions(page()).onSortingChange([]))
    expect(result.current.request).toBe(request)
  })

  it('waits for a pause in the search, and not when it is cleared', () => {
    const { result } = renderHook(() => useServerTable({ columns }))
    const search = (value: string) =>
      act(() => result.current.getTableOptions(page()).onGlobalFilterChange(value))
    search('l')
    search('lap')
    expect(result.current.getTableOptions(page()).state.globalFilter).toBe('lap')
    expect(result.current.request.search).toBe('')
    act(() => void vi.advanceTimersByTime(300))
    expect(result.current.request.search).toBe('lap')
    search('')
    expect(result.current.request.search).toBe('')
  })

  it('goes back to the first page for another query or page size', () => {
    const { result } = renderHook(() => useServerTable({ columns }))
    const options = () => result.current.getTableOptions(page())
    const goTo = (pageIndex: number) =>
      act(() => options().onPaginationChange((last) => ({ ...last, pageIndex })))

    goTo(2)
    expect(result.current.request.page).toBe(3)
    act(() => options().onSortingChange([{ id: 'price', desc: false }]))
    expect(result.current.request.page).toBe(1)

    goTo(2)
    act(() => options().onPaginationChange({ pageIndex: 1, pageSize: 50 }))
    expect(result.current.request).toMatchObject({ page: 1, pageSize: 50 })
  })

  it('starts at the first page when an earlier query comes back', () => {
    const { result } = renderHook(() => useServerTable({ columns }))
    const options = () => result.current.getTableOptions(page())
    act(() => options().onPaginationChange({ pageIndex: 2, pageSize: 10 }))
    act(() => options().onSortingChange([{ id: 'price', desc: false }]))
    act(() => options().onSortingChange([]))
    expect(result.current.request.page).toBe(1)
  })

  it('forgets the cursors when an earlier query comes back', () => {
    const { result } = renderHook(() => useServerTable({ columns, paging: 'cursor' }))
    const options = (nextCursor: string | null) =>
      result.current.getTableOptions({ rows: products, nextCursor }, false)
    const next = (nextCursor: string) =>
      act(() => options(nextCursor).onPaginationChange({ pageIndex: 1, pageSize: 10 }))
    next('old')
    expect(result.current.request.cursor).toBe('old')
    act(() => options(null).onSortingChange([{ id: 'price', desc: false }]))
    act(() => options(null).onSortingChange([]))
    expect(result.current.request.cursor).toBeNull()
    next('new')
    expect(result.current.request.cursor).toBe('new')
  })

  it('goes to the last page when the page is gone, and back when it returns', () => {
    const { result, rerender } = renderHook(
      ({ response }) => {
        const server = useServerTable({ columns })
        return { ...server, options: server.getTableOptions(response) }
      },
      { initialProps: { response: { rows: products, rowCount: 11 } } },
    )
    const { onPaginationChange } = result.current.options
    act(() => onPaginationChange({ pageIndex: 1, pageSize: 10 }))
    expect(result.current.request.page).toBe(2)

    const empty = { rows: [], rowCount: 10 }
    rerender({ response: empty })
    expect(result.current.request.page).toBe(1)
    expect(result.current.options.state.pagination.pageIndex).toBe(0)

    // A row was added. The cache still has the old answer for page 2, and only
    // staying there asks for a new one.
    rerender({ response: { rows: products, rowCount: 11 } })
    act(() => result.current.options.onPaginationChange({ pageIndex: 1, pageSize: 10 }))
    rerender({ response: empty })
    expect(result.current.request.page).toBe(2)

    rerender({ response: { rows: [], rowCount: 0 } })
    expect(result.current.request.page).toBe(1)
  })

  it('pages with cursors', () => {
    const { result } = renderHook(() => useServerTable({ columns, paging: 'cursor' }))
    const first = { rows: products.slice(0, 2), nextCursor: 'b' }
    const second = { rows: products.slice(2, 4), nextCursor: null }
    const move = (by: number, ...args: [typeof first | typeof second, boolean]) =>
      act(() =>
        result.current
          .getTableOptions(...args)
          .onPaginationChange((last) => ({ ...last, pageIndex: last.pageIndex + by })),
      )
    expect(result.current.request.cursor).toBeNull()
    expect(result.current.getTableOptions(first, false).pageCount).toBe(-1)

    move(1, first, false)
    expect(result.current.request.cursor).toBe('b')
    // The rows are still those of the first page, and so is its cursor.
    expect(result.current.getTableOptions(first, true).pageCount).toBe(-1)
    move(1, first, true)
    expect(result.current.request.cursor).toBe('b')

    expect(result.current.getTableOptions(second, false).pageCount).toBe(2)
    move(-1, second, false)
    expect(result.current.request.cursor).toBeNull()
    act(() =>
      result.current
        .getTableOptions(first, false)
        .onSortingChange([{ id: 'price', desc: true }]),
    )
    expect(result.current.request.cursor).toBeNull()
  })

  it('knows the last page without a total from a page that is not full', () => {
    const { result } = renderHook(() =>
      useServerTable({ columns, initialState: { pageSize: 2 } }),
    )
    const count = (rows: Product[]) => result.current.getTableOptions({ rows }).pageCount
    expect(count(products.slice(0, 2))).toBe(-1)
    expect(count(products.slice(0, 1))).toBe(1)
    // The rows of the request before say nothing about this page.
    expect(
      result.current.getTableOptions({ rows: products.slice(0, 1) }, true).pageCount,
    ).toBe(-1)
  })

  it('finds the filter of a column that has its header as its id', () => {
    const { result } = renderHook(() =>
      useServerTable({
        columns: [
          {
            accessorFn: ({ createdAt }: Product) => createdAt,
            header: 'Created',
            meta: { filter: dateRangeFilter() },
          },
        ],
        initialState: {
          columnFilters: [{ id: 'Created', value: { from: new Date(2024, 0, 15) } }],
        },
      }),
    )
    expect(result.current.request.filters[0].rule).toBe('between')
  })

  it('sends a reversed number range in order', () => {
    const { result } = renderHook(() => useServerTable({ columns }))
    const send = (value: unknown) => {
      act(() =>
        result.current
          .getTableOptions(page())
          .onColumnFiltersChange([{ id: 'price', value }]),
      )
      return result.current.request.filters[0].value
    }
    expect(send([500, 100])).toEqual([100, 500])
    expect(send([100, 500])).toEqual([100, 500])
    expect(send([500, undefined])).toEqual([500, null])
  })
})

describe('table states', () => {
  const show = (props: Partial<DataTableProps<FullFeatures, Product>>, data = products) =>
    render(<TestTable columns={columns} data={data} tableProps={props} />)

  it('shows an error with a retry in place of the rows', async () => {
    const onRetry = vi.fn()
    const { user } = show({ error: true, onRetry }, [])
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('keeps the rows when a refresh fails', () => {
    show({ error: 'The server is down' })
    expect(screen.getByRole('alert')).toHaveTextContent('The server is down')
    expect(getRenderedNames()).toHaveLength(products.length)
  })

  it('offers to clear the filters only when there are some', async () => {
    const { unmount } = show({}, [])
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
    unmount()

    const { user } = render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{
          columnFilters: [{ id: 'name', value: 'zzz' }],
          globalFilter: 'q',
        }}
      />,
    )
    expect(getRenderedNames()).toEqual([])
    const table = document.querySelector<HTMLElement>('[data-slot=data-table]')!
    await user.click(
      [...table.querySelectorAll('button')].find(
        ({ textContent }) => textContent === 'Clear filters',
      )!,
    )
    await waitFor(() => expect(getRenderedNames()).toHaveLength(products.length))
    expect(table).toHaveFocus()
  })
})

it('pages without a total', () => {
  render(<TestTable columns={columns} data={products} manualPagination pageCount={-1} />)
  expect(screen.getByText('Page 1')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Go to next page' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Go to last page' })).toBeDisabled()
})

describe.each(['DataTable', 'DataGrid'])('infinite scroll in %s', (name) => {
  const observers = new Set<(entries: Array<{ isIntersecting: boolean }>) => void>()
  const reachEnd = () =>
    act(() => [...observers].forEach((notify) => notify([{ isIntersecting: true }])))

  beforeEach(() => {
    observers.clear()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private notify: Parameters<typeof observers.add>[0]) {}
        observe() {
          observers.add(this.notify)
        }
        disconnect() {
          observers.delete(this.notify)
        }
      },
    )
  })
  afterEach(() => void vi.unstubAllGlobals())

  function Table({
    count = 2,
    rowCount,
    ...props
  }: Partial<DataTableProps<FullFeatures, Product>> & {
    count?: number
    rowCount?: number
  }) {
    const table = useDataTable({
      features: fullFeatures,
      columns,
      data: products.slice(0, count),
      rowCount,
      manualPagination: true,
    })
    return name === 'DataTable' ? (
      <DataTable table={table} {...props} />
    ) : (
      <DataGrid
        table={table}
        aria-label='Products'
        infiniteScroll={props.infiniteScroll}
        isFetching={props.isFetching}
        error={props.error}
      />
    )
  }
  const getTable = () => screen.getByRole(name === 'DataTable' ? 'table' : 'grid')

  it('loads once for each end, and stops at the last', () => {
    const onLoadMore = vi.fn()
    const state = { hasMore: true, isLoading: false, onLoadMore }
    const { rerender } = render(<Table infiniteScroll={state} />)
    expect(onLoadMore).not.toHaveBeenCalled()
    reachEnd()
    reachEnd()
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    rerender(<Table infiniteScroll={{ ...state, isLoading: true }} isFetching />)
    reachEnd()
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Loading more rows...')).toBeInTheDocument()

    rerender(<Table count={4} infiniteScroll={state} />)
    reachEnd()
    expect(onLoadMore).toHaveBeenCalledTimes(2)

    rerender(<Table count={5} infiniteScroll={{ ...state, hasMore: false }} />)
    reachEnd()
    expect(onLoadMore).toHaveBeenCalledTimes(2)
  })

  it('waits while the rows of another request load', () => {
    const onLoadMore = vi.fn()
    render(
      <Table
        isFetching
        infiniteScroll={{ hasMore: true, isLoading: false, onLoadMore }}
      />,
    )
    reachEnd()
    expect(onLoadMore).not.toHaveBeenCalled()
  })

  it('tries again only when asked after an error', () => {
    const onLoadMore = vi.fn()
    render(
      <Table
        error
        infiniteScroll={{ hasMore: true, isLoading: false, error: true, onLoadMore }}
      />,
    )
    reachEnd()
    expect(onLoadMore).not.toHaveBeenCalled()
    // One message, although TanStack Query sets both.
    expect(screen.getAllByText(/Could not load/)).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onLoadMore).toHaveBeenCalledOnce()
  })

  it('says how many rows there are', () => {
    const state = { hasMore: true, isLoading: false, onLoadMore: vi.fn() }
    const { rerender } = render(<Table infiniteScroll={state} />)
    expect(getTable()).toHaveAttribute('aria-rowcount', '-1')
    rerender(<Table infiniteScroll={state} rowCount={50} />)
    // Two of them are header rows.
    expect(getTable()).toHaveAttribute('aria-rowcount', '52')
    expect(screen.getByText('2 of 50 rows loaded')).toBeInTheDocument()
  })
})
