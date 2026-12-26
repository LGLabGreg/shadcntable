'use client'

import { Button } from '@/components/ui/button'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableBulkActions } from '@/registry/components/shadcntable/data-table-bulk-actions'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { selection } from '@/registry/components/shadcntable/features/selection'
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

const features = dataTableFeatures(selection)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  createSelectionColumn<typeof features, Person>(),
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('age', { header: 'Age' }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <>
      <DataTable table={table} />
      <DataTableBulkActions table={table}>
        <Button size='sm'>Archive</Button>
      </DataTableBulkActions>
    </>
  )
}
