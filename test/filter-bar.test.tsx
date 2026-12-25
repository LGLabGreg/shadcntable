import { act, screen, waitFor, within } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'

import { type Product, products } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFilterBar } from '@/registry/components/shadcntable/data-table-filter-bar'
import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { booleanFilter } from '@/registry/components/shadcntable/filters/boolean-filter'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import {
  type UseDataTableOptions,
  useDataTable,
} from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

interface Item extends Omit<Product, 'price'> {
  price: number | null
  tags: string[]
  inStock: boolean
  parts?: Item[]
}

// jsdom has no layout, so it leaves out the space that browsers put between flex items.
const items: Item[] = products.map((product, index) => ({
  ...product,
  tags: index < 2 ? ['new', 'sale'] : ['sale'],
  inStock: index !== 2,
}))

const helper = createDataTableColumnHelper<FullFeatures, Item>()
const columns = helper.columns([
  helper.accessor('name', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Name', filter: textFilter({ debounceMs: 0 }) },
  }),
  helper.accessor('category', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Category', filter: selectFilter() },
  }),
  helper.accessor('tags', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => getValue().join(', '),
    enableGlobalFilter: false,
    meta: { label: 'Tags', filter: multiSelectFilter() },
  }),
  helper.accessor('price', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Price', filter: numberRangeFilter() },
  }),
  helper.accessor('createdAt', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => getValue().toDateString(),
    enableGlobalFilter: false,
    meta: { label: 'Created', filter: dateRangeFilter() },
  }),
  helper.accessor('inStock', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => String(getValue()),
    enableGlobalFilter: false,
    meta: { label: 'In stock', filter: booleanFilter() },
  }),
])

let table: DataTableInstance<FullFeatures, Item>

function Page({
  grid,
  ...options
}: { grid?: boolean } & Partial<UseDataTableOptions<FullFeatures, Item>>) {
  'use no memo'
  const instance = useDataTable<FullFeatures, Item>({
    features: fullFeatures,
    columns,
    data: items,
    getRowId: ({ id }) => id,
    ...options,
  })
  useLayoutEffect(() => {
    table = instance
  }, [instance])
  return (
    <>
      <DataTableFilterBar table={instance} />
      {grid ? (
        <DataGrid table={instance} aria-label='Products' />
      ) : (
        <DataTable table={instance} />
      )}
    </>
  )
}

const ids = () => table.getRowModel().rows.map(({ id }) => id)
const filterBy = (id: string, value: unknown) =>
  act(() => table.setColumnFilters([{ id, value }]))
const bar = () => within(screen.getByRole('group', { name: 'Filters' }))
const announced = () =>
  [...document.querySelectorAll('[aria-live]')].map((node) => node.textContent).join('')

beforeEach(() => {
  document.querySelectorAll('[aria-live]').forEach((node) => (node.textContent = ''))
})

describe('rules', () => {
  const day = (month: number, date: number) => new Date(2024, month, date)

  it.each([
    ['name', 'mo', ['2', '5']],
    ['name', { rule: 'contains', value: 'mo' }, ['2', '5']],
    ['name', { rule: 'notContains', value: 'mo' }, ['1', '3', '4']],
    ['name', { rule: 'is', value: 'monitor' }, ['5']],
    ['category', 'Furniture', ['3', '4']],
    ['category', { rule: 'isNot', value: 'Furniture' }, ['1', '2', '5']],
    ['tags', ['new'], ['1', '2']],
    ['tags', { rule: 'noneOf', value: ['new'] }, ['3', '4', '5']],
    // The mouse was created at 18:30 on the 20th.
    ['createdAt', { rule: 'before', value: { to: day(1, 20) } }, ['1']],
    ['createdAt', { rule: 'after', value: { from: day(1, 20) } }, ['3', '4', '5']],
    ['inStock', false, ['3']],
    ['inStock', true, ['1', '2', '4', '5']],
    // An unknown rule, for example from an old link, means the default one.
    ['category', { rule: 'gone', value: 'Furniture' }, ['3', '4']],
  ])('filters %s by %j', (id, value, expected) => {
    render(<Page />)
    filterBy(id, value)
    expect(ids()).toEqual(expected)
  })

  it('removes a rule without a value', () => {
    render(<Page />)
    filterBy('tags', { rule: 'noneOf', value: [] })
    expect(table.state.columnFilters).toEqual([])
    expect(ids()).toHaveLength(items.length)
  })

  it('shows the rule in the popover of the header', async () => {
    const { user } = render(<Page />)
    filterBy('category', { rule: 'isNot', value: 'Furniture' })
    await user.click(screen.getByRole('button', { name: 'Filter Category' }))
    const popover = screen.getByRole('dialog', { name: 'Filter Category' })
    expect(within(popover).getByText('is not')).toBeInTheDocument()
    await user.click(within(popover).getByRole('combobox', { name: 'Category' }))
    await user.click(screen.getByRole('option', { name: /Electronics/ }))
    expect(table.state.columnFilters).toEqual([
      { id: 'category', value: { rule: 'isNot', value: 'Electronics' } },
    ])
  })
})

