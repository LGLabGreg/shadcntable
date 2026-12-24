'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { spanning } from '@/registry/components/shadcntable/features/spanning'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; born: Date }

const people: Person[] = [
  { name: 'Ada', age: 36, born: new Date(2000, 0, 1) },
  { name: 'Grace', age: 36, born: new Date(2001, 5, 9) },
]

const features = dataTableFeatures(spanning)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('age', { header: 'Age', spanRows: true }),
])

export function Example() {
  const table = useDataTable({
    features,
    columns,
    data: people,
    getRowId: (person) => person.name,
  })

  return <DataTable table={table} />
}
