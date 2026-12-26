import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { type Product, getRenderedNames, products } from './harness'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableColumnFilter,
  DataTableFilterInput,
} from '@/registry/components/shadcntable/data-table-column-filter'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import { DataTableFilterReset } from '@/registry/components/shadcntable/data-table-filter-reset'
import { DataTableLocaleProvider } from '@/registry/components/shadcntable/data-table-locale-provider'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { DataTableSearch } from '@/registry/components/shadcntable/data-table-search'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { DataTableToolbar } from '@/registry/components/shadcntable/data-table-toolbar'
import { DataTableViewOptions } from '@/registry/components/shadcntable/data-table-visibility'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { pagination } from '@/registry/components/shadcntable/features/pagination'
import { search } from '@/registry/components/shadcntable/features/search'
import { selection } from '@/registry/components/shadcntable/features/selection'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import { visibility } from '@/registry/components/shadcntable/features/visibility'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import {
  createLocaleSection,
  tableLocale,
  useLocale,
} from '@/registry/components/shadcntable/lib/locale'
import {
  type UseDataTableOptions,
  useDataTable,
} from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

const NameCell = ({ getValue }: { getValue: () => string }) => (
  <span data-testid='name'>{getValue()}</span>
)

describe('base table', () => {
  const features = dataTableFeatures()
  const helper = createDataTableColumnHelper<typeof features, Product>()
  const columns = helper.columns([
    helper.accessor('name', {
      header: ({ column }) => <DataTableColumnHeader column={column} />,
      cell: NameCell,
      meta: { label: 'Name' },
    }),
  ])

  function BaseTable({ data = products }: { data?: Product[] }) {
    const table = useDataTable({ features, columns, data })
    return (
      <>
        <DataTableToolbar aria-label='Tools'>Tools</DataTableToolbar>
        <DataTable table={table} />
      </>
    )
  }

  it('renders every row without any feature', () => {
    render(<BaseTable />)

    expect(getRenderedNames()).toHaveLength(products.length)
    expect(screen.getByRole('columnheader', { name: 'Name' })).not.toHaveAttribute(
      'aria-sort',
    )
    expect(screen.getAllByRole('row')[1]).not.toHaveAttribute('data-state')
    expect(screen.getByText('Tools')).toBeInTheDocument()
  })

  it('shows the header title as text when there are no menu items', () => {
    render(<BaseTable />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows the empty state', () => {
    render(<BaseTable data={[]} />)
    expect(screen.getByRole('cell', { name: 'No results.' })).toBeInTheDocument()
  })
})

describe('sorting without the header menu', () => {
  const features = dataTableFeatures(sorting)
  const helper = createDataTableColumnHelper<typeof features, Product>()
  const columns = helper.columns([
    helper.accessor('name', {
      header: ({ column }) => <DataTableSortHeader column={column} />,
      cell: NameCell,
      meta: { label: 'Name' },
    }),
    helper.accessor('price', {
      header: ({ column }) => <DataTableSortHeader column={column} />,
      enableSorting: false,
      meta: { label: 'Price' },
    }),
  ])

  function SortedTable() {
    const table = useDataTable({ features, columns, data: products })
    return <DataTable table={table} />
  }

  it('sorts with the keyboard and tells screen readers', async () => {
    const { user } = render(<SortedTable />)
    const header = screen.getByRole('columnheader', { name: 'Name' })

    await user.tab()
    await user.keyboard('{Enter}')
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    expect(getRenderedNames()).toEqual(products.map(({ name }) => name).toSorted())

    await user.keyboard('{Enter}')
    expect(header).toHaveAttribute('aria-sort', 'descending')

    await user.keyboard('{Enter}')
    expect(header).not.toHaveAttribute('aria-sort')
    expect(getRenderedNames()).toEqual(products.map(({ name }) => name))
  })

  it('shows plain text for a column that cannot sort', () => {
    render(<SortedTable />)
    expect(screen.queryByRole('button', { name: 'Price' })).not.toBeInTheDocument()
    expect(screen.getByText('Price')).toBeInTheDocument()
  })
})

describe('search without column filters', () => {
  const features = dataTableFeatures(search)
  const helper = createDataTableColumnHelper<typeof features, Product>()
  const columns = helper.columns([helper.accessor('name', { cell: NameCell })])

  function SearchTable() {
    const table = useDataTable({ features, columns, data: products })
    return (
      <>
        <DataTableSearch table={table} />
        <DataTable table={table} />
      </>
    )
  }

  it('filters rows', async () => {
    const { user } = render(<SearchTable />)
    await user.type(screen.getByRole('searchbox'), 'DESK')
    expect(getRenderedNames()).toEqual(['Standing Desk'])
  })
})

describe('column filters without search', () => {
  const features = dataTableFeatures(filtering)
  const helper = createDataTableColumnHelper<typeof features, Product>()
  const columns = helper.columns([
    helper.accessor('name', {
      header: ({ column }) => <DataTableColumnFilter column={column} />,
      cell: NameCell,
      meta: { label: 'Name', filter: textFilter({ debounceMs: 0 }) },
    }),
    helper.accessor('price', {
      header: ({ column }) => <DataTableColumnFilter column={column} />,
    }),
  ])

  function FilterTable() {
    const table = useDataTable({ features, columns, data: products })
    const name = table.getColumn('name')
    return (
      <>
        {name && <DataTableFilterInput column={name} />}
        <DataTableFilterReset table={table} />
        <DataTable table={table} />
      </>
    )
  }

  it('filters from an input outside the header and resets', async () => {
    const { user } = render(<FilterTable />)

    await user.type(screen.getByRole('textbox'), 'chair')
    expect(getRenderedNames()).toEqual(['Office Chair'])

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(getRenderedNames()).toHaveLength(products.length)
  })

  it('renders no filter button for a column without a filter', () => {
    render(<FilterTable />)
    expect(screen.getAllByRole('button', { name: /^Filter/ })).toHaveLength(1)
  })
})

describe('pagination and the selected count', () => {
  const paged = dataTableFeatures(pagination)
  const pagedHelper = createDataTableColumnHelper<typeof paged, Product>()
  const pagedColumns = pagedHelper.columns([
    pagedHelper.accessor('name', { cell: NameCell }),
  ])

  const both = dataTableFeatures(pagination, selection)
  const bothHelper = createDataTableColumnHelper<typeof both, Product>()
  const nameColumn = bothHelper.accessor('name', { cell: NameCell })
  const plainColumns = bothHelper.columns([nameColumn])
  const selectColumns = bothHelper.columns([
    createSelectionColumn<typeof both, Product>(),
    nameColumn,
  ])

  function PagedTable() {
    const table = useDataTable({ features: paged, columns: pagedColumns, data: products })
    return (
      <>
        <DataTable table={table} />
        <DataTablePagination table={table} showSelectedCount />
      </>
    )
  }

  function SelectTable({ columns = selectColumns, count }: SelectTableProps) {
    const table = useDataTable({ features: both, columns, data: products })
    return (
      <>
        <DataTable table={table} />
        <DataTablePagination table={table} showSelectedCount={count} />
      </>
    )
  }
  interface SelectTableProps {
    columns?: UseDataTableOptions<typeof both, Product>['columns']
    count?: boolean
  }

  it('has no count without the selection feature', () => {
    render(<PagedTable />)
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument()
    expect(screen.queryByText(/selected/)).not.toBeInTheDocument()
  })

  it('counts selected rows when the table has the selection column', async () => {
    const { user } = render(<SelectTable />)
    await user.click(screen.getAllByRole('checkbox', { name: 'Select row' })[1])
    expect(screen.getByText('1 of 5 row(s) selected.')).toBeInTheDocument()
  })

  it('can be turned on and off', () => {
    const { rerender } = render(<SelectTable columns={plainColumns} />)
    expect(screen.queryByText(/selected/)).not.toBeInTheDocument()

    rerender(<SelectTable columns={plainColumns} count />)
    expect(screen.getByText('0 of 5 row(s) selected.')).toBeInTheDocument()

    rerender(<SelectTable count={false} />)
    expect(screen.queryByText(/selected/)).not.toBeInTheDocument()
  })
})

describe('visibility alone', () => {
  const features = dataTableFeatures(visibility)
  const helper = createDataTableColumnHelper<typeof features, Product>()
  const columns = helper.columns([
    helper.accessor('name', { header: 'Name', cell: NameCell }),
    helper.accessor('price', { header: 'Price' }),
  ])

  function VisibilityTable({ data = products }: { data?: Product[] }) {
    const table = useDataTable({ features, columns, data })
    return (
      <>
        <DataTableViewOptions table={table} />
        <DataTable table={table} />
      </>
    )
  }

  it('hides header and cells', async () => {
    const { user } = render(<VisibilityTable data={[]} />)
    await user.click(screen.getByRole('button', { name: 'View' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'price' }))
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('columnheader', { name: 'Price' })).not.toBeInTheDocument()
    expect(screen.getByRole('cell')).toHaveAttribute('colspan', '1')
  })
})

