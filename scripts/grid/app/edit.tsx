// A `DataGrid` with a column for each editor, next to cell selection.
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { Button } from '@/components/ui/button'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { booleanEditor } from '@/registry/components/shadcntable/editors/boolean-editor'
import { dateEditor } from '@/registry/components/shadcntable/editors/date-editor'
import { numberEditor } from '@/registry/components/shadcntable/editors/number-editor'
import { selectEditor } from '@/registry/components/shadcntable/editors/select-editor'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { editing } from '@/registry/components/shadcntable/features/editing'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { cellEditingExtension } from '@/registry/components/shadcntable/grid/cell-editing'
import { cellSelectionExtension } from '@/registry/components/shadcntable/grid/cell-selection'
import { createGridPrimitive } from '@/registry/components/shadcntable/grid/primitive'
import type { StandardSchema } from '@/registry/components/shadcntable/lib/editor'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useCellHistory } from '@/registry/components/shadcntable/lib/use-cell-history'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const count = Number(params.get('count') ?? 30)
const merge = Number(params.get('merge') ?? 0)

interface Item {
  id: string
  group: string
  name: string
  amount: number | null
  status: string
  due: Date | null
  paid: boolean
  note: string
}

const items = Array.from({ length: count }, (_, index): Item => ({
  id: `I-${index}`,
  group: `Group ${merge ? Math.floor(index / merge) : index % 3}`,
  name: `Item ${index}`,
  amount: index * 10.5,
  status: index % 2 ? 'done' : 'open',
  due: index % 4 === 3 ? null : new Date(2026, 0, 1 + index, 9, 30),
  paid: index % 3 === 0,
  note: `Note ${index}`,
}))

const required: StandardSchema = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) =>
      value === '' ? { issues: [{ message: 'Enter a name for the item.' }] } : { value },
  },
}
const notBlocked: StandardSchema = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) =>
      value === 'blocked' ? { issues: [{ message: 'Not allowed.' }] } : { value },
  },
}
const labels: Record<string, string> = {
  open: 'Still open',
  done: 'Done',
  blocked: 'Blocked',
}

window.drawn = 0

const features = dataTableFeatures(fullFeatures, cellSelection, editing)
const grid = createGridPrimitive(cellSelectionExtension, cellEditingExtension)
const helper = createDataTableColumnHelper<typeof features, Item>()

const columns = helper.columns([
  helper.accessor('id', {
    header: 'Id',
    cell: ({ getValue }) => {
      window.drawn++
      return getValue()
    },
    size: 80,
  }),
  helper.accessor('group', {
    header: 'Group',
    spanRows: merge > 0,
    meta: { label: 'Group', editor: textEditor() },
    size: 120,
  }),
  helper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', editor: textEditor({ schema: required }) },
    size: 140,
  }),
  helper.accessor('amount', {
    header: 'Amount',
    meta: {
      label: 'Amount',
      editor: numberEditor<Item>({ canEdit: ({ id }) => id !== 'I-2' }),
    },
    size: 100,
  }),
  helper.accessor('status', {
    header: 'Status',
    cell: ({ getValue }) => labels[getValue()],
    meta: {
      label: 'Status',
      editor: selectEditor({
        schema: notBlocked,
        options: Object.entries(labels).map(([value, label]) => ({ value, label })),
      }),
    },
    size: 130,
  }),
  helper.accessor('due', {
    header: 'Due',
    cell: ({ getValue }) => getValue()?.toLocaleDateString('en-GB'),
    meta: { label: 'Due', editor: dateEditor() },
    size: 130,
  }),
  helper.accessor('paid', {
    header: 'Paid',
    meta: {
      label: 'Paid',
      editor: booleanEditor<Item>({ canEdit: ({ id }) => id !== 'I-2' }),
    },
    size: 70,
  }),
  helper.accessor('note', {
    header: 'Note',
    meta: { label: 'Note', editor: textEditor() },
    size: 160,
  }),
])

function Page() {
  const [data, setData] = useState(items)
  const table = useDataTable({
    data,
    columns,
    features,
    getRowId: (item) => item.id,
    initialState: {
      pagination: { pageIndex: 0, pageSize: Number(params.get('page') ?? count) },
      columnPinning: { start: params.has('pin') ? ['id', 'group'] : [], end: [] },
      rowPinning: { top: params.has('pin') ? ['I-4'] : [], bottom: [] },
    },
    async onCellsChange(changes) {
      window.saves.push(changes)
      if (params.has('slow')) await new Promise((done) => setTimeout(done, 300))
      if (params.has('fail')) throw new Error('Could not save')
      setData((rows) =>
        rows.map((row) =>
          Object.assign(
            { ...row },
            ...changes
              .filter(({ rowId }) => rowId === row.id)
              .map(({ columnId, value }) => ({ [columnId]: value })),
          ),
        ),
      )
    },
  })
  const { undo, redo, canUndo, canRedo } = useCellHistory(table)
  useEffect(() => {
    window.table = table
  })

  return (
    <div className='p-4' style={{ width: params.get('width') ?? 960 }}>
      <h1>Items</h1>
      <Button variant='outline' size='sm' onClick={undo} disabled={!canUndo}>
        Undo
      </Button>
      <Button variant='outline' size='sm' onClick={redo} disabled={!canRedo}>
        Redo
      </Button>
      <DataGrid table={table} grid={grid} aria-label='Items' className='max-h-100' />
    </div>
  )
}

declare global {
  interface Window {
    saves: object[][]
  }
}

window.saves = []
document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(<Page />)
