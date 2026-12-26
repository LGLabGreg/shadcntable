'use client'

import { useState } from 'react'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { rangeEditing } from '@/registry/components/shadcntable/features/range-editing'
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
import { useUnsavedChanges } from '@/registry/components/shadcntable/lib/use-unsaved-changes'
import { useCellClipboard } from '@/registry/components/shadcntable/use-cell-clipboard'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Task = { id: string; name: string; hours: number }

const tasks: Task[] = [
  { id: 'a', name: 'Write', hours: 2 },
  { id: 'b', name: 'Check', hours: 1 },
]

function HoursField({ draft, onDraftChange, field }: CellEditorProps<string>) {
  return (
    <input
      {...field}
      className={editorField}
      value={draft}
      onChange={(event) => onDraftChange(event.target.value)}
    />
  )
}

const hoursEditor = defineEditor({
  variant: 'hours',
  component: HoursField,
  toDraft: (value: number) => String(value),
  parse: (draft) =>
    Number.isNaN(Number(draft)) ? { error: 'Enter hours.' } : { value: Number(draft) },
  emptyDraft: '',
  fromText: (text) => ({ draft: text.replace(' h', '') }),
})

const features = dataTableFeatures(rangeEditing)
const columnHelper = createDataTableColumnHelper<typeof features, Task>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('hours', {
    header: 'Hours',
    meta: { label: 'Hours', editor: hoursEditor },
  }),
])

export function Example() {
  const [data, setData] = useState(tasks)
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: (task) => task.id,
    collectCellChanges: true,
    onCellsChange: (changes) =>
      setData((rows) =>
        rows.map((row) => {
          const own = changes.filter(({ rowId }) => rowId === row.id)
          const values = own.map(({ columnId, value }) => [columnId, value])
          return own.length > 0 ? { ...row, ...Object.fromEntries(values) } : row
        }),
      ),
    onRowsPaste: (rows) =>
      setData((old) => [
        ...old,
        ...rows.map(({ hours }, index) => ({
          id: `${old.length + index}`,
          name: 'New',
          hours: Number(hours ?? 0),
        })),
      ]),
  })
  const { count, isSaving, save, discard } = useUnsavedChanges(table)
  const { paste } = useCellClipboard(table)

  return (
    <>
      <button type='button' onClick={save} disabled={count === 0 || isSaving}>
        Save {count}
      </button>
      <button type='button' onClick={discard}>
        Discard
      </button>
      <button type='button' onClick={() => void paste()}>
        Paste
      </button>
      <DataGrid table={table} grid={rangeEditingGrid} aria-label='Tasks' />
    </>
  )
}
