'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { booleanFilter } from '@/registry/components/shadcntable/filters/boolean-filter'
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
  columnHelper.accessor('isAdmin', {
    header: ({ column }) => <DataTableColumnFilter column={column} />,
    meta: { label: 'Admin', filter: booleanFilter() },
  }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <>
      <DataTable table={table} />
    </>
  )
}
