'use client'

import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { Suspense } from 'react'

import { type Person, demoPeople } from '@/lib/demo-people'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableExport } from '@/registry/components/shadcntable/data-table-export'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { DataTableViews } from '@/registry/components/shadcntable/data-table-views'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { excelFormat } from '@/registry/components/shadcntable/lib/excel'
import { csvFormat } from '@/registry/components/shadcntable/lib/export'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import { useColumnMemory } from '@/registry/components/shadcntable/use-column-memory'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { useTableUrlState } from '@/registry/components/shadcntable/use-table-url-state'

const helper = createDataTableColumnHelper<FullFeatures, Person>()
const formatDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' })
const formatMoney = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const statuses = ['relationship', 'complicated', 'single'].map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}))

const columns = helper.columns([
  helper.accessor('firstName', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Name' },
    size: 150,
  }),
  helper.accessor('status', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => statuses.find(({ value }) => value === getValue())?.label,
    meta: { label: 'Status', filter: multiSelectFilter({ options: statuses }) },
    size: 160,
  }),
  helper.accessor('salary', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => formatMoney.format(getValue()),
    meta: { label: 'Salary', filter: numberRangeFilter() },
    size: 150,
  }),
  helper.accessor('dob', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => formatDate.format(getValue()),
    meta: { label: 'Born', filter: dateRangeFilter() },
    size: 160,
  }),
])

const options = {
  features: fullFeatures,
  columns,
  data: demoPeople,
  getRowId: (person: Person) => person.email,
  initialState: { pagination: { pageIndex: 0, pageSize: 5 } },
}

function Links() {
  const url = useTableUrlState({ columns, initialState: { pageSize: 5 } })
  const table = useDataTable({ ...options, ...url })

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} />
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </div>
  )
}

export function LinksDemo() {
  return (
    <Suspense fallback={<div className='h-88' />}>
      <NuqsAdapter>
        <Links />
      </NuqsAdapter>
    </Suspense>
  )
}

export function ViewsDemo() {
  const table = useDataTable(options)

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table}>
        <DataTableViews table={table} storage='demo' />
      </DataTableFullToolbar>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </div>
  )
}

export function ColumnMemoryDemo() {
  const table = useDataTable(options)
  useColumnMemory(table, 'demo')

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} showSearch={false} />
      <DataTable table={table} />
    </div>
  )
}

const formats = [csvFormat, excelFormat]

export function ExportDemo() {
  const table = useDataTable(options)

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table}>
        <DataTableExport table={table} fileName='people' formats={formats} />
      </DataTableFullToolbar>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </div>
  )
}
