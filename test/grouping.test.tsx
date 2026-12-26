import { act, screen, waitFor, within } from '@testing-library/react'
import { type ReactNode, useLayoutEffect, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type Product, products } from './harness'

import { DataGrid, valueCell } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableExpandCell,
  createExpandColumn,
} from '@/registry/components/shadcntable/data-table-expanding'
import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import { createRowOrderColumn } from '@/registry/components/shadcntable/data-table-row-order'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableTotals } from '@/registry/components/shadcntable/data-table-totals'
import { expanding } from '@/registry/components/shadcntable/features/expanding'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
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

interface Item extends Product {
  parts?: Item[]
}

const helper = createDataTableColumnHelper<FullFeatures, Item>()
let table: DataTableInstance<FullFeatures, Item>

const columns = helper.columns([
  createSelectionColumn<FullFeatures, Item>(),
  helper.accessor('category', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Category' />,
  }),
  helper.accessor('status', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Status' />,
  }),
  helper.accessor('name', { header: 'Name', cell: ({ getValue }) => getValue() }),
  helper.accessor('price', {
    header: 'Price',
    aggregationFn: ['sum', 'mean'],
    footer: ({ column }) => (
      <>
        <DataTableTotals column={column} />
        <p>
          <DataTableTotals column={column} rows='all' format={(value) => `$${value}`} />
        </p>
      </>
    ),
  }),
])

const treeColumns = helper.columns([
  helper.accessor('name', {
    header: 'Name',
    cell: ({ row, getValue }) => (
      <DataTableExpandCell row={row}>{getValue()}</DataTableExpandCell>
    ),
  }),
  helper.accessor('price', { header: 'Price' }),
])

const [laptop, mouse, chair, desk, monitor] = products
const tree: Item[] = [
  { ...laptop, parts: [{ ...mouse, parts: [monitor] }, chair] },
  { ...desk },
]

type Options = Partial<UseDataTableOptions<FullFeatures, Item>> & {
  grid: boolean
  virtual?: boolean
  renderDetail?: () => ReactNode
}

function Table({ grid, virtual, renderDetail, ...options }: Options) {
  'use no memo'
  const instance = useDataTable<FullFeatures, Item>({
    features: fullFeatures,
    columns,
    data: products,
    getRowId: ({ id }) => id,
    ...options,
  })
  useLayoutEffect(() => {
    table = instance
  }, [instance])
  const props = { table: instance, renderDetail }
  return grid ? (
    <DataGrid {...props} virtual={virtual} aria-label='Products' />
  ) : (
    <DataTable {...props} aria-label='Products' />
  )
}

const texts = (grid = true) =>
  screen
    .getAllByRole('row')
    .map((row) =>
      within(row)
        .queryAllByRole(grid ? 'gridcell' : 'cell')
        .map(({ textContent }) => textContent)
        .filter(Boolean)
        .join(' | '),
    )
    .filter(Boolean)
const announced = () =>
  [...document.querySelectorAll('[aria-live]')].map((node) => node.textContent).join('')

beforeEach(() => {
  document.querySelectorAll('[aria-live]').forEach((node) => (node.textContent = ''))
})

const canExpand = () => true
const getParts = ({ parts }: Item) => parts
const byCategory = { grouping: ['category'] }

