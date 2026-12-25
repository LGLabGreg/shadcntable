import { act, screen, within } from '@testing-library/react'
import { type ComponentProps, useLayoutEffect } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type Product, products } from './harness'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableCards } from '@/registry/components/shadcntable/data-table-cards'
import { DataTableFilterDrawer } from '@/registry/components/shadcntable/data-table-filter-drawer'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { grouping } from '@/registry/components/shadcntable/features/grouping'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import {
  type UseDataTableOptions,
  useDataTable,
} from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

const features = dataTableFeatures(fullFeatures, grouping)
type Features = typeof features
const helper = createDataTableColumnHelper<Features, Product>()
const columns = helper.columns([
  createSelectionColumn<Features, Product>(),
  helper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', filter: textFilter() },
  }),
  helper.accessor('category', {
    header: 'Category',
    meta: {
      filter: selectFilter({
        options: [
          { label: 'Electronics', value: 'Electronics' },
          { label: 'Furniture', value: 'Furniture' },
        ],
      }),
    },
  }),
  helper.accessor('price', {
    header: () => <b>Price</b>,
    aggregationFn: 'sum',
    meta: { label: 'Unit price' },
  }),
])

let table: DataTableInstance<Features, Product>

type CardProps = Omit<
  ComponentProps<typeof DataTableCards<Features, Product>>,
  'table' | 'children'
>
interface ProductsProps extends CardProps {
  options?: Partial<UseDataTableOptions<Features, Product>>
}

function Products({ options, ...props }: ProductsProps) {
  'use no memo'
  const instance = useDataTable({
    features,
    columns,
    data: products,
    getRowId: ({ id }) => id,
    ...options,
  })
  useLayoutEffect(() => {
    table = instance
  }, [instance])
  return (
    <>
      <DataTableFilterDrawer table={instance} />
      <DataTableCards table={instance} aria-label='Products' {...props}>
        <DataTable table={instance} />
      </DataTableCards>
    </>
  )
}

/** Gives the page a width. Returns how to change it. */
function setWidth(initial: number) {
  let width = initial
  const listeners = new Set<() => void>()
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        get matches() {
          const minimum = Number(/min-width: (\d+)rem/.exec(query)?.[1])
          return width >= minimum * 16
        },
        addEventListener: (_type: string, listener: () => void) =>
          listeners.add(listener),
        removeEventListener: (_type: string, listener: () => void) =>
          listeners.delete(listener),
      }) as unknown as MediaQueryList,
  )
  return (next: number) =>
    act(() => {
      width = next
      listeners.forEach((listener) => listener())
    })
}

const getCards = () => within(screen.getByRole('list')).getAllByRole('listitem')

afterEach(() => vi.restoreAllMocks())

