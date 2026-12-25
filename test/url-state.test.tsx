import type { ColumnFiltersState } from '@tanstack/react-table'
import { act, cleanup, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NuqsAdapter } from 'nuqs/adapters/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type Product, TestTable, getRenderedNames, products } from './harness'

import type { FullFeatures } from '@/registry/components/shadcntable/features/full'
import { booleanFilter } from '@/registry/components/shadcntable/filters/boolean-filter'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import { useServerTable } from '@/registry/components/shadcntable/use-server-table'
import {
  type TableUrlOptions,
  useTableUrlState,
} from '@/registry/components/shadcntable/use-table-url-state'
import { render } from '@/vitest.utils'

const helper = createDataTableColumnHelper<FullFeatures, Product>()
const columns = helper.columns([
  helper.accessor('name', {
    cell: ({ getValue }) => <span data-testid='name'>{getValue()}</span>,
    meta: { filter: textFilter() },
  }),
  helper.accessor('category', { meta: { filter: multiSelectFilter() } }),
  helper.accessor('status', { meta: { filter: selectFilter() } }),
  helper.accessor('price', { meta: { filter: numberRangeFilter() } }),
  helper.accessor('createdAt', {
    cell: ({ getValue }) => getValue().getFullYear(),
    meta: { filter: dateRangeFilter() },
  }),
  helper.accessor(({ price }) => price > 400, {
    id: 'expensive, or not',
    cell: ({ getValue }) => String(getValue()),
    meta: { filter: booleanFilter() },
  }),
])

// `nuqs` waits a little before it writes the URL, also after a test.
afterEach(async () => {
  cleanup()
  await new Promise((resolve) => setTimeout(resolve, 100))
  openLink()
})

const openLink = (search = '') => window.history.replaceState(null, '', `/${search}`)
const getLink = () => decodeURIComponent(window.location.search)
const renderUrl = (options: Partial<TableUrlOptions> = {}) =>
  renderHook(() => useTableUrlState({ columns, ...options }), { wrapper: NuqsAdapter })

