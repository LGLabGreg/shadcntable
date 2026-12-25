'use client'

import { Undo2Icon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableBulkEdit } from '@/registry/components/shadcntable/data-table-bulk-edit'
import { DataTableStatusBar } from '@/registry/components/shadcntable/data-table-status-bar'
import { numberEditor } from '@/registry/components/shadcntable/editors/number-editor'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { rangeEditing } from '@/registry/components/shadcntable/features/range-editing'
import { sizing } from '@/registry/components/shadcntable/features/sizing'
import { rangeEditingGrid } from '@/registry/components/shadcntable/grid/range-editing'
import type { CellChange } from '@/registry/components/shadcntable/lib/cell-changes'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useCellHistory } from '@/registry/components/shadcntable/lib/use-cell-history'
import { useUnsavedChanges } from '@/registry/components/shadcntable/lib/use-unsaved-changes'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

interface Budget {
  id: string
  team: string
  january: number | null
  february: number | null
  march: number | null
}

const budgets: Budget[] = [
  { id: '1', team: 'Design', january: 1200, february: 1250, march: 1100 },
  { id: '2', team: 'Events', january: 3400, february: 900, march: 5200 },
  { id: '3', team: 'Hiring', january: 800, february: 800, march: 800 },
  { id: '4', team: 'Travel', january: 2150, february: 1975, march: 2600 },
  { id: '5', team: 'Tools', january: 640, february: 640, march: 710 },
]

const features = dataTableFeatures(rangeEditing, sizing)
const helper = createDataTableColumnHelper<typeof features, Budget>()

const columns = helper.columns([
  helper.accessor('team', {
    header: 'Team',
    size: 140,
    meta: { label: 'Team', editor: textEditor() },
  }),
  helper.accessor('january', {
    header: 'January',
    size: 140,
    meta: { label: 'January', editor: numberEditor() },
  }),
  helper.accessor('february', {
    header: 'February',
    size: 140,
    meta: { label: 'February', editor: numberEditor() },
  }),
  helper.accessor('march', {
    header: 'March',
    size: 140,
    meta: { label: 'March', editor: numberEditor() },
  }),
])

function applyChanges(rows: Budget[], changes: CellChange[]) {
  return rows.map((row) => {
    const own = changes.filter(({ rowId }) => rowId === row.id)
    if (own.length === 0) return row
    const values = own.map(({ columnId, value }) => [columnId, value])
    return { ...row, ...Object.fromEntries(values) }
  })
}

export function RangeEditingDemo() {
  const [data, setData] = useState(budgets)
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: (budget) => budget.id,
    collectCellChanges: true,
    async onCellsChange(changes) {
      // In place of a request.
      await new Promise((resolve) => setTimeout(resolve, 400))
      setData((rows) => applyChanges(rows, changes))
    },
  })
  const { undo, canUndo } = useCellHistory(table)
  const { count, isSaving, save, discard } = useUnsavedChanges(table)
  const isIdle = count === 0 || isSaving

  return (
    <div className='flex flex-col gap-2'>
      <div className='flex flex-wrap gap-2'>
        <DataTableBulkEdit table={table} />
        <Button variant='outline' size='sm' onClick={undo} disabled={!canUndo}>
          <Undo2Icon /> Undo
        </Button>
        <Button size='sm' className='ms-auto' onClick={save} disabled={isIdle}>
          Save changes
        </Button>
        <Button variant='outline' size='sm' onClick={discard} disabled={isIdle}>
          Discard
        </Button>
      </div>
      <DataGrid table={table} grid={rangeEditingGrid} aria-label='Budgets' />
      <DataTableStatusBar table={table} />
    </div>
  )
}
