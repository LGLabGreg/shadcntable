'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; born: Date }

const people: Person[] = [
  { name: 'Ada', age: 36, born: new Date(2000, 0, 1) },
  { name: 'Grace', age: 85, born: new Date(2001, 5, 9) },
]

const columnHelper = createDataTableColumnHelper<typeof fullFeatures, Person>()

const columns = columnHelper.columns([
  createSelectionColumn<typeof fullFeatures, Person>(),
  columnHelper.accessor('name', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Name', filter: textFilter() },
  }),
])

export function Example() {
  const table = useDataTable({ features: fullFeatures, columns, data: people })

  return (
    <>
      <DataTableFullToolbar table={table} />
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </>
  )
}
