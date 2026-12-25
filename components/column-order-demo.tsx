'use client'

import { type Task, getTaskId, tasks } from '@/components/demo-tasks'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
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
    getRowId: getTaskId,
  })

  return <DataTable table={table} />
}
