'use client'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableRowPinItems } from '@/registry/components/shadcntable/data-table-row-pinning'
import { rowPinning } from '@/registry/components/shadcntable/features/row-pinning'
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

const features = dataTableFeatures(rowPinning)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.display({
    id: 'actions',
    cell: ({ row }) => (
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DataTableRowPinItems row={row} />
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }),
])

export function Example() {
  const table = useDataTable({
    features,
    columns,
    data: people,
    getRowId: (person) => person.name,
    initialState: { rowPinning: { top: ['Grace'], bottom: [] } },
  })

  return <DataTable table={table} stickyHeader='table' className='max-h-96' />
}
