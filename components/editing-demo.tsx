'use client'

import { Redo2Icon, Undo2Icon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { booleanEditor } from '@/registry/components/shadcntable/editors/boolean-editor'
import { dateEditor } from '@/registry/components/shadcntable/editors/date-editor'
import { numberEditor } from '@/registry/components/shadcntable/editors/number-editor'
import { selectEditor } from '@/registry/components/shadcntable/editors/select-editor'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { editing } from '@/registry/components/shadcntable/features/editing'
import { cellEditingGrid } from '@/registry/components/shadcntable/grid/cell-editing'
import type { CellChange } from '@/registry/components/shadcntable/lib/cell-changes'
import type { StandardSchema } from '@/registry/components/shadcntable/lib/editor'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useCellHistory } from '@/registry/components/shadcntable/lib/use-cell-history'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

interface Trip {
  id: string
  city: string
  nights: number
  start: Date
  status: 'idea' | 'booked' | 'done'
  isPaid: boolean
}

const trips: Trip[] = [
  {
    id: '1',
    city: 'Lisbon',
    nights: 4,
    start: new Date(2026, 3, 9),
    status: 'booked',
    isPaid: true,
  },
  {
    id: '2',
    city: 'Oslo',
    nights: 3,
    start: new Date(2026, 5, 18),
    status: 'idea',
    isPaid: false,
  },
  {
    id: '3',
    city: 'Nairobi',
    nights: 9,
    start: new Date(2026, 7, 2),
    status: 'booked',
    isPaid: false,
  },
  {
    id: '4',
    city: 'Osaka',
    nights: 12,
    start: new Date(2025, 10, 21),
    status: 'done',
    isPaid: true,
  },
  {
    id: '5',
    city: 'Ghent',
    nights: 2,
    start: new Date(2026, 8, 25),
    status: 'idea',
    isPaid: false,
  },
]

const statuses = { idea: 'Idea', booked: 'Booked', done: 'Done' }
const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

// Zod, Valibot and ArkType schemas work the same. These save the website a library.
const check = (
  isRight: (value: unknown) => boolean,
  message: string,
): StandardSchema => ({
  '~standard': {
    version: 1,
    vendor: 'shadcntable',
    validate: (value) => (isRight(value) ? { value } : { issues: [{ message }] }),
  },
})
const city = check((value) => value !== '', 'Enter a city.')
const nights = check(
  (value) => typeof value === 'number' && value >= 1 && value <= 30,
  'Enter 1 to 30 nights.',
)

const features = dataTableFeatures(editing)
const helper = createDataTableColumnHelper<typeof features, Trip>()

const columns = helper.columns([
  helper.accessor('city', {
    header: 'City',
    meta: { label: 'City', editor: textEditor({ schema: city }) },
  }),
  helper.accessor('nights', {
    header: 'Nights',
    meta: { label: 'Nights', editor: numberEditor({ schema: nights }) },
  }),
  helper.accessor('start', {
    header: 'Start',
    cell: ({ getValue }) => day.format(getValue()),
    meta: { label: 'Start', editor: dateEditor() },
  }),
  helper.accessor('status', {
    header: 'Status',
    cell: ({ getValue }) => statuses[getValue()],
    meta: {
      label: 'Status',
      editor: selectEditor({
        options: Object.entries(statuses).map(([value, label]) => ({ value, label })),
      }),
    },
  }),
  helper.accessor('isPaid', {
    header: 'Paid',
    meta: { label: 'Paid', editor: booleanEditor() },
  }),
])

function applyChanges(rows: Trip[], changes: CellChange[]) {
  return rows.map((row) => {
    const own = changes.filter(({ rowId }) => rowId === row.id)
    if (own.length === 0) return row
    const values = own.map(({ columnId, value }) => [columnId, value])
    return { ...row, ...Object.fromEntries(values) }
  })
}

export function CellEditingDemo() {
  const [data, setData] = useState(trips)
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: (trip) => trip.id,
    async onCellsChange(changes) {
      // In place of a request.
      await new Promise((resolve) => setTimeout(resolve, 400))
      if (changes.some(({ value }) => value === 'Atlantis')) throw new Error('Not found')
      setData((rows) => applyChanges(rows, changes))
    },
  })
  const { undo, redo, canUndo, canRedo } = useCellHistory(table)

  return (
    <div className='flex flex-col gap-2'>
      <div className='flex gap-2'>
        <Button variant='outline' size='sm' onClick={undo} disabled={!canUndo}>
          <Undo2Icon /> Undo
        </Button>
        <Button variant='outline' size='sm' onClick={redo} disabled={!canRedo}>
          <Redo2Icon /> Redo
        </Button>
      </div>
      <DataGrid table={table} grid={cellEditingGrid} aria-label='Trips' />
    </div>
  )
}
