'use client'

import { useState } from 'react'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { selectEditor } from '@/registry/components/shadcntable/editors/select-editor'
import { editing } from '@/registry/components/shadcntable/features/editing'
import { cellEditingGrid } from '@/registry/components/shadcntable/grid/cell-editing'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Task = { id: string; status: string }

const tasks: Task[] = [{ id: 'a', status: 'open' }]

const features = dataTableFeatures(editing)
const columnHelper = createDataTableColumnHelper<typeof features, Task>()

const columns = columnHelper.columns([
  columnHelper.accessor('id', { header: 'Id' }),
  columnHelper.accessor('status', {
    header: 'Status',
    meta: {
      editor: selectEditor({
        options: [
          { label: 'Open', value: 'open' },
          { label: 'Done', value: 'done' },
        ],
      }),
    },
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
