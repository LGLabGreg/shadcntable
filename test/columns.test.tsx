import { createEvent, fireEvent, screen, waitFor } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type Product, products } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import {
  DataTable,
  type DataTableProps,
} from '@/registry/components/shadcntable/data-table'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import { DataTablePinItems } from '@/registry/components/shadcntable/data-table-pinning'
import { DataTableResizeHandle } from '@/registry/components/shadcntable/data-table-sizing'
import { pinning } from '@/registry/components/shadcntable/features/pinning'
import { sizing } from '@/registry/components/shadcntable/features/sizing'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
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

const features = dataTableFeatures(sizing, pinning)
type Features = typeof features
const helper = createDataTableColumnHelper<Features, Product>()

const drawName = vi.fn<() => void>()
const columns = helper.columns([
  helper.accessor('name', {
    header: ({ column }) => (
      <>
        <DataTableColumnHeader column={column} title='Name'>
          <DataTablePinItems column={column} />
        </DataTableColumnHeader>
        <DataTableResizeHandle column={column} />
      </>
    ),
    cell: ({ getValue }) => {
      drawName()
      return getValue()
    },
    size: 200,
    maxSize: 400,
  }),
  helper.accessor('category', {
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Category'>
        <DataTablePinItems column={column} />
      </DataTableColumnHeader>
    ),
  }),
  helper.accessor('price', {
    header: ({ column }) => (
      <>
        Price
        <DataTableResizeHandle column={column} />
      </>
    ),
    enableResizing: false,
  }),
])

let table: DataTableInstance<Features, Product>

type Options = Partial<UseDataTableOptions<Features, Product>>

function Table({
  grid,
  tableProps,
  ...options
}: Options & {
  grid?: boolean
  tableProps?: Omit<DataTableProps<Features, Product>, 'table'>
}) {
  'use no memo'
  const instance = useDataTable({ features, columns, data: products, ...options })
  useLayoutEffect(() => {
    table = instance
  }, [instance])
  return grid ? (
    <DataGrid table={instance} aria-label='Products' />
  ) : (
    <DataTable table={instance} {...tableProps} />
  )
}

const root = () => document.querySelector<HTMLElement>('[data-column-layout]')!
const variable = (name: string) => root().style.getPropertyValue(name)
const texts = (row: number) =>
  [...screen.getAllByRole('row')[row].children].map((cell) => cell.textContent)

// jsdom has no layout: every column is as wide as its first size.
beforeEach(() => {
  drawName.mockClear()
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 200, 40),
  )
})
afterEach(() => vi.restoreAllMocks())

function pointer(type: 'pointerDown' | 'pointerMove' | 'pointerUp', x: number) {
  const target = screen.getByRole('separator')
  const event = createEvent[type](target, { button: 0, buttons: 1, pointerId: 1 })
  // jsdom's events have no position.
  Object.defineProperties(event, {
    clientX: { value: x },
    clientY: { value: 0 },
    isPrimary: { value: true },
  })
  fireEvent(target, event)
}