describe('faceting', () => {
  const open = async (user: ReturnType<typeof render>['user'], title: string) => {
    await user.click(screen.getByRole('button', { name: `Filter ${title}` }))
    return within(screen.getByRole('dialog', { name: `Filter ${title}` }))
  }
  const optionNames = (popover: Awaited<ReturnType<typeof open>>) =>
    popover.getAllByRole('option').map(({ textContent }) => textContent)

  it('counts the rows the other filters keep, and each item of a list', async () => {
    const { user } = render(<Page />)
    act(() =>
      table.setColumnFilters([
        { id: 'inStock', value: true },
        { id: 'tags', value: ['new'] },
      ]),
    )
    expect(optionNames(await open(user, 'Tags'))).toEqual(['new 2', 'sale 4'])
  })

  it('finds the lowest and highest number, without the empty ones', async () => {
    const data = [{ ...items[0], id: '0', price: null }, ...items]
    const { user } = render(<Page data={data} />)
    const popover = await open(user, 'Price')
    expect(
      popover.getByRole('spinbutton', { name: 'Min Price' }),
    ).toHaveAccessibleDescription('From 49 to 1,299')
  })

  it('takes the numbers of a server', async () => {
    const facets = {
      tags: { counts: [{ value: 'new', count: 1200 }] },
      price: { min: 1, max: 90_000 },
    }
    const { user } = render(<Page manualFiltering manualPagination meta={{ facets }} />)
    expect(optionNames(await open(user, 'Tags'))).toEqual(['new 1,200'])
    await user.keyboard('{Escape}')
    expect((await open(user, 'Price')).getByText('From 1 to 90,000')).toBeInTheDocument()
  })

  it('counts nothing itself when the server filters', async () => {
    const { user } = render(<Page manualFiltering />)
    const popover = await open(user, 'Price')
    expect(popover.queryByText(/^From/)).not.toBeInTheDocument()
  })

  it('counts the rows of a yes/no filter', async () => {
    const { user } = render(<Page />)
    const popover = await open(user, 'In stock')
    await user.click(popover.getByRole('button', { name: /^No ?1$/ }))
    expect(ids()).toEqual(['3'])
    expect(popover.getByRole('button', { name: /^No ?1$/ })).toBePressed()
    await user.click(popover.getByRole('button', { name: /^No ?1$/ }))
    expect(table.state.columnFilters).toEqual([])
  })
})

describe('fuzzy search', () => {
  const search = (query: string) => act(() => table.setGlobalFilter(query))

  it.each([
    ['a swapped letter', 'mointor'],
    ['a missing letter', 'montor'],
    ['an extra letter', 'monnitor'],
    ['a wrong letter', 'monitar'],
    ['the start of a word with a mistake', 'mnoit'],
  ])('forgives %s', (_name, query) => {
    render(<Page />)
    search(query)
    expect(ids()).toEqual(['5'])
  })

  it('needs every word, and short words and numbers without mistakes', () => {
    render(<Page />)
    search('offcie chiar')
    expect(ids()).toEqual(['3'])
    search('office monitor')
    expect(ids()).toEqual([])
    search('dsk')
    expect(ids()).toEqual([])
    search('1298')
    expect(ids()).toEqual([])
    search('  ')
    expect(ids()).toHaveLength(items.length)
  })

  it('puts the best match first until a column sorts', () => {
    const names = ['Mini desk', 'Dusk', 'Desk']
    const data = names.map((name, index) => ({ ...items[index], name }))
    render(<Page data={data} />)
    search('desk')
    expect(ids()).toEqual(['3', '1', '2'])
    act(() => table.setSorting([{ id: 'price', desc: true }]))
    expect(ids()).toEqual(['1', '3', '2'])
  })

  it('keeps the parents of a match in a tree', () => {
    const data = [items[3], { ...items[0], parts: [items[4]] }]
    render(<Page data={data} getSubRows={({ parts }) => parts} filterFromLeafRows />)
    search('mointor')
    expect(ids()).toEqual(['1'])
    expect(table.getRowModel().flatRows.map(({ id }) => id)).toContain('5')
  })

  it('gives way to another search function', () => {
    render(<Page globalFilterFn='includesString' />)
    search('mointor')
    expect(ids()).toEqual([])
    search('m')
    expect(ids()).toEqual(['2', '5'])
  })

  it('leaves the rows of a server alone', () => {
    render(<Page manualFiltering />)
    search('monitor')
    expect(ids()).toEqual(items.map(({ id }) => id))
  })
})

