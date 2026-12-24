'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableLocaleProvider } from '@/registry/components/shadcntable/data-table-locale-provider'
import { DataTableToolbar } from '@/registry/components/shadcntable/data-table-toolbar'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { tableLocale } from '@/registry/components/shadcntable/lib/locale'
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
  columnHelper.accessor('age', { header: 'Age', meta: { label: 'Age' } }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <>
      <DataTableToolbar>People</DataTableToolbar>
      <DataTableLocaleProvider sections={[tableLocale.with({ noResults: 'Nobody' })]}>
        <DataTable table={table} />
      </DataTableLocaleProvider>
    </>
  )
}
