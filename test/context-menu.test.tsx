import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useLayoutEffect, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { ContextMenuItem } from '@/components/ui/context-menu'

import { type Product, products } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableContextMenu } from '@/registry/components/shadcntable/data-table-context-menu'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { cellSelectionGrid } from '@/registry/components/shadcntable/grid/cell-selection'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

const features = dataTableFeatures(fullFeatures, cellSelection)
type Features = typeof features
const helper = createDataTableColumnHelper<Features, Product>()
const columns = helper.columns([
  helper.accessor('name', { header: 'Name' }),
  helper.accessor('category', {
    header: 'Category',
    cell: ({ getValue }) => <input aria-label='Category' defaultValue={getValue()} />,
  }),
  helper.accessor('price', { header: 'Price' }),
])
const choose = vi.fn<(row: string, column: string | undefined) => void>()
let table: DataTableInstance<Features, Product>

function Products({ grid }: { grid: boolean }) {
  'use no memo'
  const [data, setData] = useState(products)
  const instance = useDataTable({
    features,
    columns,
    data,
    getRowId: ({ name }) => name,
  })
  useLayoutEffect(() => {
    table = instance
  }, [instance])
  return (
    <DataTableContextMenu
      table={instance}
      renderItems={({ row, column }) =>
        row.id !== 'Monitor' && (
          <>
            <ContextMenuItem onSelect={() => choose(row.id, column?.id)}>
              Open {row.id}
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => row.pin('top')}>Pin</ContextMenuItem>
            <ContextMenuItem
              onSelect={() => setData((all) => all.filter(({ name }) => name !== row.id))}
            >
              Delete
            </ContextMenuItem>
          </>
        )
      }
    >
      {grid ? (
        <DataGrid table={instance} grid={cellSelectionGrid} aria-label='Products' />
      ) : (
        <DataTable table={instance} />
      )}
    </DataTableContextMenu>
  )
}

const getRow = (id: string) =>
  document.querySelector<HTMLElement>(`[data-row-id="${id}"]`)!
const getCell = (id: string, index: number) => getRow(id).children[index] as HTMLElement
/** Returns whether the browser shows its own menu. */
const rightClick = (element: Element) => fireEvent.contextMenu(element, { button: 2 })
const pressMenuKey = (element: Element) => fireEvent.contextMenu(element, { button: 0 })

describe.each([
  ['DataTable', false],
  ['DataGrid', true],
])('DataTableContextMenu around a %s', (_name, grid) => {
  // A row of the table takes focus, and a cell of the grid.
  const focusable = () => (grid ? getCell('Office Chair', 2) : getRow('Office Chair'))

  it('opens with the row and column below the pointer', async () => {
    const { user } = render(<Products grid={grid} />)
    expect(rightClick(getCell('Wireless Mouse', 2))).toBe(false)
    await user.click(await screen.findByRole('menuitem', { name: 'Open Wireless Mouse' }))
    expect(choose).toHaveBeenCalledWith('Wireless Mouse', 'price')
  })

  it('opens from the keyboard, and gives focus back', async () => {
    const { user } = render(<Products grid={grid} />)
    act(() => focusable().focus())
    expect(pressMenuKey(focusable())).toBe(false)
    const item = await screen.findByRole('menuitem', { name: 'Open Office Chair' })
    expect(screen.getByRole('menu')).toHaveAccessibleName('Actions')
    await waitFor(() => expect(item).toHaveFocus())
    await user.keyboard('{Enter}')
    expect(choose).toHaveBeenCalledWith('Office Chair', grid ? 'price' : undefined)
    await waitFor(() => expect(focusable()).toHaveFocus())

    pressMenuKey(focusable())
    await screen.findByRole('menuitem', { name: 'Open Office Chair' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(focusable()).toHaveFocus())
  })

  it('follows a row that an item moves', async () => {
    const { user } = render(<Products grid={grid} />)
    act(() => focusable().focus())
    pressMenuKey(focusable())
    await user.click(await screen.findByRole('menuitem', { name: 'Pin' }))
    expect(table.getTopRows()).toHaveLength(1)
    await waitFor(() => expect(focusable()).toHaveFocus())
  })

  it('leaves the menu of the browser where there are no items', () => {
    render(<Products grid={grid} />)
    expect(rightClick(getCell('Monitor', 0))).toBe(true)
    expect(rightClick(screen.getByText('Price'))).toBe(true)
    expect(rightClick(screen.getAllByRole('textbox')[0])).toBe(true)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})

it('makes rows focusable only inside a context menu', () => {
  const { unmount } = render(<Products grid={false} />)
  expect(getRow('Monitor')).toHaveAttribute('tabindex', '0')
  unmount()
  function Plain() {
    return <DataTable table={useDataTable({ features, columns, data: products })} />
  }
  render(<Plain />)
  expect(document.querySelector('tbody tr')).not.toHaveAttribute('tabindex')
})