describe('DataTableCards', () => {
  it('shows cards below the breakpoint and the table above it', () => {
    const resize = setWidth(390)
    render(<Products />)
    expect(screen.getByRole('list', { name: 'Products' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    resize(1024)
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('takes another breakpoint', () => {
    const resize = setWidth(700)
    render(<Products breakpoint='sm' />)
    expect(screen.getByRole('table')).toBeInTheDocument()
    resize(600)
    expect(screen.getByRole('list')).toBeInTheDocument()
  })

  it('renders both on the server, and hydrates without an error', async () => {
    setWidth(390)
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = renderToString(<Products />)
    expect(container.querySelector('table')?.closest('.contents')).toHaveClass(
      'max-md:hidden',
    )
    expect(container.querySelector('[data-slot=data-table-cards]')).toHaveClass(
      'md:hidden',
    )
    const onRecoverableError = vi.fn<() => void>()
    const root = await act(async () =>
      hydrateRoot(container, <Products />, { onRecoverableError }),
    )
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container.querySelector('table')).toBeNull()
    act(() => root.unmount())
    container.remove()
  })

  it('has a title, and a label for each other value', async () => {
    setWidth(390)
    const { user } = render(<Products />)
    const [card] = getCards()
    expect(card).toHaveTextContent('Laptop Pro')
    expect(
      within(card)
        .getAllByRole('term')
        .map(({ textContent }) => textContent),
    ).toEqual(['Category', 'Unit price'])
    await user.click(within(card).getByRole('checkbox', { name: 'Select row' }))
    expect(card).toHaveAttribute('data-state', 'selected')
  })

  it('follows sorting, column order, visibility, pages and pinned rows', () => {
    setWidth(390)
    render(
      <Products
        options={{ initialState: { pagination: { pageIndex: 0, pageSize: 2 } } }}
      />,
    )
    act(() => {
      table.setSorting([{ id: 'price', desc: true }])
      table.setColumnVisibility({ category: false })
      table.getRow('5').pin('top')
    })
    expect(getCards()).toHaveLength(3)
    expect(getCards()[0]).toHaveTextContent('Monitor')
    expect(getCards()[1]).toHaveTextContent('Laptop Pro')
    expect(screen.queryByText('Category')).not.toBeInTheDocument()
  })

  it('shows groups, and opens them', async () => {
    setWidth(390)
    const { user } = render(
      <Products options={{ initialState: { grouping: ['category'] } }} />,
    )
    const [group] = getCards()
    expect(group).toHaveTextContent('Electronics')
    expect(group).toHaveTextContent('Unit price')
    const count = getCards().length
    await user.click(within(group).getByRole('button', { name: /expand/i }))
    expect(getCards().length).toBeGreaterThan(count)
  })

  it('opens a row with a click, Enter and Space, but not from its checkbox', async () => {
    setWidth(390)
    const onRowClick = vi.fn<(row: { id: string }) => void>()
    const { user } = render(<Products onRowClick={onRowClick} />)
    const [card, second] = getCards()
    await user.click(within(card).getByRole('checkbox', { name: 'Select row' }))
    expect(onRowClick).not.toHaveBeenCalled()
    await user.click(card)
    act(() => second.focus())
    await user.keyboard('{Enter} ')
    expect(onRowClick.mock.calls.map(([row]) => row.id)).toEqual(['1', '2', '2'])
  })

  it('has the loading, empty and error states of the table', async () => {
    setWidth(390)
    const { rerender, user } = render(<Products isLoading skeletonRowCount={3} />)
    expect(document.querySelector('[data-slot=data-table-cards]')).toHaveAttribute(
      'aria-busy',
      'true',
    )
    expect(getCards()).toHaveLength(3)
    rerender(<Products options={{ data: [] }} emptyState='Nothing here' />)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
    const onRetry = vi.fn<() => void>()
    rerender(<Products options={{ data: [] }} error='Offline' onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})

describe('DataTableFilterDrawer', () => {
  it('filters in a drawer, and says how many rows are left', async () => {
    setWidth(390)
    const { user } = render(<Products />)
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    const drawer = await screen.findByRole('dialog', { name: 'Filters' })
    expect(
      within(drawer).getByRole('button', { name: `Show ${products.length} rows` }),
    ).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Clear all' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await user.type(
      within(within(drawer).getByRole('group', { name: 'Name' })).getByRole('textbox'),
      'Laptop',
    )
    await user.click(await within(drawer).findByRole('button', { name: 'Show 1 row' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const trigger = screen.getByRole('button', { name: /^Filters\s*1$/ })
    expect(trigger).toHaveFocus()
    expect(getCards()).toHaveLength(1)
  })

  it('clears one filter, and keeps focus in it', async () => {
    setWidth(390)
    const { user } = render(
      <Products
        options={{ initialState: { columnFilters: [{ id: 'name', value: 'Mouse' }] } }}
      />,
    )
    await user.click(screen.getByRole('button', { name: /^Filters\s*1$/ }))
    const group = within(await screen.findByRole('dialog')).getByRole('group', {
      name: 'Name',
    })
    await user.click(within(group).getByRole('button', { name: /remove/i }))
    expect(table.state.columnFilters).toEqual([])
    expect(within(group).getByRole('textbox')).toHaveFocus()
    expect(within(group).getByRole('textbox')).toHaveValue('')
  })

  it('takes the count from a server, or leaves it out', async () => {
    setWidth(390)
    const { rerender, user } = render(
      <Products options={{ manualFiltering: true, rowCount: 1234 }} />,
    )
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    expect(await screen.findByRole('button', { name: 'Show 1,234 rows' })).toBeVisible()
    rerender(<Products options={{ manualFiltering: true }} />)
    expect(screen.getByRole('button', { name: 'Show rows' })).toBeVisible()
  })
})
