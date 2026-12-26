'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableExport } from '@/registry/components/shadcntable/data-table-export'
import { excelFormat } from '@/registry/components/shadcntable/lib/excel'
import { csvFormat } from '@/registry/components/shadcntable/lib/export'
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

const features = dataTableFeatures()
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('age', { header: 'Age' }),
  columnHelper.accessor('born', {
    header: 'Born',
    cell: ({ getValue }) => getValue().toLocaleDateString('en-US'),
  }),
])

const formats = [csvFormat, excelFormat]

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <>
      <DataTableExport table={table} fileName='people' formats={formats} />
      <DataTable table={table} />
    </>
  )
}
