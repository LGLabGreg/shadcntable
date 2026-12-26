'use client'

import { useState } from 'react'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { numberEditor } from '@/registry/components/shadcntable/editors/number-editor'
import { editing } from '@/registry/components/shadcntable/features/editing'
import { cellEditingGrid } from '@/registry/components/shadcntable/grid/cell-editing'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Task = { id: string; points: number | null }

const tasks: Task[] = [{ id: 'a', points: 3 }]

const features = dataTableFeatures(editing)
const columnHelper = createDataTableColumnHelper<typeof features, Task>()

const columns = columnHelper.columns([
  columnHelper.accessor('id', { header: 'Id' }),
  columnHelper.accessor('points', {
    header: 'Points',
    meta: { editor: numberEditor<Task>({ canEdit: (task) => task.id !== 'b' }) },
  }),
])

export function Example() {
  const [data, setData] = useState(tasks)
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: (task) => task.id,
    onCellsChange: (changes) =>
      setData((rows) =>
        rows.map((row) => {
          const change = changes.find(({ rowId }) => rowId === row.id)
          return change ? { ...row, [change.columnId]: change.value } : row
        }),
      ),
  })

  return <DataGrid table={table} grid={cellEditingGrid} aria-label='Tasks' />
}
