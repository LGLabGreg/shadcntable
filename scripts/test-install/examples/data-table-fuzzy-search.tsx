'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableSearch } from '@/registry/components/shadcntable/data-table-search'
import { fuzzySearch } from '@/registry/components/shadcntable/features/fuzzy-search'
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

const features = dataTableFeatures(fuzzySearch)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([columnHelper.accessor('name', { header: 'Name' })])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <>
      <DataTableSearch table={table} />
      <DataTable table={table} />
    </>
  )
}
