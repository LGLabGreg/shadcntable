'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableCards } from '@/registry/components/shadcntable/data-table-cards'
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

const features = dataTableFeatures()
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('age', { header: 'Age' }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <DataTableCards table={table} aria-label='People'>
      <DataTable table={table} />
    </DataTableCards>
  )
}
