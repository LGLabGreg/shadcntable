'use client'

import { useState } from 'react'

import {
  ActionsTitle,
  RowMenu,
  type Task,
  getTaskId,
  tasks,
} from '@/components/demo-tasks'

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
  const table = useDataTable({
    features: baseFeatures,
    columns,
    data,
    getRowId: getTaskId,
  })

  return <DataTable table={table} />
}
