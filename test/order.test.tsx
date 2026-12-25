import { act, screen, waitFor, within } from '@testing-library/react'
import { useLayoutEffect, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { type Product, products } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import {
  DataTableRowMoveItems,
  createRowOrderColumn,
} from '@/registry/components/shadcntable/data-table-row-order'
import { DataTableRowPinItems } from '@/registry/components/shadcntable/data-table-row-pinning'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import {
  type UseDataTableOptions,
  useDataTable,
} from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

const helper = createDataTableColumnHelper<FullFeatures, Product>()
const saveOrder = vi.fn<(names: string[]) => void>()
let table: DataTableInstance<FullFeatures, Product>

const createColumns = (onOrderChange: (data: Product[]) => void) =>
  helper.columns([
    createRowOrderColumn<FullFeatures, Product>({ onOrderChange }),
    helper.accessor('name', {
      header: ({ column }) => <DataTableFullHeader column={column} title='Name' />,
    }),
    helper.accessor('category', {
      header: ({ column }) => <DataTableFullHeader column={column} title='Category' />,
    }),
    helper.accessor('price', {
      header: ({ column }) => <DataTableFullHeader column={column} title='Price' />,
    }),
    helper.display({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger>Edit {row.id}</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DataTableRowMoveItems row={row} onOrderChange={onOrderChange} />
            <DataTableRowPinItems row={row} />
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    }),
  ])

type Options = Partial<UseDataTableOptions<FullFeatures, Product>>

function Table({ grid, ...options }: Options & { grid: boolean }) {
  'use no memo'
  const [data, setData] = useState(products)
  const [columns] = useState(() =>
    createColumns((next) => {
      saveOrder(next.map(({ name }) => name))
      setData(next)
    }),
  )
  const instance = useDataTable({
    features: fullFeatures,
    columns,
    data,
    getRowId: ({ name }) => name,
    ...options,
  })
  useLayoutEffect(() => {
    table = instance
  }, [instance])
  return grid ? (
    <DataGrid table={instance} aria-label='Products' />
  ) : (
    <DataTable table={instance} />
  )
}

const names = products.map(({ name }) => name)
const rowIds = () =>
  [...document.querySelectorAll<HTMLElement>('[data-row-id]')].map(
    ({ dataset }) => dataset.rowId,
  )
const columnIds = () =>
  [...document.querySelectorAll<HTMLElement>('[data-column-id]')].map(
    ({ dataset }) => dataset.columnId,
  )
const row = (id: string) => document.querySelector<HTMLElement>(`[data-row-id="${id}"]`)!
const rowHandle = (id: string) =>
  within(row(id)).getByRole('button', { name: 'Move row' })
const heard = (message: string) =>
  waitFor(() =>
    expect(
      [...document.querySelectorAll('[aria-live]')].map(({ textContent }) => textContent),
    ).toContain(message),
  )

describe.each([
  ['DataTable', false],
  ['DataGrid', true],
])('order in %s', (_name, grid) => {
  it('moves columns with the arrow keys', async () => {
    const { user } = render(<Table grid={grid} />)
    const handle = screen.getByRole('button', { name: 'Move name' })
    handle.focus()
    await user.keyboard('{ArrowRight}')
    expect(columnIds()).toEqual(['move', 'category', 'name', 'price', 'actions'])
    expect(handle).toHaveFocus()
    await heard('name moved to position 3 of 5')
  })

  it('moves columns from the menu, inside their pinned area', async () => {
    const { user } = render(
      <Table
        grid={grid}
        initialState={{ columnPinning: { start: ['name', 'category'], end: [] } }}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Category' }))
    expect(screen.getByRole('menuitem', { name: 'Move toward end' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await user.click(screen.getByRole('menuitem', { name: 'Move toward start' }))
    expect(table.state.columnPinning.start).toEqual(['category', 'name'])
    expect(table.state.columnOrder).toEqual([])
    await heard('category moved to position 1 of 2')
  })

  it('keeps the place of a grouped column for when it is ungrouped', async () => {
    const { user } = render(
      <Table grid={grid} initialState={{ grouping: ['category'] }} />,
    )
    expect(columnIds()).toEqual(['category', 'move', 'name', 'price', 'actions'])
    screen.getByRole('button', { name: 'Move price' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(columnIds()).toEqual(['category', 'move', 'name', 'actions', 'price'])
    act(() => table.setGrouping([]))
    expect(columnIds()).toEqual(['move', 'name', 'category', 'actions', 'price'])
  })

  it('moves rows with the arrow keys and gives the app the new order', async () => {
    const { user } = render(<Table grid={grid} />)
    rowHandle(names[0]).focus()
    await user.keyboard('{ArrowDown}')
    const [first, second, ...rest] = names
    expect(saveOrder).toHaveBeenLastCalledWith([second, first, ...rest])
    expect(rowIds()).toEqual([second, first, ...rest])
    expect(rowHandle(first)).toHaveFocus()
    await heard(`Row moved to position 2 of ${names.length}`)
  })

  it('has no handle for rows that are sorted', () => {
    render(<Table grid={grid} initialState={{ sorting: [{ id: 'name', desc: true }] }} />)
    expect(rowHandle(names[0])).toBeDisabled()
  })

  it('moves a row from its menu', async () => {
    const [first, second, third] = names
    const { user } = render(<Table grid={grid} />)
    await user.click(screen.getByRole('button', { name: `Edit ${third}` }))
    await user.click(screen.getByRole('menuitem', { name: 'Move up' }))
    expect(rowIds().slice(0, 3)).toEqual([first, third, second])
  })

  it('pins rows once, and unpins them', async () => {
    const { user } = render(<Table grid={grid} />)
    const last = names.at(-1)!
    await user.click(screen.getByRole('button', { name: `Edit ${last}` }))
    await user.click(screen.getByRole('menuitem', { name: 'Pin to top' }))
    expect(rowIds()).toEqual([last, ...names.slice(0, -1)])
    await heard('Row pinned to the top')
    const trigger = screen.getByRole('button', { name: `Edit ${last}` })
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(rowHandle(last)).toBeDisabled()

    await user.click(trigger)
    await user.click(screen.getByRole('menuitem', { name: 'Unpin' }))
    expect(rowIds()).toEqual(names)
  })
})