describe('locale sections', () => {
  const greeting = createLocaleSection('greeting', {
    hello: 'Hello',
    bye: (name: string) => `Bye ${name}`,
  })

  function Greeting() {
    const locale = useLocale(greeting)
    const { noResults } = useLocale(tableLocale)
    return <p>{[locale.hello, locale.bye('Ada'), noResults].join(' / ')}</p>
  }

  it('uses the defaults without a provider', () => {
    render(<Greeting />)
    expect(screen.getByText('Hello / Bye Ada / No results.')).toBeInTheDocument()
  })

  it('overrides only the given strings', () => {
    render(
      <DataTableLocaleProvider sections={[greeting.with({ hello: 'Bonjour' })]}>
        <Greeting />
      </DataTableLocaleProvider>,
    )
    expect(screen.getByText('Bonjour / Bye Ada / No results.')).toBeInTheDocument()
  })

  it('combines nested providers', () => {
    render(
      <DataTableLocaleProvider
        sections={[
          greeting.with({ hello: 'Bonjour', bye: () => 'Salut' }),
          tableLocale.with({ noResults: 'Rien' }),
        ]}
      >
        <DataTableLocaleProvider sections={[greeting.with({ hello: 'Hola' })]}>
          <Greeting />
        </DataTableLocaleProvider>
      </DataTableLocaleProvider>,
    )
    expect(screen.getByText('Hola / Salut / Rien')).toBeInTheDocument()
  })
})