describe.each([
  ['DataTable', false],
  ['DataGrid', true],
])('groups and trees in %s', (_name, grid) => {
  it('groups by several columns, with several totals of a column', async () => {
    const { user } = render(<Table grid={grid} />)
    for (const name of ['Category', 'Status']) {
      await user.click(screen.getByRole('button', { name }))
      await user.click(screen.getByRole('menuitem', { name: 'Group by this column' }))
    }
    await waitFor(() => expect(announced()).toContain('Grouped by category, then status'))
    const totals = 'Sum 2,695, Average 539Sum $2695, Average $539'
    expect(texts(grid)).toEqual([
      'Electronics 3 rows | Sum 1,797, Average 599',
      'Furniture 2 rows | Sum 898, Average 449',
      totals,
    ])

    await user.click(
      screen.getByRole('button', { name: 'Expand row Electronics 3 rows' }),
    )
    await user.click(screen.getByRole('button', { name: 'Expand row active 3 rows' }))
    expect(texts(grid).slice(0, 6)).toEqual([
      'Electronics 3 rows | Sum 1,797, Average 599',
      'active 3 rows | Sum 1,797, Average 599',
      'Laptop Pro | 1299',
      'Wireless Mouse | 49',
      'Monitor | 449',
      'Furniture 2 rows | Sum 898, Average 449',
    ])
  })

  it('says what it is grouped by when the app holds the grouping', async () => {
    function Controlled() {
      const [grouping, setGrouping] = useState<string[]>([])
      return <Table grid={grid} state={{ grouping }} onGroupingChange={setGrouping} />
    }
    const { user } = render(<Controlled />)
    await user.click(screen.getByRole('button', { name: 'Category' }))
    await user.click(screen.getByRole('menuitem', { name: 'Group by this column' }))
    await waitFor(() => expect(announced()).toBe('Grouped by category'))
    await user.click(screen.getByRole('button', { name: 'Category' }))
    await user.click(screen.getByRole('menuitem', { name: 'Ungroup' }))
    await waitFor(() => expect(announced()).toBe('Grouping cleared'))
  })

  it('totals the filtered rows or all of them, and keeps groups open', () => {
    render(
      <Table grid={grid} initialState={{ ...byCategory, expanded: { '1': true } }} />,
    )
    act(() => table.getRow('category:Electronics').toggleExpanded())
    act(() => table.setGlobalFilter('m'))
    expect(texts(grid)).toEqual([
      'Electronics 2 rows | Sum 498, Average 249',
      // The best match for "m" first.
      'active | Monitor | 449',
      'active | Wireless Mouse | 49',
      'Sum 498, Average 249Sum $2695, Average $539',
    ])
  })

  it('selects the rows of a group', async () => {
    const { user } = render(<Table grid={grid} initialState={byCategory} />)
    const group = () => screen.getAllByRole('checkbox', { name: 'Select row' })[0]
    await user.click(group())
    expect(group()).toBeChecked()
    expect(table.getSelectedRowModel().rows.map(({ id }) => id)).toEqual(['1', '2', '5'])
    act(() => table.getRow('2').toggleSelected(false, { deselectParents: true }))
    expect(group()).toBePartiallyChecked()
  })

  it('opens a panel below a row', async () => {
    const { user } = render(
      <Table
        grid={grid}
        columns={[createExpandColumn<FullFeatures, Item>(), ...columns]}
        getRowCanExpand={canExpand}
        renderDetail={() => <button type='button'>Edit</button>}
      />,
    )
    const button = screen.getAllByRole('button', { name: 'Expand row' })[1]
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveFocus()
    const panel = screen.getByRole('button', { name: 'Edit' }).closest('tr, [role=row]')!
    expect(panel.previousElementSibling).toHaveTextContent('Wireless Mouse')
    expect(panel.children).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Expand all rows' }))
    expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(5)
    await user.click(screen.getByRole('button', { name: 'Collapse all rows' }))
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })

  it('shows nested data as a tree, sorted and filtered inside each parent', async () => {
    const { user } = render(
      <Table
        grid={grid}
        columns={treeColumns}
        data={tree}
        getSubRows={getParts}
        filterFromLeafRows
      />,
    )
    expect(texts(grid)).toEqual(['Laptop Pro | 1299', 'Standing Desk | 599'])
    await user.click(screen.getByRole('button', { name: 'Expand row Laptop Pro' }))
    await user.click(screen.getByRole('button', { name: 'Expand row Wireless Mouse' }))
    expect(texts(grid)).toEqual([
      'Laptop Pro | 1299',
      'Wireless Mouse | 49',
      'Monitor | 449',
      'Office Chair | 299',
      'Standing Desk | 599',
    ])
    act(() => table.setSorting([{ id: 'price', desc: true }]))
    expect(texts(grid)[1]).toBe('Office Chair | 299')
    act(() => table.setGlobalFilter('monitor'))
    expect(texts(grid)).toEqual([
      'Laptop Pro | 1299',
      'Wireless Mouse | 49',
      'Monitor | 449',
    ])
  })

  it('counts open rows into the page, unless told not to', () => {
    const paging = {
      columns: treeColumns,
      data: tree,
      getSubRows: getParts,
      initialState: { expanded: true, pagination: { pageIndex: 0, pageSize: 2 } },
    } as const
    const { rerender } = render(<Table grid={grid} {...paging} />)
    expect(texts(grid)).toHaveLength(2)
    rerender(<Table grid={grid} {...paging} paginateExpandedRows={false} />)
    expect(texts(grid)).toHaveLength(5)
  })

  it('goes to the last page when the open one is gone', () => {
    const pagination = { pageIndex: 0, pageSize: 2 }
    render(<Table grid={grid} initialState={{ ...byCategory, pagination }} />)
    act(() => table.toggleAllRowsExpanded(true))
    act(() => table.lastPage())
    expect(table.state.pagination.pageIndex).toBe(3)
    act(() => table.resetExpanded(true))
    expect(table.state.pagination.pageIndex).toBe(0)
    // Two groups and the footer.
    expect(texts(grid)).toHaveLength(3)
  })

  it('does not move rows by hand while they are grouped', () => {
    const order = createRowOrderColumn<FullFeatures, Item>({ onOrderChange: () => {} })
    render(<Table grid={grid} columns={[order, ...columns]} initialState={byCategory} />)
    act(() => table.toggleAllRowsExpanded(true))
    const handles = screen.getAllByRole('button', { name: 'Move row' })
    expect(handles).toHaveLength(5)
    handles.forEach((handle) => expect(handle).toBeDisabled())
  })
})

