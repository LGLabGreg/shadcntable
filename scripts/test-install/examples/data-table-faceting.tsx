'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import { faceting } from '@/registry/components/shadcntable/features/faceting'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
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

const features = dataTableFeatures(filtering, faceting)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: ({ column }) => <DataTableColumnFilter column={column} />,
    meta: { label: 'Name' },
  }),
])

export function Example() {
  const table = useDataTable({
    features,
    columns,
    data: people,
    meta: { facets: { age: { min: 36, max: 85 } } },
  })

  return (
    <>
      <DataTable table={table} />
    </>
  )
}