describe.each([
  ['DataTable', false],
  ['DataGrid', true],
])('column widths in %s', (_name, grid) => {
  it('draws no rows during a drag, and saves the width at the end', async () => {
    render(<Table grid={grid} />)
    drawName.mockClear()

    pointer('pointerDown', 200)
    pointer('pointerMove', 230)
    await waitFor(() => expect(variable('--column-0')).toBe('230px'))
    pointer('pointerMove', 260)
    await waitFor(() => expect(variable('--column-0')).toBe('260px'))
    expect(drawName).not.toHaveBeenCalled()
    expect(table.state.columnSizing).toEqual({})

    pointer('pointerUp', 260)
    expect(table.state.columnSizing).toEqual({ name: 260 })
    expect(variable('--column-0')).toBe('260px')
    expect(drawName).toHaveBeenCalled()
  })

  it('has a handle for the keyboard and screen readers', async () => {
    const { user } = render(<Table grid={grid} />)
    const handle = screen.getByRole('separator', { name: 'Resize name' })
    expect(handle).toHaveAttribute('aria-valuenow', '200')
    expect(handle).toHaveAttribute('aria-valuemax', '400')
    expect(handle).toHaveAttribute('aria-valuetext', '200 pixels')

    handle.focus()
    await user.keyboard('{ArrowRight}')
    expect(table.state.columnSizing).toEqual({ name: 210 })
    expect(handle).toHaveAttribute('aria-valuenow', '210')
    expect(handle).toHaveFocus()
  })

  it('pins, in the order of the headers', async () => {
    const { user } = render(<Table grid={grid} />)
    await user.click(screen.getByRole('button', { name: 'Category' }))
    await user.click(screen.getByRole('menuitem', { name: 'Pin to start' }))

    expect(texts(1)[0]).toBe(products[0].category)
    expect(texts(1)[1]).toBe(products[0].name)
    const [first] = screen.getAllByRole('row')[1].children
    expect(first).toHaveClass('sticky')
    expect(variable('--column-offset-0')).toBe('0px')

    await user.click(screen.getByRole('button', { name: 'Category' }))
    expect(
      screen.queryByRole('menuitem', { name: 'Pin to start' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Unpin' }))
    expect(texts(1)[0]).toBe(products[0].name)
  })

  it('splits a group when one of its columns is pinned', () => {
    const grouped = helper.columns([
      helper.group({
        id: 'product',
        header: 'Product',
        columns: helper.columns([
          helper.accessor('name', { header: 'Name' }),
          helper.accessor('category', { header: 'Category' }),
        ]),
      }),
    ])
    render(
      <Table
        grid={grid}
        columns={grouped}
        initialState={{ columnPinning: { start: ['name'], end: [] } }}
      />,
    )
    const [pinned, other] = screen.getAllByRole('columnheader', { name: 'Product' })
    expect(pinned).toHaveClass('sticky')
    expect(other).not.toHaveClass('sticky')
  })
})

describe('DataTable layout', () => {
  it('has no sort state on the empty header above a column', () => {
    const sortable = dataTableFeatures(sorting)
    const sortHelper = createDataTableColumnHelper<typeof sortable, Product>()
    const sortColumns = sortHelper.columns([
      sortHelper.accessor('name', { header: 'Name' }),
      sortHelper.group({
        id: 'more',
        header: 'More',
        columns: sortHelper.columns([sortHelper.accessor('price', { header: 'Price' })]),
      }),
    ])
    function SortedTable() {
      const instance = useDataTable({
        features: sortable,
        columns: sortColumns,
        data: products,
        initialState: { sorting: [{ id: 'name', desc: false }] },
      })
      return <DataTable table={instance} />
    }
    render(<SortedTable />)
    const sorted = [...document.querySelectorAll('[aria-sort]')]
    expect(sorted.map(({ textContent }) => textContent)).toEqual(['Name'])
  })

  it('leaves widths to the browser without column sizes', () => {
    const plain = dataTableFeatures()
    const plainHelper = createDataTableColumnHelper<typeof plain, Product>()
    const plainColumns = plainHelper.columns([
      plainHelper.accessor('name', { header: 'Name' }),
    ])
    function PlainTable() {
      return (
        <DataTable
          table={useDataTable({ features: plain, columns: plainColumns, data: products })}
        />
      )
    }
    render(<PlainTable />)
    expect(screen.getByRole('table')).not.toHaveClass('table-fixed')
    expect(document.querySelector('colgroup')).toBeNull()
    expect(root()).toBeNull()
  })

  it('shares the extra room between the columns that can grow', () => {
    render(<Table initialState={{ columnSizing: { price: 100 } }} />)
    // `price` has a set width. `name` grows to its largest size of 400, and
    // `category` takes the rest.
    expect(variable('--column-2')).toBe('100px')
    expect(variable('--column-0')).toBe(
      'calc(200px + clamp(0px, 100cqi - 450px, 200px) * 1)',
    )
    expect(variable('--column-1')).toBe('calc(150px + max(0px, 100cqi - 650px) * 1)')
    expect(variable('--columns')).toBe('minmax(200px, 400px) minmax(150px, 150fr) 100px')
    expect(document.querySelectorAll('col')).toHaveLength(3)
  })

  it('keeps the style and class of the caller', () => {
    render(
      <Table
        tableProps={{ stickyHeader: 'table', className: 'max-h-96', style: { top: 1 } }}
      />,
    )
    expect(root()).toHaveClass('max-h-96')
    expect(root().style.top).toBe('1px')
    expect(screen.getAllByRole('rowgroup')[0]).toHaveClass('sticky')
  })
})