describe('useTableUrlState', () => {
  it.each<[string, unknown]>([
    ['name', 'é & "50%" = +1'],
    ['name', { rule: 'notContains', value: 'a' }],
    ['category', ['Electronics', 5]],
    ['category', { rule: 'noneOf', value: ['Furniture'] }],
    ['status', 'active'],
    ['status', { rule: 'isNot', value: 'active' }],
    ['price', [undefined, 500]],
    ['price', [-10.5, undefined]],
    ['createdAt', { from: new Date(2024, 0, 15), to: new Date(2024, 2, 1) }],
    ['createdAt', { from: undefined, to: new Date(2024, 2, 1) }],
    [
      'createdAt',
      { rule: 'after', value: { from: new Date(2024, 0, 15, 8, 30), to: undefined } },
    ],
    ['expensive, or not', false],
  ])('opens a link with the same %s filter: %j', async (id, value) => {
    const filters: ColumnFiltersState = [{ id, value }]
    const first = renderUrl()
    act(() => first.result.current.onColumnFiltersChange(filters))
    expect(first.result.current.state.columnFilters).toEqual(filters)
    await waitFor(() => expect(getLink()).toContain('filters='))
    first.unmount()

    expect(renderUrl().result.current.state.columnFilters).toEqual(filters)
  })

  it('writes days without a time zone', async () => {
    const { result } = renderUrl()
    act(() =>
      result.current.onColumnFiltersChange([
        { id: 'createdAt', value: { from: new Date(2024, 0, 15) } },
      ]),
    )
    await waitFor(() =>
      expect(getLink()).toBe('?filters={"createdAt":{"from":"2024-01-15"}}'),
    )
  })

  it('keeps the sorting, search, page and page size', async () => {
    const { result, unmount } = renderUrl()
    act(() => {
      result.current.onSortingChange([
        { id: 'price', desc: true },
        { id: 'expensive, or not', desc: false },
      ])
      result.current.onGlobalFilterChange('desk')
      result.current.onPaginationChange({ pageIndex: 2, pageSize: 20 })
    })
    const { state } = result.current
    await waitFor(() => expect(getLink()).toContain('size=20'))
    unmount()

    const { result: opened } = renderUrl()
    expect(opened.current.state).toEqual(state)
    expect(state).toEqual({
      sorting: [
        { id: 'price', desc: true },
        { id: 'expensive, or not', desc: false },
      ],
      columnFilters: [],
      globalFilter: 'desk',
      pagination: { pageIndex: 2, pageSize: 20 },
    })
  })

  it('goes to the first page when the rows change, and not when the page does', () => {
    openLink('?page=4')
    const { result } = renderUrl()
    act(() => result.current.onPaginationChange((old) => ({ ...old, pageIndex: 5 })))
    expect(result.current.state.pagination.pageIndex).toBe(5)
    act(() => result.current.onSortingChange([{ id: 'price', desc: true }]))
    expect(result.current.state.pagination.pageIndex).toBe(0)
  })

  it('adds up changes that come right after each other', () => {
    const { result } = renderUrl()
    act(() => {
      result.current.onColumnFiltersChange((old) => [...old, { id: 'name', value: 'a' }])
      result.current.onColumnFiltersChange((old) => [
        ...old,
        { id: 'price', value: [1, 2] },
      ])
    })
    expect(result.current.state.columnFilters).toHaveLength(2)
  })

  it('leaves the defaults out of the URL, and can clear them', async () => {
    const initialState = {
      sorting: [{ id: 'name', desc: false }],
      columnFilters: [{ id: 'status', value: 'active' }],
      pageSize: 25,
    }
    const { result, unmount } = renderUrl({ initialState })
    expect(result.current.state).toMatchObject({
      sorting: initialState.sorting,
      columnFilters: initialState.columnFilters,
      pagination: { pageIndex: 0, pageSize: 25 },
    })
    expect(getLink()).toBe('')
    act(() => {
      result.current.onSortingChange([])
      result.current.onColumnFiltersChange([])
    })
    await waitFor(() => expect(getLink()).toContain('sort='))
    unmount()

    const { state } = renderUrl({ initialState }).result.current
    expect([state.sorting, state.columnFilters]).toEqual([[], []])
  })

  it.each([
    '?filters={"gone":"x","name":5,"category":"x","status":[1],"price":["a"]}',
    '?filters={"createdAt":{"from":"never"},"name":{"rule":"starts","value":"a"}}',
    '?filters={"createdAt":7,"category":[{}],"expensive, or not":"yes"}',
    '?filters=[1]&sort=gone.desc&page=-3&size=0',
    '?filters=null&sort=,.&page=x&size=x',
    '?filters={"name"',
  ])('ignores what the table can’t use: %s', (link) => {
    openLink(link.replaceAll('"', '%22'))
    const { state } = renderUrl().result.current
    expect([state.sorting, state.columnFilters]).toEqual([[], []])
    expect(state.pagination.pageIndex).toBe(0)
    expect(state.pagination.pageSize).toBeGreaterThan(0)
  })

  it('keeps two tables on a page apart', async () => {
    const { result } = renderUrl({ prefix: 'users-' })
    act(() => result.current.onGlobalFilterChange('a'))
    await waitFor(() => expect(getLink()).toBe('?users-q=a'))
    expect(renderUrl().result.current.state.globalFilter).toBe('')
  })

  it('drives a table, and follows the back button', async () => {
    openLink('?sort=price.desc&size=2&page=2')
    const Table = () => (
      <TestTable columns={columns} data={products} {...useTableUrlState({ columns })} />
    )
    render(
      <NuqsAdapter>
        <Table />
      </NuqsAdapter>,
    )
    expect(getRenderedNames()).toEqual(['Monitor', 'Office Chair'])

    await userEvent.click(screen.getByRole('button', { name: 'Go to next page' }))
    expect(getRenderedNames()).toEqual(['Wireless Mouse'])
    await waitFor(() => expect(getLink()).toContain('page=3'))

    act(() => {
      openLink('?q=desk')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(getRenderedNames()).toEqual(['Standing Desk'])
  })

  it('opens at most 1,000 rows on a page, or as many as the table starts with', () => {
    openLink('?size=100000000')
    expect(renderUrl().result.current.state.pagination.pageSize).toBe(1000)
    const { result } = renderUrl({ initialState: { pageSize: 5000 } })
    expect(result.current.state.pagination.pageSize).toBe(5000)
  })

  it('puts a range that is the wrong way around in order', () => {
    openLink('?filters={"createdAt":{"from":"2024-03-01","to":"2024-01-15"}}')
    expect(renderUrl().result.current.state.columnFilters).toEqual([
      {
        id: 'createdAt',
        value: { from: new Date(2024, 0, 15), to: new Date(2024, 2, 1) },
      },
    ])
  })

  describe('when the page is gone', () => {
    const Table = ({ data }: { data: Product[] }) => (
      <TestTable columns={columns} data={data} {...useTableUrlState({ columns })} />
    )
    const wrap = (data: Product[]) => (
      <NuqsAdapter>
        <Table data={data} />
      </NuqsAdapter>
    )
    const renderTable = (data: Product[]) => render(wrap(data))

    it('goes to the last one', async () => {
      openLink('?size=2&page=9')
      renderTable(products)
      expect(getRenderedNames()).toEqual(['Monitor'])
      await waitFor(() => expect(getLink()).toBe('?size=2&page=3'))
    })

    it('goes to the last one after its last row is deleted', () => {
      openLink('?size=2&page=3')
      const { rerender } = renderTable(products)
      expect(getRenderedNames()).toEqual(['Monitor'])
      rerender(wrap(products.slice(0, 4)))
      expect(getRenderedNames()).toEqual(['Office Chair', 'Standing Desk'])
    })

    it('keeps the page of the link while the rows load', () => {
      openLink('?size=2&page=2')
      const { rerender } = renderTable([])
      rerender(wrap(products))
      expect(getRenderedNames()).toEqual(['Office Chair', 'Standing Desk'])
    })
  })
})

describe('useTableUrlState with useServerTable', () => {
  const renderServer = (paging: 'page' | 'cursor' = 'page') =>
    renderHook(
      () => {
        const url = useTableUrlState({ columns })
        return paging === 'page'
          ? useServerTable({ columns, ...url })
          : useServerTable({ columns, ...url, paging })
      },
      { wrapper: NuqsAdapter },
    )

  it('asks for what the link says, once', () => {
    openLink('?sort=price.desc&filters={"category":["Electronics"]}&q=a&page=3&size=20')
    const { result } = renderServer()
    expect(result.current.request).toEqual({
      sort: [{ id: 'price', desc: true }],
      filters: [{ id: 'category', rule: 'anyOf', value: ['Electronics'] }],
      search: 'a',
      page: 3,
      pageSize: 20,
    })
  })

  it('starts at the first page for a new filter, and moves the URL along', async () => {
    openLink('?page=3')
    const { result } = renderServer()
    const getOptions = () =>
      result.current.getTableOptions({ rows: products, rowCount: 100 }, false)
    act(() => getOptions().onPaginationChange((old) => ({ ...old, pageIndex: 3 })))
    expect(result.current.request).toMatchObject({ page: 4 })
    act(() => getOptions().onColumnFiltersChange([{ id: 'name', value: 'a' }]))
    expect(result.current.request).toMatchObject({ page: 1 })
    expect(getOptions().state.pagination.pageIndex).toBe(0)
    await waitFor(() => expect(getLink()).toBe('?filters={"name":"a"}'))
  })

  it('goes to the last page when the link’s page is gone', () => {
    openLink('?page=9')
    const { result } = renderServer()
    act(() => void result.current.getTableOptions({ rows: [], rowCount: 25 }, false))
    expect(result.current.request).toMatchObject({ page: 3 })
    act(() =>
      result.current
        .getTableOptions({ rows: products, rowCount: 25 }, false)
        .onPaginationChange((old) => ({ ...old, pageIndex: old.pageIndex - 1 })),
    )
    expect(result.current.request).toMatchObject({ page: 2 })
  })

  it('opens a page of the link while the rows of another filter still show', () => {
    openLink('?filters={"name":"a"}')
    let response = { rows: products.slice(0, 1), rowCount: 1 }
    const { result } = renderHook(
      () => {
        const server = useServerTable({ columns, ...useTableUrlState({ columns }) })
        return { ...server, options: server.getTableOptions(response) }
      },
      { wrapper: NuqsAdapter },
    )
    act(() => {
      openLink('?page=3')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(result.current.request).toMatchObject({ filters: [], page: 3 })
    response = { rows: [], rowCount: 15 }
    act(() => void result.current.getTableOptions(response))
    expect(result.current.request).toMatchObject({ page: 2 })
  })

  it('leaves the page of a cursor out, because it only works after the ones before', async () => {
    openLink('?size=20&page=3')
    const { result } = renderServer('cursor')
    expect(result.current.request).toMatchObject({ cursor: null, pageSize: 20 })
    const getOptions = () =>
      result.current.getTableOptions({ rows: products, nextCursor: 'b' }, false)
    act(() => getOptions().onPaginationChange((old) => ({ ...old, pageIndex: 1 })))
    expect(result.current.request).toMatchObject({ cursor: 'b' })
    act(() => getOptions().onPaginationChange({ pageIndex: 1, pageSize: 50 }))
    expect(result.current.request).toMatchObject({ cursor: null, pageSize: 50 })
    await waitFor(() => expect(getLink()).toBe('?size=50'))
  })

  it('waits until people stop typing', () => {
    vi.useFakeTimers()
    const { result } = renderServer()
    act(() => result.current.getTableOptions(undefined, false).onGlobalFilterChange('a'))
    expect(result.current.request.search).toBe('')
    act(() => void vi.advanceTimersByTime(300))
    expect(result.current.request.search).toBe('a')
    vi.useRealTimers()
  })
})
