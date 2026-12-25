'use client'

import { columnVisibilityFeature } from '@tanstack/react-table'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useColumnMemory } from '@/registry/components/shadcntable/use-column-memory'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; born: Date }

const people: Person[] = [
  { name: 'Ada', age: 36, born: new Date(2000, 0, 1) },
  { name: 'Grace', age: 85, born: new Date(2001, 5, 9) },
]

const features = dataTableFeatures({ columnVisibilityFeature })
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('age', { header: 'Age' }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })
  useColumnMemory(table, 'people')

  return (
    <>
      <button type='button' onClick={() => table.getColumn('age')?.toggleVisibility()}>
        Show or hide the age
      </button>
      <DataTable table={table} />
    </>
  )
}
