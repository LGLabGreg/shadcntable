import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type Product, TestTable, getRenderedNames, products } from './harness'

import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import type { FullFeatures } from '@/registry/components/shadcntable/features/full'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import {
  type FilterComponentProps,
  defineFilter,
} from '@/registry/components/shadcntable/lib/filter'
import { render } from '@/vitest.utils'

interface PremiumToggleProps extends FilterComponentProps<boolean> {
  text: string
}

const columnHelper = createDataTableColumnHelper<FullFeatures, Product>()

const nameColumn = columnHelper.accessor('name', {
  header: ({ column }) => <DataTableFullHeader column={column} />,
  cell: ({ getValue }) => <span data-testid='name'>{getValue()}</span>,
  meta: { label: 'Name', filter: textFilter({ debounceMs: 0 }) },
})

const columns = columnHelper.columns([
  nameColumn,
  columnHelper.accessor('category', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: {
      label: 'Category',
      filter: selectFilter({
        title: 'Category',
        options: [
          { label: 'Electronics', value: 'Electronics' },
          { label: 'Furniture', value: 'Furniture' },
        ],
      }),
    },
  }),
  columnHelper.accessor('status', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: {
      label: 'Status',
      filter: multiSelectFilter({
        options: [
          { label: 'Active', value: 'active' },
          { label: 'Inactive', value: 'inactive' },
          { label: 'Pending', value: 'pending' },
        ],
      }),
    },
  }),
  columnHelper.accessor('price', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Price', filter: numberRangeFilter() },
  }),
  columnHelper.accessor('createdAt', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => getValue().toDateString(),
    meta: { label: 'Created', filter: dateRangeFilter() },
  }),
])

async function openFilter(user: ReturnType<typeof render>['user'], title: string) {
  await user.click(screen.getByRole('button', { name: `Filter ${title}` }))
  return screen.getByRole('dialog')
}

describe('text filter', () => {
  it('filters case-insensitively and clears', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    const popover = await openFilter(user, 'Name')
    await user.type(within(popover).getByRole('textbox'), 'DESK')
    expect(getRenderedNames()).toEqual(['Standing Desk'])
    expect(
      screen.getByRole('button', { name: 'Filter Name', hidden: true }),
    ).toHaveAttribute('data-active', 'true')

    await user.click(within(popover).getByRole('button', { name: 'Clear filter' }))
    expect(getRenderedNames()).toHaveLength(products.length)
    expect(within(popover).getByRole('textbox')).toHaveValue('')
  })

  it('debounces typing', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const debouncedColumns = columnHelper.columns([
      columnHelper.accessor('name', {
        header: ({ column }) => <DataTableFullHeader column={column} />,
        cell: ({ getValue }) => <span data-testid='name'>{getValue()}</span>,
        meta: { label: 'Name', filter: textFilter({ debounceMs: 500 }) },
      }),
    ])
    const { user } = render(<TestTable columns={debouncedColumns} data={products} />, {
      userOptions: { advanceTimers: vi.advanceTimersByTime },
    })

    const popover = await openFilter(user, 'Name')
    await user.type(within(popover).getByRole('textbox'), 'mouse')
    expect(getRenderedNames()).toHaveLength(products.length)

    await act(async () => {
      vi.advanceTimersByTime(500)
    })
    expect(getRenderedNames()).toEqual(['Wireless Mouse'])
  })
})

describe('select filter', () => {
  it('keeps rows equal to the chosen option', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    const popover = await openFilter(user, 'Category')
    expect(within(popover).getByText('Category')).toBeInTheDocument()
    await user.click(within(popover).getByRole('combobox'))
    await user.click(screen.getByRole('option', { name: /^Furniture ?2$/ }))

    expect(getRenderedNames()).toEqual(['Office Chair', 'Standing Desk'])
  })
})

describe('multi-select filter', () => {
  it('keeps rows matching any selected option and toggles options off', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    const popover = await openFilter(user, 'Status')
    await user.click(within(popover).getByRole('option', { name: /^Inactive ?1$/ }))
    await user.click(within(popover).getByRole('option', { name: /^Pending ?1$/ }))
    expect(getRenderedNames()).toEqual(['Office Chair', 'Standing Desk'])
    expect(within(popover).getByRole('option', { name: /^Inactive ?1$/ })).toBeChecked()
    expect(within(popover).getByRole('option', { name: /^Active ?3$/ })).not.toBeChecked()

    await user.click(within(popover).getByRole('option', { name: /^Inactive ?1$/ }))
    expect(getRenderedNames()).toEqual(['Standing Desk'])

    await user.click(within(popover).getByRole('option', { name: /^Pending ?1$/ }))
    expect(getRenderedNames()).toHaveLength(products.length)
  })

  it('matches array cell values that contain a selected option', () => {
    type Tagged = { name: string; tags: string[] }
    const helper = createDataTableColumnHelper<FullFeatures, Tagged>()
    const taggedColumns = helper.columns([
      helper.accessor('name', {
        cell: ({ getValue }) => <span data-testid='name'>{getValue()}</span>,
      }),
      helper.accessor('tags', {
        meta: { filter: multiSelectFilter({ options: [] }) },
      }),
    ])

    render(
      <TestTable
        columns={taggedColumns}
        data={[
          { name: 'Laptop Pro', tags: ['sale', 'new'] },
          { name: 'Monitor', tags: ['new'] },
          { name: 'Office Chair', tags: [] },
        ]}
        initialState={{ columnFilters: [{ id: 'tags', value: ['sale'] }] }}
      />,
    )

    expect(getRenderedNames()).toEqual(['Laptop Pro'])
  })
})

