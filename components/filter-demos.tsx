'use client'

import type { CellData } from '@tanstack/react-table'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import { DataTableFilterBar } from '@/registry/components/shadcntable/data-table-filter-bar'
import { DataTableSearch } from '@/registry/components/shadcntable/data-table-search'
import { faceting } from '@/registry/components/shadcntable/features/faceting'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { fuzzySearch } from '@/registry/components/shadcntable/features/fuzzy-search'
import { booleanFilter } from '@/registry/components/shadcntable/filters/boolean-filter'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableColumn } from '@/registry/components/shadcntable/lib/types'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

interface Order {
  id: string
  customer: string
  city: string
  status: string
  total: number
  date: Date
  isPaid: boolean
}

const orders: Order[] = [
  ['Ada Lovelace', 'Lisbon', 'Shipped', 129, '2026-01-08', true],
  ['Grace Hopper', 'Oslo', 'Pending', 49, '2026-01-15', false],
  ['Alan Turing', 'Nairobi', 'Shipped', 310, '2026-02-02', true],
  ['Margaret Hamilton', 'Lisbon', 'Cancelled', 75, '2026-02-11', false],
  ['Katherine Johnson', 'Osaka', 'Shipped', 540, '2026-03-04', true],
  ['Donald Knuth', 'Oslo', 'Pending', 99, '2026-03-21', true],
].map(([customer, city, status, total, date, isPaid], index) => ({
  id: `ORD-${index + 1}`,
  customer: String(customer),
  city: String(city),
  status: String(status),
  total: Number(total),
  date: new Date(`${date}T12:00:00`),
  isPaid: isPaid === true,
}))
const getRowId = (order: Order) => order.id

const features = dataTableFeatures(filtering, faceting)
const helper = createDataTableColumnHelper<typeof features, Order>()

function FilterHeader<TValue extends CellData>({
  column,
}: {
  column: DataTableColumn<typeof features, Order, TValue>
}) {
  return (
    <DataTableColumnHeader
      column={column}
      actions={<DataTableColumnFilter column={column} />}
    />
  )
}

const createColumns = (header?: typeof FilterHeader) =>
  helper.columns([
    helper.accessor('customer', {
      header: header ?? 'Customer',
      meta: { label: 'Customer', filter: textFilter() },
    }),
    helper.accessor('city', {
      header: header ?? 'City',
      meta: { label: 'City', filter: multiSelectFilter() },
    }),
    helper.accessor('status', {
      header: header ?? 'Status',
      meta: { label: 'Status', filter: selectFilter({ placeholder: 'Any status' }) },
    }),
    helper.accessor('total', {
      header: header ?? 'Total',
      meta: { label: 'Total', filter: numberRangeFilter() },
    }),
    helper.accessor('date', {
      header: header ?? 'Date',
      cell: ({ getValue }) =>
        getValue().toLocaleDateString('en', { dateStyle: 'medium' }),
      meta: { label: 'Date', filter: dateRangeFilter() },
    }),
    helper.accessor('isPaid', {
      header: header ?? 'Paid',
      cell: ({ getValue }) => (getValue() ? 'Yes' : 'No'),
      meta: { label: 'Paid', filter: booleanFilter() },
    }),
  ])

const headerColumns = createColumns(FilterHeader)
const plainColumns = createColumns()

export function FiltersDemo() {
  const table = useDataTable({ features, columns: headerColumns, data: orders, getRowId })

  return <DataTable table={table} />
}

export function FilterCountsDemo() {
  const table = useDataTable({
    features,
    columns: headerColumns,
    data: orders,
    getRowId,
    initialState: { columnFilters: [{ id: 'isPaid', value: true }] },
  })

  return <DataTable table={table} />
}

export function FilterBarDemo() {
  const table = useDataTable({
    features,
    columns: plainColumns,
    data: orders,
    getRowId,
    initialState: {
      columnFilters: [
        { id: 'status', value: { rule: 'isNot', value: 'Cancelled' } },
        { id: 'total', value: [50, undefined] },
      ],
    },
  })

  return (
    <div className='space-y-4'>
      <DataTableFilterBar table={table} />
      <DataTable table={table} />
    </div>
  )
}

const searchFeatures = dataTableFeatures(fuzzySearch)
const searchHelper = createDataTableColumnHelper<typeof searchFeatures, Order>()

const searchColumns = searchHelper.columns([
  searchHelper.accessor('customer', { header: 'Customer' }),
  searchHelper.accessor('city', { header: 'City' }),
  searchHelper.accessor('status', { header: 'Status' }),
])

export function FuzzySearchDemo() {
  const table = useDataTable({
    features: searchFeatures,
    columns: searchColumns,
    data: orders,
    getRowId,
    initialState: { globalFilter: 'lisbno' },
  })

  return (
    <div className='space-y-4'>
      <DataTableSearch table={table} />
      <DataTable table={table} />
    </div>
  )
}
