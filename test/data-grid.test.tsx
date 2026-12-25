import {
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
} from '@tanstack/react-table'
import { act, screen, waitFor, within } from '@testing-library/react'
import { type ReactNode, useLayoutEffect, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type Product, products } from './harness'

import {
  DataGrid,
  tableCell,
  valueCell,
} from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import { DataTableLocaleProvider } from '@/registry/components/shadcntable/data-table-locale-provider'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { DataTableSortItems } from '@/registry/components/shadcntable/data-table-sort-items'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { selection } from '@/registry/components/shadcntable/features/selection'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import { visibility } from '@/registry/components/shadcntable/features/visibility'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { gridLocale } from '@/registry/components/shadcntable/grid/locale'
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

const features = dataTableFeatures(sorting, filtering, selection, visibility, {
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
})
type Features = typeof features
type Options = UseDataTableOptions<Features, Product>

const helper = createDataTableColumnHelper<Features, Product>()

const plainColumns = helper.columns([
  helper.accessor('name', { header: 'Name' }),
  helper.accessor('category', { header: 'Category' }),
  helper.accessor('price', {
    header: ({ column }) => <DataTableSortHeader column={column} title='Price' />,
    meta: { label: 'Price' },
  }),
])

const manyProducts: Product[] = Array.from({ length: 1000 }, (_, index) => ({
  ...products[index % products.length],
  id: `p${index}`,
  name: `Product ${index}`,
  price: 1000 - index,
}))

let table: DataTableInstance<Features, Product>
let setData: (update: (data: Product[]) => Product[]) => void

type GridProps = Partial<
  Omit<Parameters<typeof DataGrid<Features, Product>>[0], 'table' | 'aria-labelledby'>
>

function Grid({
  data: initialData = products,
  columns = plainColumns,
  grid,
  children,
  ...options
}: Partial<Options> & { grid?: GridProps; children?: ReactNode }) {
  'use no memo'
  const [data, set] = useState(initialData as Product[])
  const instance = useDataTable({
    features,
    data,
    columns,
    getRowId: (product) => product.id,
    ...options,
  })
  useLayoutEffect(() => {
    setData = set
    table = instance
  }, [set, instance])
  return (
    <>
      <button type='button'>Before</button>
      <DataGrid aria-label='Products' table={instance} {...grid} />
      <button type='button'>After</button>
      {children}
    </>
  )
}

const cell = (name: string) => screen.getByRole('gridcell', { name })
const header = (name: string) => screen.getByRole('columnheader', { name })
const tabStops = () =>
  [...screen.getByRole('grid').querySelectorAll<HTMLElement>('*')].filter(
    (element) => element.tabIndex >= 0 && !element.closest('[popover]'),
  )
/** The announcer writes each message to a live region at the end of the page. */
const announced = () =>
  [...document.querySelectorAll('[aria-live]')].map((node) => node.textContent).join('')

beforeEach(() => {
  document.querySelectorAll('[aria-live]').forEach((node) => (node.textContent = ''))
})

describe('DataGrid roles', () => {
  it('counts rows and columns, headers included', () => {
    render(<Grid data={manyProducts} />)
    const grid = screen.getByRole('grid', { name: 'Products' })

    expect(grid).toHaveAttribute('aria-rowcount', '1001')
    expect(grid).toHaveAttribute('aria-colcount', '3')
    expect(header('Category').closest('[role=row]')).toHaveAttribute('aria-rowindex', '1')
    expect(header('Category')).toHaveAttribute('aria-colindex', '2')
    expect(cell('Product 1').closest('[role=row]')).toHaveAttribute('aria-rowindex', '3')
    expect(within(grid).getAllByRole('row').length).toBeLessThan(40)
  })

  it('sets aria-sort and aria-selected', async () => {
    const { user } = render(<Grid enableRowSelection />)

    await user.click(screen.getByRole('button', { name: 'Price' }))
    expect(header('Price')).toHaveAttribute('aria-sort', 'descending')
    act(() => table.getRow('2').toggleSelected())
    expect(cell('Wireless Mouse').parentElement).toHaveAttribute('aria-selected', 'true')
    expect(cell('Monitor').parentElement).toHaveAttribute('aria-selected', 'false')
  })

  it('spans grouped headers', () => {
    const columns = helper.columns([
      helper.accessor('name', { header: 'Name' }),
      helper.group({
        id: 'details',
        header: 'Details',
        columns: helper.columns([
          helper.accessor('category', { header: 'Category' }),
          helper.accessor('price', { header: 'Price' }),
        ]),
      }),
    ])
    render(<Grid columns={columns} />)

    expect(header('Details')).toHaveAttribute('aria-colspan', '2')
    expect(header('Details')).toHaveAttribute('aria-colindex', '2')
    expect(header('Price').parentElement).toHaveAttribute('aria-rowindex', '2')
  })
})

