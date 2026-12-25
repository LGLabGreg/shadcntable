'use client'

import { useState } from 'react'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableAgent } from '@/registry/components/shadcntable/data-table-agent'
import { rangeEditing } from '@/registry/components/shadcntable/features/range-editing'
import { agentEditing } from '@/registry/components/shadcntable/grid/agent-editing'
import { rangeEditingGrid } from '@/registry/components/shadcntable/grid/range-editing'
import {
  type CellEditorProps,
  defineEditor,
  editorField,
} from '@/registry/components/shadcntable/lib/editor'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Task = { id: string; name: string }

function NameField({ draft, onDraftChange, field }: CellEditorProps<string>) {
  return (
    <input
      {...field}
      className={editorField}
      value={draft}
      onChange={(event) => onDraftChange(event.target.value)}
    />
  )
}

const nameEditor = defineEditor({
  variant: 'name',
  component: NameField,
  toDraft: (value: string) => value,
  parse: (draft) => ({ value: draft }),
  emptyDraft: '',
  fromText: (text) => ({ draft: text }),
})

const features = dataTableFeatures(rangeEditing)
const columnHelper = createDataTableColumnHelper<typeof features, Task>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', editor: nameEditor },
  }),
])

export function Example() {
  const [data, setData] = useState<Task[]>([
    { id: 'a', name: 'Write' },
    { id: 'b', name: 'Check' },
  ])
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: (task) => task.id,
    onCellsChange: (changes) =>
      setData((rows) =>
        rows.map((row) => {
          const own = changes.filter(({ rowId }) => rowId === row.id)
          const values = own.map(({ columnId, value }) => [columnId, value])
          return own.length > 0 ? { ...row, ...Object.fromEntries(values) } : row
        }),
      ),
  })

  return (
    <DataTableAgent table={table} aria-label='Tasks' editing={agentEditing}>
      <DataGrid table={table} grid={rangeEditingGrid} aria-label='Task list' />
    </DataTableAgent>
  )
}