describe('DataGrid as a tree', () => {
  const treeProps = { grid: true, columns: treeColumns, data: tree, getSubRows: getParts }
  const active = () => document.activeElement?.closest('[role=row]')

  it('says where each row is', () => {
    render(
      <Table
        {...treeProps}
        initialState={{ expanded: true }}
        getRowCanExpand={canExpand}
        renderDetail={() => 'Details'}
      />,
    )
    expect(screen.getByRole('treegrid')).toHaveAttribute('aria-rowcount', '9')
    const places = screen
      .getAllByRole('row')
      .map((row) =>
        ['rowindex', 'level', 'posinset', 'setsize', 'expanded']
          .map((name) => row.getAttribute(`aria-${name}`))
          .join(' '),
      )
    expect(places).toEqual([
      '1    ',
      '2 1 1 2 true',
      '3 2 1 2 true',
      '4 3 1 1 true',
      '5 4 1 1 ',
      '6 2 2 2 true',
      '7 3 1 1 ',
      '8 1 2 2 true',
      '9 2 1 1 ',
    ])
  })

  it('stays a grid with panels only, and adds nothing to plain rows', () => {
    render(<Table grid data={products} />)
    expect(screen.getByRole('grid')).toBeInTheDocument()
    expect(screen.getAllByRole('row')[1]).not.toHaveAttribute('aria-level')
    // The header, five rows and the footer.
    expect(screen.getByRole('grid')).toHaveAttribute('aria-rowcount', '7')
  })

  it('opens and closes a row from its cell, and stays on it', async () => {
    const { user } = render(<Table {...treeProps} />)
    await user.tab()
    await user.keyboard('{Enter}')
    expect(active()).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{ArrowDown}')
    expect(active()).toHaveTextContent('Wireless Mouse')
    await user.keyboard('{ArrowUp}{Enter}')
    expect(active()).toHaveTextContent('Laptop Pro')
    expect(active()).toHaveAttribute('aria-expanded', 'false')
    expect(announced()).toBe('')
  })

  it('reaches a panel and the footer with the arrow keys', async () => {
    const { user } = render(
      <Table
        grid
        columns={[createExpandColumn<FullFeatures, Item>(), ...columns]}
        getRowCanExpand={canExpand}
        initialState={{ expanded: { '1': true } }}
        renderDetail={() => (
          <>
            <button type='button'>Edit</button>
            <button type='button'>Delete</button>
          </>
        )}
      />,
    )
    const name = screen.getByRole('gridcell', { name: 'Laptop Pro' })
    act(() => name.focus())
    await user.keyboard('{ArrowDown}')
    const panel = document.activeElement
    expect(panel).toHaveAttribute('aria-colspan', '6')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(panel).toHaveFocus()
    // Back in the column it came from.
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toHaveTextContent('Wireless Mouse')
    await user.keyboard('{Control>}{End}{/Control}')
    expect(document.activeElement).toHaveTextContent('Sum 2,695')
  })

  it('redraws a cell that turns into a group', () => {
    const marked = helper.columns([
      helper.accessor('category', { cell: valueCell(({ getValue }) => getValue()) }),
      helper.accessor('name', { cell: valueCell(({ getValue }) => getValue()) }),
    ])
    render(<Table grid columns={marked} />)
    act(() => table.setGrouping(['category']))
    expect(texts()).toEqual(['Electronics 3 rows', 'Furniture 2 rows'])
    act(() => table.setGlobalFilter('m'))
    expect(texts()).toEqual(['Electronics 2 rows'])
  })

  // https://github.com/TanStack/table/issues/4929
  it('does not loop with groups and virtual rows, even with new data on every render', () => {
    const many = Array.from({ length: 10_000 }, (_, index) => ({
      ...products[index % products.length],
      id: `${index}`,
    }))
    const drawn = vi.fn<() => void>()
    const errors = vi.spyOn(console, 'error')

    function Unstable({ filter = '' }) {
      'use no memo'
      drawn()
      return (
        <Table
          grid
          data={many.filter(({ name }) => name.includes(filter))}
          columns={[...columns]}
          initialState={{
            grouping: ['category', 'status'],
            expanded: { 'category:Electronics': true },
            pagination: { pageIndex: 0, pageSize: 20_000 },
          }}
        />
      )
    }
    const { rerender } = render(<Unstable />)
    act(() => table.toggleAllRowsExpanded(true))
    const treegrid = screen.getByRole('treegrid')
    // The header, 2 categories, 3 statuses, the rows and the footer.
    expect(treegrid).toHaveAttribute('aria-rowcount', '10007')
    expect(screen.getAllByRole('row').length).toBeLessThan(40)
    act(() => table.setGrouping(['status']))
    expect(treegrid).toHaveAttribute('aria-rowcount', '10005')
    rerender(<Unstable filter='Monitor' />)
    expect(treegrid).toHaveAttribute('aria-rowcount', '2003')
    expect(drawn).toHaveBeenCalledTimes(2)
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })
})

it('needs no more than the expanding feature', async () => {
  const features = dataTableFeatures(expanding)
  const small = createDataTableColumnHelper<typeof features, Product>()
  const smallColumns = small.columns([
    createExpandColumn<typeof features, Product>(),
    small.accessor('name', { header: 'Name' }),
  ])
  function Small() {
    'use no memo'
    const instance = useDataTable({
      features,
      data: products,
      columns: smallColumns,
      getRowCanExpand: canExpand,
    })
    return (
      <DataTable table={instance} renderDetail={(row) => `About ${row.original.id}`} />
    )
  }
  const { user } = render(<Small />)
  await user.click(screen.getAllByRole('button', { name: 'Expand row' })[0])
  expect(screen.getByText('About 1')).toBeInTheDocument()
})