describe('DataGrid keyboard', () => {
  it('is one Tab stop', async () => {
    const columns = helper.columns([
      createSelectionColumn<Features, Product>(),
      ...plainColumns,
    ])
    const { user } = render(<Grid columns={columns} />)
    await waitFor(() => expect(tabStops()).toHaveLength(1))

    await user.click(screen.getByRole('button', { name: 'Before' }))
    await user.tab()
    expect(document.activeElement).toBe(tabStops()[0])
    await user.keyboard('{ArrowRight}{ArrowDown}')
    expect(cell('Wireless Mouse')).toHaveFocus()
    expect(tabStops()).toEqual([cell('Wireless Mouse')])

    await user.tab()
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(cell('Wireless Mouse')).toHaveFocus()
  })

  it('moves with arrows, Home, End and Page keys', async () => {
    const { user } = render(<Grid data={manyProducts} />)
    await user.click(cell('Product 0'))

    await user.keyboard('{ArrowUp}')
    expect(header('Name')).toHaveFocus()
    await user.keyboard('{End}')
    expect(header('Price')).toHaveFocus()
    await user.keyboard('{Home}{ArrowDown}{ArrowDown}')
    expect(cell('Product 1')).toHaveFocus()
    await user.keyboard('{PageDown}')
    expect(cell('Product 2')).toHaveFocus()
    await user.keyboard('{Control>}{End}{/Control}')
    await waitFor(() => expect(cell('1')).toHaveFocus())
    expect(document.activeElement?.parentElement).toHaveAttribute('aria-rowindex', '1001')
    await user.keyboard('{Control>}{Home}{/Control}')
    await waitFor(() => expect(header('Name')).toHaveFocus())
  })

  it('returns to the column it came from after a group header', async () => {
    const columns = helper.columns([
      helper.accessor('name', { header: 'Name' }),
      helper.group({
        id: 'details',
        header: 'Details',
        columns: helper.columns([
          helper.accessor('category', { header: 'Category' }),
          helper.accessor('price', { header: 'Price' }),
        ]),
      }),
    ])
    const { user } = render(<Grid columns={columns} />)
    await user.click(header('Price'))

    await user.keyboard('{ArrowUp}')
    expect(header('Details')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(header('Price')).toHaveFocus()
    // Nothing is above "Name", so the arrow stays.
    await user.keyboard('{ArrowUp}{ArrowLeft}')
    expect(header('Details')).toHaveFocus()
  })
})

describe('DataGrid cells with controls', () => {
  const columns = helper.columns([
    createSelectionColumn<Features, Product>(),
    helper.accessor('name', {
      header: 'Name',
      cell: ({ row }) => <input aria-label='Name' defaultValue={row.original.name} />,
    }),
    helper.display({
      id: 'actions',
      header: 'Actions',
      cell: () => (
        <>
          <button type='button'>Edit</button>
          <button type='button'>Delete</button>
        </>
      ),
    }),
  ])
  const cellAt = (row: number, column: number) =>
    screen.getByRole('grid').querySelectorAll('[role=rowgroup]')[1].children[row]
      .children[column] as HTMLElement

  it('checks the only checkbox with Space, and keeps moving with the arrows', async () => {
    const { user } = render(<Grid columns={columns} />)
    act(() => cellAt(0, 0).focus())

    await user.keyboard(' ')
    expect(table.getRow('1').getIsSelected()).toBe(true)
    await user.keyboard('{ArrowDown}')
    expect(cellAt(1, 0)).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(table.getRow('2').getIsSelected()).toBe(true)
  })

  it('enters with F2 or Enter and leaves with Escape', async () => {
    const { user } = render(<Grid columns={columns} />)
    act(() => cellAt(0, 1).focus())

    await user.keyboard('{F2}')
    const input = within(cellAt(0, 1)).getByRole('textbox')
    expect(input).toHaveFocus()
    await user.keyboard('{ArrowDown}{ArrowLeft}{Home}x')
    expect(input).toHaveFocus()
    expect(input).toHaveValue('xLaptop Pro')
    await user.keyboard('{Escape}')
    expect(cellAt(0, 1)).toHaveFocus()

    await user.keyboard('{ArrowRight}{Enter}')
    expect(within(cellAt(0, 2)).getByText('Edit')).toHaveFocus()
    await user.keyboard('{Tab}')
    expect(within(cellAt(0, 2)).getByText('Delete')).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(within(cellAt(0, 2)).getByText('Delete')).toHaveFocus()
    await user.keyboard('{Escape}{ArrowLeft}')
    expect(cellAt(0, 1)).toHaveFocus()
  })
})

describe('DataGrid popups', () => {
  const columns = helper.columns([
    helper.accessor('name', {
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title='Name'
          actions={<DataTableColumnFilter column={column} title='Name' />}
        >
          <DataTableSortItems column={column} />
        </DataTableColumnHeader>
      ),
      meta: { label: 'Name', filter: textFilter() },
    }),
    helper.accessor('category', { header: 'Category' }),
  ])
  const nameHeader = () => screen.getAllByRole('columnheader')[0]

  it('keeps arrow keys in a header menu', async () => {
    const { user } = render(<Grid columns={columns} />)
    await user.click(within(nameHeader()).getByRole('button', { name: 'Name' }))
    const menu = await screen.findByRole('menu')
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}')

    expect(menu).toContainElement(document.activeElement as HTMLElement)
    expect(nameHeader()).toHaveAttribute('tabindex', '0')
    await user.keyboard('{Enter}')
    expect(nameHeader()).toHaveAttribute('aria-sort', 'ascending')
  })

  it('keeps arrow keys in a filter, and stays there while the rows change', async () => {
    const { user } = render(<Grid columns={columns} />)
    await user.click(within(nameHeader()).getByRole('button', { name: /filter/i }))
    const input = await screen.findByRole('textbox')
    await user.click(input)
    await user.keyboard('chair{ArrowLeft}{ArrowDown}{Home}')

    await waitFor(() => expect(table.getRowModel().rows).toHaveLength(1))
    expect(input).toHaveFocus()
  })
})

