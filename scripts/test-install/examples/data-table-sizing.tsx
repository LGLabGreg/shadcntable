'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableResizeHandle } from '@/registry/components/shadcntable/data-table-sizing'
import { sizing } from '@/registry/components/shadcntable/features/sizing'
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

const features = dataTableFeatures(sizing)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: ({ column }) => (
      <>
        Name
        <DataTableResizeHandle column={column} />
      </>
    ),
    size: 200,
  }),
  columnHelper.accessor('age', { header: 'Age', size: 100 }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return <DataTable table={table} stickyHeader='table' className='max-h-96' />
}
