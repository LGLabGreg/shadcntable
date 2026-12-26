'use client'

import {
  ActionsTitle,
  RowMenu,
  type Task,
  getTaskId,
  tasks,
} from '@/components/demo-tasks'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableRowPinItems } from '@/registry/components/shadcntable/data-table-row-pinning'
import { rowPinning } from '@/registry/components/shadcntable/features/row-pinning'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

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
    getRowId: getTaskId,
    initialState: { rowPinning: { top: ['T-3'], bottom: [] } },
  })

  return <DataTable table={table} stickyHeader='table' className='max-h-64' />
}
