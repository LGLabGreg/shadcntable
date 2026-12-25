import { act, screen, waitFor } from '@testing-library/react'
import { useLayoutEffect, useState } from 'react'
import { describe, expect, it } from 'vitest'

import { type Product, products } from './harness'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableBulkActions } from '@/registry/components/shadcntable/data-table-bulk-actions'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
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
const columns = helper.columns([
  createSelectionColumn<FullFeatures, Product>(),
  helper.accessor('name', { header: 'Name' }),
])
let table: DataTableInstance<FullFeatures, Product>

function Products(options: Partial<UseDataTableOptions<FullFeatures, Product>>) {
  'use no memo'
  const [data, setData] = useState(products)
  const instance = useDataTable({
    features: fullFeatures,
    columns,
    data,
    getRowId: ({ id }) => id,
    ...options,
  })
  useLayoutEffect(() => {
    table = instance
  }, [instance])
  const remove = () => {
    setData((all) => all.filter(({ id }) => !instance.state.rowSelection[id]))
    instance.resetRowSelection(true)
  }
  return (
    <>
      <DataTable table={instance} />
      <DataTableBulkActions table={instance}>
        <button type='button' onClick={remove}>
          Delete
        </button>
      </DataTableBulkActions>
    </>
  )
}

const bar = () => screen.queryByRole('group', { name: 'Selected rows' })
const heard = (message: string) =>
  waitFor(() =>
    expect(
      [...document.querySelectorAll('[aria-live]')].map(({ textContent }) => textContent),
    ).toContain(message),
  )

describe('DataTableBulkActions', () => {
  it('shows, counts and announces the selected rows', async () => {
    const { user } = render(<Products />)
    expect(bar()).toBeNull()
    const boxes = screen.getAllByRole('checkbox', { name: 'Select row' })
    await user.click(boxes[1])
    expect(bar()).toHaveTextContent('1 row selected')
    await heard('1 row selected')
    await user.click(boxes[2])
    expect(bar()).toHaveTextContent('2 rows selected')
    await heard('2 rows selected')
    act(() => table.resetRowSelection(true))
    expect(bar()).toBeNull()
    await heard('Selection cleared')
  })

  it('gives focus back to the checkbox after its button', async () => {
    const { user } = render(<Products />)
    const box = screen.getAllByRole('checkbox', { name: 'Select row' })[4]
    await user.click(box)
    await user.tab()
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(bar()).toBeNull()
    expect(box).toHaveFocus()
  })

  it('moves focus to the table when the row is gone', async () => {
    const { user } = render(<Products />)
    await user.click(screen.getAllByRole('checkbox', { name: 'Select row' })[4])
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.queryByText('Monitor')).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot=data-table]')).toHaveFocus()
  })

  it('leaves focus alone when it is elsewhere', async () => {
    const { user } = render(<Products />)
    const [box] = screen.getAllByRole('checkbox', { name: 'Select row' })
    await user.click(box)
    act(() => table.resetRowSelection(true))
    expect(box).toHaveFocus()
  })

  it('counts rows on other pages of a server', () => {
    render(
      <Products
        manualPagination
        rowCount={5000}
        initialState={{ rowSelection: { 1: true, 900: true, 1800: true } }}
      />,
    )
    expect(bar()).toHaveTextContent('3 rows selected')
  })

  it('leaves out rows that a filter hides', () => {
    render(<Products initialState={{ rowSelection: { 1: true, 2: true } }} />)
    expect(bar()).toHaveTextContent('2 rows selected')
    act(() => table.setGlobalFilter('Laptop'))
    expect(bar()).toHaveTextContent('1 row selected')
  })
})
