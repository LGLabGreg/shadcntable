'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFilterBar } from '@/registry/components/shadcntable/data-table-filter-bar'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; isAdmin: boolean }

const people: Person[] = [
  { name: 'Ada', age: 36, isAdmin: true },
  { name: 'Grace', age: 85, isAdmin: false },
]

const features = dataTableFeatures(filtering)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', filter: textFilter() },
  }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <>
      <DataTableFilterBar table={table} />
      <DataTable table={table} />
    </>
  )
}
