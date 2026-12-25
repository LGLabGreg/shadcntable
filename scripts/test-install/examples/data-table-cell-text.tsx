'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { getCellText, isFormula } from '@/registry/components/shadcntable/lib/cell-text'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; born: Date }

const people: Person[] = [
  { name: '=Ada', age: 36, born: new Date(2000, 0, 1) },
  { name: 'Grace', age: 85, born: new Date(2001, 5, 9) },
]

const features = dataTableFeatures()
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('born', {
    header: 'Born',
    cell: ({ cell }) => getCellText(cell),
  }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })
  const formulas = people.filter(({ name }) => isFormula(name))

  return (
    <>
      <p>{formulas.length} name could run as a formula.</p>
      <DataTable table={table} />
    </>
  )
}
