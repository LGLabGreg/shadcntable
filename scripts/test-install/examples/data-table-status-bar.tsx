'use client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableStatusBar } from '@/registry/components/shadcntable/data-table-status-bar'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { cellSelectionGrid } from '@/registry/components/shadcntable/grid/cell-selection'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Task = { id: string; hours: number }

const tasks: Task[] = [{ id: 'a', hours: 2 }]

const features = dataTableFeatures(cellSelection)
const columnHelper = createDataTableColumnHelper<typeof features, Task>()
const columns = columnHelper.columns([
  columnHelper.accessor('hours', { header: 'Hours' }),
])

export function Example() {
  const table = useDataTable({
    features,
    columns,
    data: tasks,
    getRowId: (task) => task.id,
  })

  return (
    <>
      <DataGrid table={table} grid={cellSelectionGrid} aria-label='Tasks' />
      <DataTableStatusBar table={table} />
    </>
  )
}
