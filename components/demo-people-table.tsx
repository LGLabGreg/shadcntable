'use client'

import { type Person, demoPeople } from '@/lib/demo-people'

import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'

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

export const peopleColumns = helper.columns([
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

/** The table that the examples of links, views, column memory and export share. */
export const peopleOptions = {
  features: fullFeatures,
  columns: peopleColumns,
  data: demoPeople,
  getRowId: (person: Person) => person.email,
  initialState: { pagination: { pageIndex: 0, pageSize: 5 } },
}