describe('number range filter', () => {
  it('filters by min, max and both', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    const popover = await openFilter(user, 'Price')
    const min = within(popover).getByRole('spinbutton', { name: 'Min Price' })
    const max = within(popover).getByRole('spinbutton', { name: 'Max Price' })

    await user.type(min, '400')
    await waitFor(() =>
      expect(getRenderedNames()).toEqual(['Laptop Pro', 'Standing Desk', 'Monitor']),
    )

    await user.type(max, '600')
    await waitFor(() => expect(getRenderedNames()).toEqual(['Standing Desk', 'Monitor']))

    await user.clear(min)
    await waitFor(() =>
      expect(getRenderedNames()).toEqual([
        'Wireless Mouse',
        'Office Chair',
        'Standing Desk',
        'Monitor',
      ]),
    )

    await user.clear(max)
    await waitFor(() => expect(getRenderedNames()).toHaveLength(products.length))
  })

  it.each(['1.05', '0.05', '-0.5', '10.50'])('keeps %s as it is typed', async (typed) => {
    const { user } = render(<TestTable columns={columns} data={products} />)
    const popover = await openFilter(user, 'Price')
    for (const name of ['Min Price', 'Max Price']) {
      const input = within(popover).getByRole('spinbutton', { name })
      await user.type(input, typed)
      expect(input).toHaveDisplayValue(typed)
    }
  })
})

describe('date range filter', () => {
  describe('west of UTC', () => {
    beforeEach(() => void vi.stubEnv('TZ', 'America/New_York'))
    afterEach(() => void vi.unstubAllEnvs())

    it.each([
      ['between', ['2024-05-01']],
      ['before', ['2024-04-30']],
      ['after', ['2024-05-02']],
    ])('reads a date without a time as a day here: %s', (rule, expected) => {
      const day = new Date(2024, 4, 1)
      expect(day.getTimezoneOffset()).toBe(240)
      const helper = createDataTableColumnHelper<FullFeatures, { at: string }>()
      const dayColumns = helper.columns([
        helper.accessor('at', {
          cell: ({ getValue }) => <span data-testid='name'>{getValue()}</span>,
          meta: { filter: dateRangeFilter() },
        }),
      ])
      render(
        <TestTable
          columns={dayColumns}
          data={[{ at: '2024-04-30' }, { at: '2024-05-01' }, { at: '2024-05-02' }]}
          initialState={{
            columnFilters: [{ id: 'at', value: { rule, value: { from: day, to: day } } }],
          }}
        />,
      )
      expect(getRenderedNames()).toEqual(expected)
    })
  })

  it('puts a range that is the wrong way around in order', () => {
    const value = { from: new Date(2024, 2, 10), to: new Date(2024, 1, 20) }
    render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{ columnFilters: [{ id: 'createdAt', value }] }}
      />,
    )
    expect(getRenderedNames()).toEqual(['Wireless Mouse', 'Office Chair'])
    expect(dateRangeFilter().toRequest?.(value, 'between')).toEqual({
      from: new Date(2024, 1, 20),
      to: new Date(2024, 2, 10, 23, 59, 59, 999),
    })
  })

  it('includes whole days at both ends of the range', () => {
    render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{
          columnFilters: [
            {
              id: 'createdAt',
              value: { from: new Date(2024, 1, 20), to: new Date(2024, 2, 10) },
            },
          ],
        }}
      />,
    )

    // Wireless Mouse was created at 18:30 on the first day of the range.
    expect(getRenderedNames()).toEqual(['Wireless Mouse', 'Office Chair'])
  })

  it('treats a missing end as open', () => {
    render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{
          columnFilters: [{ id: 'createdAt', value: { from: new Date(2024, 3, 1) } }],
        }}
      />,
    )

    expect(getRenderedNames()).toEqual(['Standing Desk', 'Monitor'])
  })

  it('offers years far enough back for a date of birth', async () => {
    const { user } = render(<TestTable columns={columns} data={products} />)

    const popover = await openFilter(user, 'Created')
    const years = within(within(popover).getByRole('combobox', { name: 'Year' }))
    const currentYear = new Date().getFullYear()
    expect(years.getByRole('option', { name: String(currentYear - 80) })).toBeEnabled()
    expect(years.getByRole('option', { name: String(currentYear + 5) })).toBeEnabled()
  })

  it('accepts timestamps and date strings as cell values', () => {
    type Event = { name: string; at: number | string | null }
    const helper = createDataTableColumnHelper<FullFeatures, Event>()
    const eventColumns = helper.columns([
      helper.accessor('name', {
        cell: ({ getValue }) => <span data-testid='name'>{getValue()}</span>,
      }),
      helper.accessor('at', { meta: { filter: dateRangeFilter() } }),
    ])

    render(
      <TestTable
        columns={eventColumns}
        data={[
          { name: 'Laptop Pro', at: new Date(2024, 5, 3).getTime() },
          { name: 'Monitor', at: '2024-06-04T12:00:00' },
          { name: 'Office Chair', at: '2024-07-01T12:00:00' },
          { name: 'Standing Desk', at: null },
        ]}
        initialState={{
          columnFilters: [
            {
              id: 'at',
              value: { from: new Date(2024, 5, 1), to: new Date(2024, 5, 30) },
            },
          ],
        }}
      />,
    )

    expect(getRenderedNames()).toEqual(['Laptop Pro', 'Monitor'])
  })

  it('treats a missing start as open', () => {
    render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{
          columnFilters: [{ id: 'createdAt', value: { to: new Date(2024, 1, 20) } }],
        }}
      />,
    )

    expect(getRenderedNames()).toEqual(['Laptop Pro', 'Wireless Mouse'])
  })

  it('picks a range with the calendar', async () => {
    const { user } = render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{
          columnFilters: [{ id: 'createdAt', value: { from: new Date(2024, 2, 1) } }],
        }}
      />,
    )

    const popover = await openFilter(user, 'Created')
    // The calendar opens on the month of the current range start.
    await user.click(within(popover).getByRole('gridcell', { name: /March 12, 2024/ }))

    expect(getRenderedNames()).toEqual(['Office Chair'])

    // With both ends set, the next two days picked start a new range.
    await user.click(within(popover).getByRole('gridcell', { name: /March 20, 2024/ }))
    await user.click(within(popover).getByRole('gridcell', { name: /April 5, 2024/ }))

    expect(getRenderedNames()).toEqual(['Standing Desk'])
  })
})

