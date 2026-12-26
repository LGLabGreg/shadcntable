// A `DataGrid` that edits ranges of cells, with the status bar and bulk edit.
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { Button } from '@/components/ui/button'
import { ContextMenuItem } from '@/components/ui/context-menu'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableBulkEdit } from '@/registry/components/shadcntable/data-table-bulk-edit'
import { DataTableContextMenu } from '@/registry/components/shadcntable/data-table-context-menu'
import { DataTableStatusBar } from '@/registry/components/shadcntable/data-table-status-bar'
import { booleanEditor } from '@/registry/components/shadcntable/editors/boolean-editor'
import { dateEditor } from '@/registry/components/shadcntable/editors/date-editor'
import { numberEditor } from '@/registry/components/shadcntable/editors/number-editor'
import { selectEditor } from '@/registry/components/shadcntable/editors/select-editor'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { rangeEditing } from '@/registry/components/shadcntable/features/range-editing'
import { rangeEditingGrid } from '@/registry/components/shadcntable/grid/range-editing'
import type { CellChange } from '@/registry/components/shadcntable/lib/cell-changes'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useCellHistory } from '@/registry/components/shadcntable/lib/use-cell-history'
import { useUnsavedChanges } from '@/registry/components/shadcntable/lib/use-unsaved-changes'
import { useCellClipboard } from '@/registry/components/shadcntable/use-cell-clipboard'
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
  extra: number | null
  status: string | null
  due: Date | null
  paid: boolean
}

const items = Array.from({ length: count }, (_, index): Item => ({
  id: `I-${index}`,
  group: `Group ${merge ? Math.floor(index / merge) : index % 3}`,
  name: `Item ${index}`,
  amount: index * 10,
  extra: index + 0.5,
  status: index % 2 ? 'done' : 'open',
  due: new Date(2026, 0, 1 + index),
  paid: index % 3 === 0,
}))

const labels: Record<string, string> = { open: 'Still open', done: 'Done' }

window.drawn = 0

const features = dataTableFeatures(fullFeatures, rangeEditing)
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
    size: 110,
  }),
  helper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', editor: textEditor() },
    size: 130,
  }),
  helper.accessor('amount', {
    header: 'Amount',
    meta: {
      label: 'Amount',
      editor: numberEditor<Item>({ canEdit: ({ id }) => id !== 'I-3' }),
    },
    size: 110,
  }),
  helper.accessor('extra', {
    header: 'Extra',
    meta: { label: 'Extra', editor: numberEditor() },
    size: 110,
  }),
  helper.accessor('status', {
    header: 'Status',
    cell: ({ getValue }) => labels[getValue() ?? ''] ?? '',
    meta: {
      label: 'Status',
      editor: selectEditor({
        options: Object.entries(labels).map(([value, label]) => ({ value, label })),
      }),
    },
    size: 120,
  }),
  helper.accessor('due', {
    header: 'Due',
    cell: ({ getValue }) => getValue()?.toLocaleDateString('en-GB'),
    meta: { label: 'Due', editor: dateEditor() },
    size: 120,
  }),
  helper.accessor('paid', {
    header: 'Paid',
    meta: { label: 'Paid', editor: booleanEditor() },
    size: 70,
  }),
])

function applyChanges(rows: Item[], changes: CellChange[]) {
  const byRow = new Map<string, Record<string, unknown>>()
  for (const { rowId, columnId, value } of changes) {
    byRow.set(rowId, { ...byRow.get(rowId), [columnId]: value })
  }
  return rows.map((row) => {
    const values = byRow.get(row.id)
    return values ? { ...row, ...values } : row
  })
}

function Page() {
  const [data, setData] = useState(items)
  const table = useDataTable({
    data,
    columns,
    features,
    getRowId: (item) => item.id,
    initialState: {
      pagination: { pageIndex: 0, pageSize: count + 10 },
      columnPinning: { start: params.has('pin') ? ['id', 'group'] : [], end: [] },
      rowPinning: { top: params.has('pin') ? ['I-0'] : [], bottom: [] },
      columnVisibility: { status: !params.has('hide') },
    },
    collectCellChanges: params.has('collect'),
    onRowsPaste: params.has('add')
      ? (rows) =>
          setData((old) => [
            ...old,
            ...rows.map((values, index): Item => ({
              ...items[0],
              ...values,
              id: `N-${old.length + index}`,
            })),
          ])
      : undefined,
    async onCellsChange(changes) {
      window.saves.push(changes)
      if (params.has('slow')) await new Promise((done) => setTimeout(done, 300))
      if (params.has('fail')) throw new Error('Could not save')
      setData((rows) => applyChanges(rows, changes))
    },
  })
  const { undo, canUndo } = useCellHistory(table)
  const { count: unsaved, isSaving, save, discard } = useUnsavedChanges(table)
  const clipboard = useCellClipboard(table)
  useEffect(() => {
    window.table = table
  })

  return (
    <div className='p-4' style={{ width: params.get('width') ?? 960 }}>
      <h1>Items</h1>
      <div className='flex flex-wrap gap-2 py-2'>
        <Button variant='outline' size='sm' onClick={undo} disabled={!canUndo}>
          Undo
        </Button>
        <DataTableBulkEdit table={table} />
        {params.has('collect') && (
          <>
            <Button size='sm' onClick={save} disabled={unsaved === 0 || isSaving}>
              Save {unsaved}
            </Button>
            <Button
              variant='outline'
              size='sm'
              onClick={discard}
              disabled={unsaved === 0}
            >
              Discard
            </Button>
          </>
        )}
      </div>
      <DataTableContextMenu
        table={table}
        renderItems={(target) => (
          <>
            <ContextMenuItem onSelect={() => void clipboard.cut(target)}>
              Cut
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => void clipboard.copy(target)}>
              Copy
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => void clipboard.paste(target)}>
              Paste
            </ContextMenuItem>
          </>
        )}
      >
        <DataGrid
          table={table}
          grid={rangeEditingGrid}
          aria-label='Items'
          className='max-h-100'
        />
      </DataTableContextMenu>
      <DataTableStatusBar table={table} />
    </div>
  )
}

window.saves = []
document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(
  params.has('dialog') ? (
    <Dialog defaultOpen>
      <DialogContent className='sm:max-w-5xl'>
        <DialogTitle>A grid in a dialog</DialogTitle>
        <Page />
      </DialogContent>
    </Dialog>
  ) : (
    <Page />
  ),
)