describe.each([
  ['DataTable', false],
  ['DataGrid', true],
])('filter bar with %s', (_name, grid) => {
  it('adds a filter, changes its rule and removes it', async () => {
    const { user } = render(<Page grid={grid} />)
    act(() => table.setPageSize(2))
    act(() => table.setPageIndex(1))
    await user.click(bar().getByRole('button', { name: 'Add filter' }))
    await user.click(screen.getByRole('menuitem', { name: 'Name' }))

    const popover = screen.getByRole('dialog', { name: 'Filter Name' })
    expect(table.state.columnFilters).toEqual([])
    await user.type(within(popover).getByRole('textbox', { name: 'Name' }), 'mo')
    await waitFor(() =>
      expect(table.state.columnFilters).toEqual([{ id: 'name', value: 'mo' }]),
    )
    expect(table.state.pagination.pageIndex).toBe(0)
    await user.keyboard('{Escape}')

    await user.click(bar().getByRole('button', { name: /^Name ?contains$/ }))
    await user.click(screen.getByRole('menuitemradio', { name: 'doesn’t contain' }))
    expect(table.state.columnFilters).toEqual([
      { id: 'name', value: { rule: 'notContains', value: 'mo' } },
    ])
    expect(bar().getByRole('button', { name: /^Name ?mo$/ })).toBeInTheDocument()

    await user.click(bar().getByRole('button', { name: 'Remove Name filter' }))
    expect(table.state.columnFilters).toEqual([])
    expect(bar().getByRole('button', { name: 'Add filter' })).toHaveFocus()
    await waitFor(() => expect(announced()).toContain('Name filter removed'))
  })

  it('keeps a filter without a value while another one changes', async () => {
    const { user } = render(
      <Page
        grid={grid}
        initialState={{ columnFilters: [{ id: 'inStock', value: true }] }}
      />,
    )
    await user.click(bar().getByRole('button', { name: 'Add filter' }))
    await user.click(screen.getByRole('menuitem', { name: 'Name' }))
    await user.keyboard('{Escape}')
    await user.click(bar().getByRole('button', { name: /^In stock ?Yes$/ }))
    const popover = screen.getByRole('dialog', { name: 'Filter In stock' })
    await user.click(within(popover).getByRole('button', { name: /^No/ }))
    expect(table.state.columnFilters).toEqual([{ id: 'inStock', value: false }])
    expect(bar().getByRole('button', { name: 'Remove Name filter' })).toBeInTheDocument()
  })

  it('moves focus to the next filter after a removal, and clears all', async () => {
    const { user } = render(
      <Page
        grid={grid}
        initialState={{
          columnFilters: [
            { id: 'inStock', value: true },
            { id: 'name', value: 'o' },
            { id: 'price', value: [undefined, 900] },
          ],
        }}
      />,
    )
    // In the order of the columns.
    const removeButtons = () =>
      bar()
        .getAllByRole('button', { name: /^Remove/ })
        .map((button) => button.getAttribute('aria-label'))
    expect(removeButtons()).toEqual([
      'Remove Name filter',
      'Remove Price filter',
      'Remove In stock filter',
    ])
    expect(
      bar().getByRole('button', { name: /^Price ?at most 900$/ }),
    ).toBeInTheDocument()

    await user.click(bar().getByRole('button', { name: 'Remove Price filter' }))
    expect(bar().getByRole('button', { name: 'Remove In stock filter' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(bar().getByRole('button', { name: 'Remove Name filter' })).toHaveFocus()

    await user.click(bar().getByRole('button', { name: 'Clear all' }))
    expect(table.state.columnFilters).toEqual([])
    expect(bar().getByRole('button', { name: 'Add filter' })).toHaveFocus()
    expect(bar().queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument()
    await waitFor(() => expect(announced()).toContain('All filters removed'))
  })
})

describe('sorting by several columns', () => {
  it('adds a column from its menu and shows the places', async () => {
    const { user } = render(<Page />)
    const openMenu = (name: RegExp) => user.click(screen.getByRole('button', { name }))

    await openMenu(/^Category/)
    expect(
      screen.queryByRole('menuitem', { name: 'Add to sort' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Sort ascending' }))
    await openMenu(/^Price/)
    await user.click(screen.getByRole('menuitem', { name: 'Add to sort' }))
    expect(ids()).toEqual(['2', '5', '1', '3', '4'])
    expect(screen.getByRole('button', { name: /^Category.*Sort 1/ })).toBeInTheDocument()

    // The other column stays sorted.
    await openMenu(/^Price.*Sort 2/)
    await user.click(screen.getByRole('menuitem', { name: 'Sort descending' }))
    expect(ids()).toEqual(['1', '5', '2', '4', '3'])
    expect(screen.getByRole('columnheader', { name: /^Price/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
  })
})
