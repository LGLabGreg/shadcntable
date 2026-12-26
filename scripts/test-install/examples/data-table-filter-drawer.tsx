'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFilterDrawer } from '@/registry/components/shadcntable/data-table-filter-drawer'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number }

const people: Person[] = [
  { name: 'Ada', age: 36 },
  { name: 'Grace', age: 85 },
]

const features = dataTableFeatures(filtering)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', filter: textFilter() },
  }),
  columnHelper.accessor('age', { header: 'Age' }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <>
      <DataTableFilterDrawer table={table} />
      <DataTable table={table} />
    </>
  )
}
