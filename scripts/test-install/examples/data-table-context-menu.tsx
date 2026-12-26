'use client'

import { ContextMenuItem } from '@/components/ui/context-menu'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableContextMenu } from '@/registry/components/shadcntable/data-table-context-menu'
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

const features = dataTableFeatures()
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('age', { header: 'Age' }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <DataTableContextMenu
      table={table}
      renderItems={({ row, column }) =>
        column && (
          <ContextMenuItem
            onSelect={() =>
              navigator.clipboard.writeText(String(row.getValue(column.id)))
            }
          >
            Copy {column.id} of {row.original.name}
          </ContextMenuItem>
        )
      }
    >
      <DataTable table={table} />
    </DataTableContextMenu>
  )
}
