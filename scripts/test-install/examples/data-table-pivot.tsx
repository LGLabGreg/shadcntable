'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTablePivotPanel } from '@/registry/components/shadcntable/data-table-pivot'
import { expanding } from '@/registry/components/shadcntable/features/expanding'
import { pivot } from '@/registry/components/shadcntable/features/pivot'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { usePivotTable } from '@/registry/components/shadcntable/use-pivot-table'

type Person = { name: string; city: string; age: number; born: Date }

const people: Person[] = [
  { name: 'Ada', city: 'London', age: 36, born: new Date(2000, 0, 1) },
  { name: 'Grace', city: 'New York', age: 85, born: new Date(2001, 5, 9) },
]

const features = dataTableFeatures(pivot)
const resultFeatures = dataTableFeatures(expanding)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('city', { header: 'City' }),
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('age', { header: 'Age' }),
  columnHelper.accessor((person) => person.born.getFullYear(), {
    id: 'year',
    header: 'Year',
  }),
])

export function Example() {
  const source = useDataTable({
    features,
    columns,
    data: people,
    initialState: {
      pivot: {
        rows: ['city', 'name'],
        columns: ['year'],
        values: [{ field: 'age', fn: 'mean' }],
      },
    },
  })
  const table = usePivotTable(source, { features: resultFeatures })

  return (
    <>
      <DataTablePivotPanel table={source} />
      <DataTable table={table} />
    </>
  )
}
