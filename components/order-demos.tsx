'use client'

import { MoreHorizontal } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import {
  DataTableColumnMoveHandle,
  DataTableMoveItems,
} from '@/registry/components/shadcntable/data-table-column-order'
import {
  DataTableRowMoveItems,
  createRowOrderColumn,
} from '@/registry/components/shadcntable/data-table-row-order'
import { DataTableRowPinItems } from '@/registry/components/shadcntable/data-table-row-pinning'
import { columnOrder } from '@/registry/components/shadcntable/features/column-order'
import { rowPinning } from '@/registry/components/shadcntable/features/row-pinning'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

interface Task {
  id: string
  title: string
  owner: string
  status: string
}

const tasks: Task[] = [
  { id: 'T-1', title: 'Write the brief', owner: 'Ada', status: 'Done' },
  { id: 'T-2', title: 'Draw the first sketches', owner: 'Grace', status: 'Done' },
  { id: 'T-3', title: 'Build the prototype', owner: 'Alan', status: 'In progress' },
  { id: 'T-4', title: 'Test it with five people', owner: 'Grace', status: 'Planned' },
  { id: 'T-5', title: 'Fix what they found', owner: 'Alan', status: 'Planned' },
  { id: 'T-6', title: 'Write the docs', owner: 'Ada', status: 'Planned' },
  { id: 'T-7', title: 'Check the translations', owner: 'Margaret', status: 'Planned' },
  { id: 'T-8', title: 'Announce the release', owner: 'Ada', status: 'Planned' },
]
const getRowId = (task: Task) => task.id

function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant='ghost' size='icon-sm' aria-label={label} />}
      >
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent className='w-auto'>{children}</DropdownMenuContent>
    </DropdownMenu>
  )
}

const ActionsTitle = () => <span className='sr-only'>Actions</span>

const orderFeatures = dataTableFeatures(columnOrder)
const orderHelper = createDataTableColumnHelper<typeof orderFeatures, Task>()

const orderColumns = orderHelper.columns(
  (['title', 'owner', 'status'] as const).map((key) =>
    orderHelper.accessor(key, {
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          actions={<DataTableColumnMoveHandle column={column} />}
        >
          <DataTableMoveItems column={column} />
        </DataTableColumnHeader>
      ),
      meta: { label: key[0].toUpperCase() + key.slice(1) },
    }),
  ),
)

export function ColumnOrderDemo() {
  const table = useDataTable({
    features: orderFeatures,
    columns: orderColumns,
    data: tasks,
    getRowId,
  })

  return <DataTable table={table} />
}

const baseFeatures = dataTableFeatures()
const baseHelper = createDataTableColumnHelper<typeof baseFeatures, Task>()

const createRowOrderColumns = (onOrderChange: (data: Task[]) => void) =>
  baseHelper.columns([
    createRowOrderColumn<typeof baseFeatures, Task>({ onOrderChange }),
    baseHelper.accessor('title', { header: 'Title' }),
    baseHelper.accessor('owner', { header: 'Owner' }),
    baseHelper.display({
      id: 'actions',
      header: ActionsTitle,
      cell: ({ row }) => (
        <RowMenu label={`Actions for ${row.id}`}>
          <DataTableRowMoveItems row={row} onOrderChange={onOrderChange} />
        </RowMenu>
      ),
    }),
  ])

export function RowOrderDemo() {
  const [data, setData] = useState(tasks)
  const [columns] = useState(() => createRowOrderColumns(setData))
  const table = useDataTable({ features: baseFeatures, columns, data, getRowId })

  return <DataTable table={table} />
}

const pinFeatures = dataTableFeatures(rowPinning)
const pinHelper = createDataTableColumnHelper<typeof pinFeatures, Task>()

const pinColumns = pinHelper.columns([
  pinHelper.accessor('title', { header: 'Title' }),
  pinHelper.accessor('owner', { header: 'Owner' }),
  pinHelper.accessor('status', { header: 'Status' }),
  pinHelper.display({
    id: 'actions',
    header: ActionsTitle,
    cell: ({ row }) => (
      <RowMenu label={`Actions for ${row.id}`}>
        <DataTableRowPinItems row={row} />
      </RowMenu>
    ),
  }),
])

export function RowPinningDemo() {
  const table = useDataTable({
    features: pinFeatures,
    columns: pinColumns,
    data: tasks,
    getRowId,
    initialState: { rowPinning: { top: ['T-3'], bottom: [] } },
  })

  return <DataTable table={table} stickyHeader='table' className='max-h-64' />
}
