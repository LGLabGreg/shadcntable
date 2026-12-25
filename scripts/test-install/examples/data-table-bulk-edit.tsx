'use client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableBulkEdit } from '@/registry/components/shadcntable/data-table-bulk-edit'
import { rangeEditing } from '@/registry/components/shadcntable/features/range-editing'
import { rangeEditingGrid } from '@/registry/components/shadcntable/grid/range-editing'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Task = { id: string; name: string }

const tasks: Task[] = [{ id: 'a', name: 'Write' }]

const features = dataTableFeatures(rangeEditing)
const columnHelper = createDataTableColumnHelper<typeof features, Task>()
const columns = columnHelper.columns([columnHelper.accessor('name', { header: 'Name' })])

export function Example() {
  const table = useDataTable({
    features,
    columns,
    data: tasks,
    getRowId: (task) => task.id,
  })

  return (
    <>
      <DataTableBulkEdit table={table} />
      <DataGrid table={table} grid={rangeEditingGrid} aria-label='Tasks' />
    </>
  )
}