describe('custom filter', () => {
  function PremiumToggle({ value, onChange, text }: PremiumToggleProps) {
    return (
      <button type='button' onClick={() => onChange(value ? undefined : true)}>
        {text}
      </button>
    )
  }
  const premiumFilter = () =>
    defineFilter(
      {
        variant: 'premium',
        component: PremiumToggle,
        filterFn: (row, columnId, premiumOnly: boolean) =>
          !premiumOnly || row.getValue<number>(columnId) > 500,
      },
      { text: 'Premium only' },
    )

  it('renders the component and filters with its filterFn', async () => {
    const customColumns = columnHelper.columns([
      nameColumn,
      columnHelper.accessor('price', {
        header: ({ column }) => <DataTableFullHeader column={column} />,
        meta: { label: 'Price', filter: premiumFilter() },
      }),
    ])
    const { user } = render(<TestTable columns={customColumns} data={products} />)

    const popover = await openFilter(user, 'Price')
    await user.click(within(popover).getByRole('button', { name: 'Premium only' }))

    expect(getRenderedNames()).toEqual(['Laptop Pro', 'Standing Desk'])
  })
})

describe('combined filters', () => {
  it('applies every active filter', () => {
    render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{
          columnFilters: [
            { id: 'category', value: 'Electronics' },
            { id: 'price', value: [100, undefined] },
          ],
        }}
      />,
    )
    expect(getRenderedNames()).toEqual(['Laptop Pro', 'Monitor'])
  })

  it('resets column filters from the toolbar', async () => {
    const { user } = render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{ columnFilters: [{ id: 'category', value: 'Furniture' }] }}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Reset' }))

    expect(getRenderedNames()).toHaveLength(products.length)
    expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'View' })).toHaveFocus()
  })

  it('keeps focus in the popover after its filter is cleared', async () => {
    const { user } = render(
      <TestTable
        columns={columns}
        data={products}
        initialState={{ columnFilters: [{ id: 'price', value: [100, undefined] }] }}
      />,
    )
    const popover = await openFilter(user, 'Price')
    await user.click(within(popover).getByRole('button', { name: 'Clear filter' }))
    expect(getRenderedNames()).toHaveLength(products.length)
    expect(popover).toHaveFocus()
  })
})

describe('filter-only column header', () => {
  it('shows the column id as a plain title with the filter button', async () => {
    const filterOnlyColumns = columnHelper.columns([
      columnHelper.accessor('name', {
        header: ({ column }) => <DataTableFullHeader column={column} />,
        cell: ({ getValue }) => <span data-testid='name'>{getValue()}</span>,
        enableSorting: false,
        enableHiding: false,
        enablePinning: false,
        enableGrouping: false,
        meta: {
          filter: textFilter({ description: 'Matches part of the name', debounceMs: 0 }),
        },
      }),
    ])
    const { user } = render(<TestTable columns={filterOnlyColumns} data={products} />)

    expect(screen.queryByRole('button', { name: 'name' })).not.toBeInTheDocument()
    expect(screen.getByText('name')).toBeInTheDocument()

    const popover = await openFilter(user, 'name')
    expect(within(popover).getByText('Matches part of the name')).toBeInTheDocument()
  })
})
