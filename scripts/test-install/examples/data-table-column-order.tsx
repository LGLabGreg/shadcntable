'use client'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableColumnMoveHandle,
  DataTableMoveItems,
} from '@/registry/components/shadcntable/data-table-column-order'
import { columnOrder } from '@/registry/components/shadcntable/features/column-order'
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

const features = dataTableFeatures(columnOrder)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: ({ column }) => (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger>Name</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DataTableMoveItems column={column} />
          </DropdownMenuContent>
        </DropdownMenu>
        <DataTableColumnMoveHandle column={column} />
      </>
    ),
  }),
  columnHelper.accessor('age', { header: 'Age' }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return <DataTable table={table} />
}