describe('DataGrid focus', () => {
  it('follows its row and column', async () => {
    const { user } = render(<Grid />)
    await user.click(cell('Office Chair'))

    act(() => table.setSorting([{ id: 'price', desc: true }]))
    expect(cell('Office Chair')).toHaveFocus()
    act(() => table.setColumnOrder(['price', 'category', 'name']))
    expect(cell('Office Chair')).toHaveFocus()
    act(() => table.setColumnPinning({ start: ['name'], end: [] }))
    expect(cell('Office Chair')).toHaveFocus()
    expect(tabStops()).toEqual([cell('Office Chair')])
  })

  it('moves to a neighbour when its row or column is gone', async () => {
    const { user } = render(<Grid />)
    await user.click(cell('Office Chair'))

    act(() => setData((data) => data.filter(({ id }) => id !== '3')))
    await waitFor(() => expect(cell('Standing Desk')).toHaveFocus())
    act(() => setData((data) => data.slice(0, 2)))
    await waitFor(() => expect(cell('Wireless Mouse')).toHaveFocus())
    act(() => table.setColumnVisibility({ name: false }))
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute('aria-colindex', '1'),
    )
    act(() => setData(() => []))
    await waitFor(() => expect(header('Category')).toHaveFocus())
  })

  it('stays on a group header when its first column moves or its columns hide', async () => {
    const columns = helper.columns([
      helper.group({
        id: 'details',
        header: 'Details',
        columns: helper.columns([
          helper.accessor('category', { header: 'Category' }),
          helper.accessor('price', { header: 'Price' }),
        ]),
      }),
      helper.accessor('name', { header: 'Name' }),
    ])
    render(<Grid columns={columns} />)
    act(() => header('Details').focus())
    act(() => table.setColumnOrder(['price', 'category', 'name']))
    await waitFor(() => expect(header('Details')).toHaveFocus())
    expect(tabStops()).toEqual([header('Details')])

    // Above the next column is an empty space, which takes no focus.
    act(() => table.setColumnVisibility({ price: false, category: false }))
    await waitFor(() => expect(header('Name')).toHaveFocus())
    expect(tabStops()).toEqual([header('Name')])
  })

  it('is never taken from outside the grid', async () => {
    const { user } = render(<Grid />)
    await user.click(cell('Office Chair'))
    await user.click(screen.getByRole('button', { name: 'After' }))

    act(() => setData((data) => data.slice(0, 1)))
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
    expect(tabStops()).toEqual([cell('Laptop Pro')])
  })

  it('keeps the focused row rendered after a sort moves it far away', async () => {
    const { user } = render(<Grid data={manyProducts} />)
    await user.click(cell('Product 3'))

    act(() => table.setSorting([{ id: 'price', desc: false }]))
    expect(cell('Product 3')).toHaveFocus()
    expect(cell('Product 3').parentElement).toHaveAttribute('aria-rowindex', '998')
  })
})

