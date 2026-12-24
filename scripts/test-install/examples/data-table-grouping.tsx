'use client'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableGroupItems } from '@/registry/components/shadcntable/data-table-grouping'
import { grouping } from '@/registry/components/shadcntable/features/grouping'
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

const features = dataTableFeatures(grouping)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: ({ column }) => (
      <DropdownMenu>
        <DropdownMenuTrigger>Name</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DataTableGroupItems column={column} />
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }),
  columnHelper.accessor('age', { header: 'Age', aggregationFn: ['sum', 'mean'] }),
])

export function Example() {
  const table = useDataTable({
    features,
    columns,
    data: people,
    initialState: { grouping: ['name'] },
  })

  return <DataTable table={table} />
}
