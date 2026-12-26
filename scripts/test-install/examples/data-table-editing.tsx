'use client'

import { useState } from 'react'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { editing } from '@/registry/components/shadcntable/features/editing'
import { cellEditingGrid } from '@/registry/components/shadcntable/grid/cell-editing'
import {
  type CellEditorProps,
  defineEditor,
  editorField,
} from '@/registry/components/shadcntable/lib/editor'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useCellHistory } from '@/registry/components/shadcntable/lib/use-cell-history'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Task = { id: string; name: string }

const tasks: Task[] = [{ id: 'a', name: 'Write' }]

function UpperCaseField({ draft, onDraftChange, field }: CellEditorProps<string>) {
  return (
    <input
      {...field}
      className={editorField}
      value={draft}
      onChange={(event) => onDraftChange(event.target.value.toUpperCase())}
    />
  )
}

const upperCaseEditor = defineEditor({
  variant: 'upper-case',
  component: UpperCaseField,
  toDraft: (value: string) => value,
  parse: (draft) => ({ value: draft }),
  emptyDraft: '',
})

const features = dataTableFeatures(editing)
const columnHelper = createDataTableColumnHelper<typeof features, Task>()

const columns = columnHelper.columns([
  columnHelper.accessor('id', { header: 'Id' }),
  columnHelper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', editor: upperCaseEditor },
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

  const { undo, canUndo } = useCellHistory(table)

  return (
    <>
      <button type='button' onClick={undo} disabled={!canUndo}>
        Undo
      </button>
      <DataGrid table={table} grid={cellEditingGrid} aria-label='Tasks' />
    </>
  )
}
