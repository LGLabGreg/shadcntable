'use client'

import { useState } from 'react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableRowMoveItems,
  createRowOrderColumn,
} from '@/registry/components/shadcntable/data-table-row-order'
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

const createColumns = (onOrderChange: (data: Person[]) => void) =>
  columnHelper.columns([
    createRowOrderColumn<typeof features, Person>({ onOrderChange }),
    columnHelper.accessor('name', { header: 'Name' }),
    columnHelper.display({
      id: 'actions',
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DataTableRowMoveItems row={row} onOrderChange={onOrderChange} />
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    }),
  ])

export function Example() {
  const [data, setData] = useState(people)
  const [columns] = useState(() => createColumns(setData))
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: (person) => person.name,
  })

  return <DataTable table={table} />
}
