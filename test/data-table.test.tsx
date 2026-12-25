import type { PaginationState, RowSelectionState } from '@tanstack/react-table'
import { screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { type Product, TestTable, getRenderedNames, products } from './harness'

import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import type { FullFeatures } from '@/registry/components/shadcntable/features/full'
import { paginationLocale } from '@/registry/components/shadcntable/features/pagination'
import { searchLocale } from '@/registry/components/shadcntable/features/search'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import { render } from '@/vitest.utils'

const columnHelper = createDataTableColumnHelper<FullFeatures, Product>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => <span data-testid='name'>{getValue()}</span>,
    meta: { label: 'Name' },
  }),
  columnHelper.accessor('category', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Category' },
  }),
  columnHelper.accessor('price', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Price' },
  }),
])

const selectableColumns = columnHelper.columns([
  createSelectionColumn<FullFeatures, Product>(),
  ...columns,
])

const manyProducts: Product[] = Array.from({ length: 25 }, (_, index) => ({
  ...products[index % products.length],
  id: String(index),
  name: `Product ${index + 1}`,
}))

function bodyRows() {
  return within(
    document.querySelector<HTMLElement>('[data-slot="table-body"]')!,
  ).getAllByRole('row')
}

describe('DataTable rendering', () => {
  it('renders headers and rows', () => {
    render(<TestTable columns={columns} data={products} />)

    expect(screen.getByRole('button', { name: 'Name' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Category' })).toBeInTheDocument()
    expect(getRenderedNames()).toEqual(products.map((product) => product.name))
  })

  it('renders the default empty state', () => {
    render(<TestTable columns={columns} data={[]} />)
    expect(screen.getByText('No results.')).toBeInTheDocument()
  })

  it('renders a custom empty state', () => {
    render(
      <TestTable
        columns={columns}
        data={[]}
        tableProps={{ emptyState: <p>Nothing here</p> }}
      />,
    )
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })

  it('renders skeleton rows while loading', () => {
    render(
      <TestTable
        columns={columns}
        data={products}
        tableProps={{ isLoading: true, skeletonRowCount: 3 }}
      />,
    )
    expect(getRenderedNames()).toEqual([])
    expect(bodyRows()).toHaveLength(3)
  })

  it('overlays a spinner on the current rows while fetching', () => {
    render(
      <TestTable columns={columns} data={products} tableProps={{ isFetching: true }} />,
    )
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(getRenderedNames()).toHaveLength(products.length)
  })

  it('shows skeletons rather than the spinner when loading and fetching', () => {
    render(
      <TestTable
        columns={columns}
        data={products}
        tableProps={{ isLoading: true, isFetching: true }}
      />,
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('DataTable row clicks', () => {
  it('calls onRowClick with the row', async () => {
    const onRowClick = vi.fn()
    const { user } = render(
      <TestTable columns={columns} data={products} tableProps={{ onRowClick }} />,
    )

    await user.click(screen.getByText('Office Chair'))

    expect(onRowClick).toHaveBeenCalledOnce()
    expect(onRowClick.mock.calls[0][0].original).toBe(products[2])
  })

  it('supports Enter on a focused row', async () => {
    const onRowClick = vi.fn()
    const { user } = render(
      <TestTable columns={columns} data={products} tableProps={{ onRowClick }} />,
    )

    bodyRows()[0].focus()
    await user.keyboard('{Enter}')

    expect(onRowClick).toHaveBeenCalledOnce()
  })

  it('leaves out groups, which are no row of the data', async () => {
    const onRowClick = vi.fn()
    const { user } = render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{ grouping: ['category'], expanded: true }}
        tableProps={{ onRowClick }}
      />,
    )
    const [group, first] = bodyRows()
    expect(group).not.toHaveAttribute('tabindex')
    expect(group).not.toHaveClass('cursor-pointer')
    await user.click(within(group).getByText('Electronics'))
    expect(onRowClick).not.toHaveBeenCalled()

    expect(first).toHaveAttribute('tabindex', '0')
    await user.click(within(first).getByText('Laptop Pro'))
    expect(onRowClick.mock.calls[0][0].original).toBe(products[0])
  })

  it('ignores clicks on interactive elements inside the row', async () => {
    const onRowClick = vi.fn()
    const { user } = render(
      <TestTable
        columns={selectableColumns}
        data={products}
        tableProps={{ onRowClick }}
      />,
    )

    await user.click(screen.getAllByRole('checkbox', { name: 'Select row' })[0])

    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('ignores clicks inside a popup opened from a row', async () => {
    const onRowClick = vi.fn()
    const { user } = render(
      <TestTable
        columns={[
          {
            id: 'details',
            cell: () => (
              <Popover>
                <PopoverTrigger>Details</PopoverTrigger>
                <PopoverContent>In stock</PopoverContent>
              </Popover>
            ),
          },
        ]}
        data={products}
        tableProps={{ onRowClick }}
      />,
    )

    await user.click(screen.getAllByRole('button', { name: 'Details' })[0])
    await user.click(screen.getByText('In stock'))
    await user.keyboard('{Enter}')

    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('still reports row clicks when the table itself is inside a popup', async () => {
    const onRowClick = vi.fn()
    const { user } = render(
      <div popover='manual'>
        <TestTable columns={columns} data={products} tableProps={{ onRowClick }} />
      </div>,
    )

    await user.click(screen.getByText('Laptop Pro'))

    expect(onRowClick).toHaveBeenCalledOnce()
  })
})

describe('DataTable pagination', () => {
  it('shows the first page and the page count', () => {
    render(<TestTable columns={columns} data={manyProducts} />)

    expect(getRenderedNames()).toHaveLength(10)
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
  })

  it('navigates between pages', async () => {
    const { user } = render(<TestTable columns={columns} data={manyProducts} />)

    await user.click(screen.getByRole('button', { name: 'Go to next page' }))
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
    expect(getRenderedNames()[0]).toBe('Product 11')

    await user.click(screen.getByRole('button', { name: 'Go to last page' }))
    expect(screen.getByText('Page 3 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to next page' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Go to previous page' }))
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Go to first page' }))
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to previous page' })).toBeDisabled()
  })

  it('changes the page size', async () => {
    const { user } = render(<TestTable columns={columns} data={manyProducts} />)

    await user.click(screen.getByRole('combobox', { name: 'Rows per page' }))
    await user.click(screen.getByRole('option', { name: '20' }))

    expect(getRenderedNames()).toHaveLength(20)
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
  })

  it('respects the initial page size', () => {
    render(
      <TestTable
        columns={columns}
        data={manyProducts}
        initialState={{ pagination: { pageIndex: 0, pageSize: 5 } }}
      />,
    )
    expect(getRenderedNames()).toHaveLength(5)
  })

  it('supports server-side pagination with controlled state', async () => {
    const onPaginationChange = vi.fn()

    function ServerTable() {
      const [pagination, setPagination] = useState<PaginationState>({
        pageIndex: 0,
        pageSize: 10,
      })
      return (
        <TestTable
          columns={columns}
          data={manyProducts.slice(0, 10)}
          manualPagination
          rowCount={95}
          state={{ pagination }}
          onPaginationChange={(updater) => {
            setPagination(updater)
            onPaginationChange(updater)
          }}
        />
      )
    }

    const { user } = render(<ServerTable />)
    expect(screen.getByText('Page 1 of 10')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Go to next page' }))

    expect(screen.getByText('Page 2 of 10')).toBeInTheDocument()
    expect(onPaginationChange).toHaveBeenCalledOnce()
    // Manual mode renders the data as given, without slicing it.
    expect(getRenderedNames()).toHaveLength(10)
  })
})

describe('DataTable row selection', () => {
  it('selects a single row', async () => {
    const { user } = render(<TestTable columns={selectableColumns} data={products} />)

    await user.click(screen.getAllByRole('checkbox', { name: 'Select row' })[0])

    expect(bodyRows()[0]).toHaveAttribute('data-state', 'selected')
    expect(screen.getByText('1 of 5 row(s) selected.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Select all' })).toBePartiallyChecked()
  })

  it('selects every row on the page from the header', async () => {
    const { user } = render(<TestTable columns={selectableColumns} data={products} />)

    await user.click(screen.getByRole('checkbox', { name: 'Select all' }))

    expect(screen.getByText('5 of 5 row(s) selected.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Select all' })).toBeChecked()
  })

  it('disables rows that cannot be selected', () => {
    render(
      <TestTable
        columns={selectableColumns}
        data={products}
        enableRowSelection={(row) => row.original.status === 'active'}
      />,
    )

    const checkboxes = screen.getAllByRole('checkbox', { name: 'Select row' })
    expect(
      checkboxes.filter((checkbox) => checkbox.hasAttribute('disabled')),
    ).toHaveLength(2)
  })

  it('hides the selected count without a selection column', () => {
    render(<TestTable columns={columns} data={products} />)
    expect(screen.queryByText(/row\(s\) selected/)).not.toBeInTheDocument()
  })
})

describe('DataTable selected count', () => {
  it('counts the rows of other pages of a server', () => {
    render(
      <TestTable
        columns={selectableColumns}
        data={products}
        getRowId={({ id }) => id}
        manualPagination
        rowCount={11}
        state={{ rowSelection: { '1': true, '2': true, '9': true } }}
      />,
    )
    expect(screen.getByText('3 of 11 row(s) selected.')).toBeInTheDocument()
  })

  it('counts only the loaded rows when nobody knows the total', () => {
    render(
      <TestTable
        columns={selectableColumns}
        data={products}
        getRowId={({ id }) => id}
        manualPagination
        pageCount={-1}
        state={{ rowSelection: { '1': true, '9': true } }}
      />,
    )
    expect(screen.getByText('1 of 5 row(s) selected.')).toBeInTheDocument()
  })

  it.each<[string, RowSelectionState, string]>([
    ['a child', { '2': true }, '1 of 5'],
    ['a parent with its children', { '1': true, '2': true, '3': true }, '3 of 5'],
  ])('counts every row of a tree: %s', (_name, rowSelection, count) => {
    const [parent, ...others] = products
    render(
      <TestTable
        columns={selectableColumns}
        data={[parent, ...others.slice(2)]}
        getRowId={({ id }) => id}
        getSubRows={(row) => (row === parent ? others.slice(0, 2) : undefined)}
        state={{ rowSelection }}
      />,
    )
    expect(screen.getByText(`${count} row(s) selected.`)).toBeInTheDocument()
  })

  it('counts the rows in a group, and not the group', async () => {
    const { user } = render(
      <TestTable
        columns={selectableColumns}
        data={products}
        initialState={{ grouping: ['category'] }}
      />,
    )
    // Electronics has three products.
    await user.click(screen.getAllByRole('checkbox', { name: 'Select row' })[0])
    expect(screen.getByText('3 of 5 row(s) selected.')).toBeInTheDocument()
  })
})

describe('DataTable sorting', () => {
  it('sorts from the column header menu', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    await user.click(screen.getByRole('button', { name: 'Price' }))
    await user.click(screen.getByRole('menuitem', { name: 'Sort ascending' }))
    expect(getRenderedNames()).toEqual([
      'Wireless Mouse',
      'Office Chair',
      'Monitor',
      'Standing Desk',
      'Laptop Pro',
    ])

    await user.click(screen.getByRole('button', { name: 'Price' }))
    await user.click(screen.getByRole('menuitem', { name: 'Sort descending' }))
    expect(getRenderedNames()[0]).toBe('Laptop Pro')

    await user.click(screen.getByRole('button', { name: 'Price' }))
    await user.click(screen.getByRole('menuitem', { name: 'Clear sorting' }))
    expect(getRenderedNames()).toEqual(products.map((product) => product.name))
  })

  it('renders a plain title for columns that cannot sort, group, pin, hide or filter', () => {
    const staticColumns = columnHelper.columns([
      columnHelper.accessor('name', {
        header: ({ column }) => <DataTableFullHeader column={column} title='Name' />,
        enableSorting: false,
        enableHiding: false,
        enablePinning: false,
        enableGrouping: false,
      }),
    ])
    render(<TestTable columns={staticColumns} data={products} />)

    expect(screen.getByText('Name')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Name' })).not.toBeInTheDocument()
  })
})

describe('DataTable column visibility', () => {
  it('hides a column from its header menu', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    await user.click(screen.getByRole('button', { name: 'Category' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hide column' }))

    expect(screen.queryByRole('button', { name: 'Category' })).not.toBeInTheDocument()
  })

  it.each([
    ['Category', 'Price'],
    // The last column has none after it.
    ['Price', 'Category'],
  ])('moves focus to the closest header when %s is hidden', async (name, next) => {
    const { user } = render(<TestTable columns={columns} data={products} />)
    await user.click(screen.getByRole('button', { name }))
    await user.click(screen.getByRole('menuitem', { name: 'Hide column' }))
    expect(screen.getByRole('button', { name: next })).toHaveFocus()
  })

  it('moves focus to the table when no other header has a button', async () => {
    const { user } = render(
      <TestTable
        columns={columnHelper.columns([
          columnHelper.accessor('name', { header: 'Name' }),
          columns[2],
        ])}
        data={products}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Price' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hide column' }))
    expect(document.querySelector('[data-slot=data-table]')).toHaveFocus()
  })

  it('shows a column without data again', async () => {
    const { user } = render(
      <TestTable
        columns={[
          ...columns,
          columnHelper.display({
            id: 'actions',
            header: ({ column }) => <DataTableFullHeader column={column} />,
            cell: 'Edit',
            meta: { label: 'Actions' },
          }),
        ]}
        data={products}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Actions' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hide column' }))
    expect(screen.queryByText('Edit')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'View' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Actions' }))
    expect(screen.getAllByText('Edit')).toHaveLength(products.length)
  })

  it('toggles columns from the view options menu', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    await user.click(screen.getByRole('button', { name: 'View' }))
    const option = screen.getByRole('menuitemcheckbox', { name: 'Category' })
    expect(option).toBeChecked()

    await user.click(option)
    expect(screen.queryByRole('button', { name: 'Category' })).not.toBeInTheDocument()

    // The menu stays open, so the column can be toggled straight back on.
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Category' }))
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Category' })).toBeInTheDocument()
  })

  it('does not list the selection column in view options', async () => {
    const { user } = render(<TestTable columns={selectableColumns} data={products} />)

    await user.click(screen.getByRole('button', { name: 'View' }))

    expect(screen.getAllByRole('menuitemcheckbox')).toHaveLength(3)
  })
})

describe('DataTable global search', () => {
  it('filters rows and resets', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    await user.type(screen.getByRole('searchbox', { name: 'Search...' }), 'furn')
    expect(getRenderedNames()).toEqual(['Office Chair', 'Standing Desk'])

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(getRenderedNames()).toHaveLength(products.length)
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })

  it('shows the empty state when nothing matches', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    await user.type(screen.getByRole('searchbox'), 'zzz')

    expect(screen.getByText('No results.')).toBeInTheDocument()
  })
})

describe('DataTable locale', () => {
  it('merges overrides with the default strings', async () => {
    const { user } = render(
      <TestTable
        columns={selectableColumns}
        data={manyProducts}
        localeSections={[
          searchLocale.with({ placeholder: 'Rechercher...' }),
          paginationLocale.with({ pageOf: (page, count) => `Page ${page} sur ${count}` }),
        ]}
      />,
    )

    expect(screen.getByPlaceholderText('Rechercher...')).toBeInTheDocument()
    expect(screen.getByText('Page 1 sur 3')).toBeInTheDocument()
    // Strings that were not overridden keep their defaults.
    expect(screen.getByRole('button', { name: 'Go to next page' })).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText('No results.')).toBeInTheDocument()
  })
})