describe('DataGrid announcements', () => {
  it('says how the grid is sorted', async () => {
    const { user } = render(<Grid />)
    const button = screen.getByRole('button', { name: 'Price' })

    await user.click(button)
    await waitFor(() => expect(announced()).toContain('Sorted by Price, descending'))
    await user.click(button)
    await user.click(button)
    await waitFor(() => expect(announced()).toContain('Sorting cleared'))
  })

  it('says the row count once after typing', async () => {
    render(<Grid />)
    expect(announced()).toBe('')
    vi.useFakeTimers()

    for (const text of ['o', 'of', 'off']) {
      act(() => table.getColumn('name')?.setFilterValue(text))
      act(() => void vi.advanceTimersByTime(100))
      expect(announced()).toBe('')
    }
    act(() => void vi.advanceTimersByTime(1000))
    vi.useRealTimers()
    await waitFor(() => expect(announced()).toContain('1 row'))
  })

  it('uses the locale', async () => {
    render(
      <DataTableLocaleProvider
        sections={[gridLocale.with({ rowCount: (count) => `${count} lignes` })]}
      >
        <Grid />
      </DataTableLocaleProvider>,
    )
    act(() => setData((data) => data.slice(0, 2)))
    await waitFor(() => expect(announced()).toContain('2 lignes'))
  })
})

