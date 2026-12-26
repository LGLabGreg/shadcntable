'use client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { cellSelectionGrid } from '@/registry/components/shadcntable/grid/cell-selection'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; born: Date }

const people: Person[] = [
  { name: 'Ada', age: 36, born: new Date(2000, 0, 1) },
  { name: 'Grace', age: 85, born: new Date(2001, 5, 9) },
]

const features = dataTableFeatures(cellSelection)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('age', { header: 'Age' }),
  columnHelper.accessor('born', {
    header: 'Born',
    cell: ({ getValue }) => getValue().toLocaleDateString('en-US'),
    meta: { exportValue: (born: Date) => born.getFullYear() },
  }),
])

export function Example() {
  const table = useDataTable({
    features,
    columns,
    data: people,
    getRowId: (person) => person.name,
  })

  return <DataGrid table={table} grid={cellSelectionGrid} aria-label='People' />
}