describe('DataGrid redraws', () => {
  const draws: string[] = []
  const track =
    (name: string, show: (product: Product) => ReactNode) =>
    ({ row }: { row: { original: Product } }) => {
      draws.push(`${name}:${row.original.id}`)
      return show(row.original)
    }
  const columns = helper.columns([
    helper.accessor('name', { header: 'Name' }),
    helper.accessor('category', {
      header: 'Category',
      cell: track('custom', ({ name, category }) => `${category} of ${name}`),
    }),
    helper.accessor('price', {
      header: 'Price',
      cell: valueCell(track('value', ({ price }) => `$${price}`)),
    }),
  ])
  const rename = (id: string, name: string) =>
    act(() =>
      setData((data) =>
        data.map((product) => (product.id === id ? { ...product, name } : product)),
      ),
    )

  beforeEach(() => {
    draws.length = 0
  })

  it('draws only the changed row, and only its cells that can differ', () => {
    render(<Grid columns={columns} />)
    draws.length = 0

    rename('2', 'Trackball')
    expect(cell('Trackball')).toBeInTheDocument()
    expect(cell('Electronics of Trackball')).toBeInTheDocument()
    expect(draws).toEqual(['custom:2'])
  })

  it('draws nothing when only the focus moves', async () => {
    const { user } = render(<Grid columns={columns} />)
    await user.click(cell('Monitor'))
    draws.length = 0

    await user.keyboard('{ArrowRight}{ArrowUp}{ArrowUp}')
    expect(draws).toEqual([])
  })

  it('stays right for state and options read through methods', () => {
    const selectable = helper.columns([
      createSelectionColumn<Features, Product>(),
      helper.accessor('name', {
        header: 'Name',
        cell: ({ row, table }) =>
          `${row.original.name} ${row.getIsSelected()} ${table.getSelectedRowModel().rows.length}`,
      }),
    ])
    const { rerender } = render(<Grid columns={selectable} />)

    act(() => table.getRow('1').toggleSelected())
    expect(cell('Laptop Pro true 1')).toBeInTheDocument()
    expect(cell('Monitor false 1')).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')[1]).toBeChecked()

    rerender(<Grid columns={selectable} enableRowSelection={false} />)
    expect(screen.getAllByRole('checkbox')[1]).toBeDisabled()
  })

  it('stays right when `meta` or a renderer changes', () => {
    const suffixed = (suffix: string) =>
      helper.columns([
        helper.accessor('name', { cell: ({ getValue }) => `${getValue()}${suffix}` }),
      ])
    const first = suffixed('!')
    const { rerender } = render(<Grid columns={first} />)
    rerender(<Grid columns={suffixed('?')} />)
    expect(cell('Monitor?')).toBeInTheDocument()
  })

  it('redraws cells marked with `tableCell` for a change in another row', () => {
    const total = helper.columns([
      helper.accessor('name', { header: 'Name' }),
      helper.display({
        id: 'share',
        cell: tableCell(({ row, table }) => {
          const longest = Math.max(
            ...table.getCoreRowModel().rows.map((row) => row.original.name.length),
          )
          return `${row.original.id}/${longest}`
        }),
      }),
    ])
    render(<Grid columns={total} />)
    rename('2', 'x'.repeat(30))
    expect(cell('5/30')).toBeInTheDocument()
  })
})

describe('DataGrid states', () => {
  it('shows the empty, loading and fetching states', () => {
    const { rerender } = render(<Grid data={[]} />)
    expect(screen.getByText('No results.')).toBeInTheDocument()

    rerender(<Grid data={[]} grid={{ isLoading: true, skeletonRowCount: 3 }} />)
    expect(document.querySelectorAll('[data-slot=data-grid-skeleton-row]')).toHaveLength(
      3,
    )
    expect(screen.getByRole('grid')).toHaveAttribute('aria-busy', 'true')

    rerender(<Grid data={[]} grid={{ isFetching: true, emptyState: 'Nothing' }} />)
    expect(screen.getByText('Nothing')).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
  })

  it('leaves the buttons of a message in the Tab order', async () => {
    const emptyState = <button type='button'>Add a product</button>
    const { user } = render(<Grid data={[]} grid={{ emptyState }} />)
    act(() => header('Name').focus())
    await user.tab()
    expect(screen.getByRole('button', { name: 'Add a product' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
  })

  it('runs onRowClick for a click, Enter and Space, but not from a control', async () => {
    const onRowClick = vi.fn()
    const columns = helper.columns([
      createSelectionColumn<Features, Product>(),
      ...plainColumns,
    ])
    const { user } = render(<Grid columns={columns} grid={{ onRowClick }} />)

    await user.click(cell('Monitor'))
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onRowClick).toHaveBeenCalledTimes(3)
    expect(onRowClick.mock.lastCall?.[0].id).toBe('5')

    await user.click(screen.getAllByRole('checkbox')[1])
    await user.keyboard('{Escape} ')
    expect(onRowClick).toHaveBeenCalledTimes(3)
  })

  it('renders every row when `virtual` is off', () => {
    render(<Grid data={manyProducts.slice(0, 200)} grid={{ virtual: false }} />)
    expect(screen.getAllByRole('row')).toHaveLength(201)
  })
})

describe('DataTable', () => {
  it('stays a plain table without grid keys', async () => {
    function Plain() {
      const table = useDataTable({ features, columns: plainColumns, data: products })
      return <DataTable table={table} />
    }
    const { user, container } = render(<Plain />)

    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.queryByRole('grid')).not.toBeInTheDocument()
    expect(container.querySelectorAll('[tabindex]')).toHaveLength(0)
    const button = screen.getByRole('button', { name: 'Price' })
    await user.click(button)
    await user.keyboard('{ArrowDown}{End}')
    expect(button).toHaveFocus()
  })
})
