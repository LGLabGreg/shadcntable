'use client'

import { createAgent } from '@ui-sdk/react/agent'
import { PlayIcon, RotateCcwIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import run from './agent-run.json'

import { DataGrid, valueCell } from '@/registry/components/shadcntable/data-grid'
import { DataTableAgent } from '@/registry/components/shadcntable/data-table-agent'
import { DataTableFilterBar } from '@/registry/components/shadcntable/data-table-filter-bar'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { dateEditor } from '@/registry/components/shadcntable/editors/date-editor'
import { editing } from '@/registry/components/shadcntable/features/editing'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { sizing } from '@/registry/components/shadcntable/features/sizing'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import { visibility } from '@/registry/components/shadcntable/features/visibility'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { agentEditing } from '@/registry/components/shadcntable/grid/agent-editing'
import { cellEditingGrid } from '@/registry/components/shadcntable/grid/cell-editing'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const STEP_DELAY = 1100
const TABLE_NAME = 'Invoices'

interface Invoice {
  id: string
  client: string
  city: string
  status: string
  amount: number
  reminder: Date | null
  rating: string
}

const CLIENTS = ['Acme', 'Birch & Co', 'Cedar', 'Delta', 'Elm Studio', 'Fjord', 'Grove']
const CITIES = ['Lisbon', 'Oslo', 'Nairobi', 'Lima', 'Osaka']
const STATUSES = ['paid', 'open', 'late', 'paid']

const invoices = Array.from({ length: 400 }, (_, index): Invoice => ({
  id: `INV-${1001 + index}`,
  client: CLIENTS[(index * 5) % CLIENTS.length],
  city: CITIES[(index * 3) % CITIES.length],
  status: STATUSES[index % STATUSES.length],
  amount: 50 + ((index * 7907) % 9_973),
  reminder: null,
  rating: 'ABC'[index % 3],
}))

const features = dataTableFeatures(sorting, filtering, visibility, sizing, editing)
const helper = createDataTableColumnHelper<typeof features, Invoice>()
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })
const statuses = [
  { label: 'Paid', value: 'paid' },
  { label: 'Open', value: 'open' },
  { label: 'Late', value: 'late' },
]

const columns = helper.columns([
  helper.accessor('client', {
    header: 'Client',
    size: 130,
    meta: { label: 'Client', filter: textFilter() },
  }),
  helper.accessor('city', { header: 'City', size: 110, meta: { label: 'City' } }),
  helper.accessor('status', {
    header: 'Status',
    cell: valueCell(({ getValue }) => (
      <Badge variant='secondary' className='capitalize'>
        {getValue()}
      </Badge>
    )),
    size: 100,
    meta: { label: 'Status', filter: selectFilter({ options: statuses }) },
  }),
  helper.accessor('amount', {
    header: ({ column }) => <DataTableSortHeader column={column} title='Amount' />,
    cell: valueCell(({ getValue }) => currency.format(getValue())),
    size: 130,
    meta: { label: 'Amount', filter: numberRangeFilter() },
  }),
  helper.accessor('reminder', {
    header: 'Reminder',
    cell: valueCell(({ getValue }) => {
      const date = getValue()
      return date ? day.format(date) : null
    }),
    size: 140,
    meta: { label: 'Reminder', editor: dateEditor() },
  }),
  helper.accessor('rating', {
    header: 'Internal rating',
    size: 140,
    meta: { label: 'Internal rating' },
  }),
])

/** Plays the saved steps through the same `act` that a model would call. */
function useRun() {
  const [done, setDone] = useState<Array<{ ok: boolean }>>([])
  const [isPlaying, setIsPlaying] = useState(false)
  const controller = useRef<AbortController>(undefined)
  useEffect(() => () => controller.current?.abort(), [])

  const play = async () => {
    const { signal } = (controller.current = new AbortController())
    const agent = createAgent()
    setIsPlaying(true)
    for (const { action, args } of run.steps) {
      const { ok } = await agent.act(
        { steps: [{ ref: TABLE_NAME, action, args }] },
        { signal },
      )
      if (signal.aborted) return
      setDone((steps) => [...steps, { ok }])
      if (!ok) break
      await new Promise((resolve) => setTimeout(resolve, STEP_DELAY))
      if (signal.aborted) return
    }
    setIsPlaying(false)
  }
  return { done, isPlaying, play }
}

function Demo({ onRestart }: { onRestart: () => void }) {
  const [data, setData] = useState(invoices)
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: (invoice) => invoice.id,
    onCellsChange: (changes) =>
      setData((rows) =>
        rows.map((row) => {
          const own = changes.filter(({ rowId }) => rowId === row.id)
          const values = own.map(({ columnId, value }) => [columnId, value])
          return own.length > 0 ? { ...row, ...Object.fromEntries(values) } : row
        }),
      ),
  })
  const { done, isPlaying, play } = useRun()
  const isStarted = isPlaying || done.length > 0
  const isDone = done.length === run.steps.length

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-col gap-3 rounded-lg border bg-background p-4 text-sm'>
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <p className='font-medium'>{run.question}</p>
          {isStarted ? (
            <Button size='sm' variant='outline' onClick={onRestart} disabled={isPlaying}>
              <RotateCcwIcon /> Start over
            </Button>
          ) : (
            <Button size='sm' onClick={() => void play()}>
              <PlayIcon /> Play
            </Button>
          )}
        </div>
        {isStarted && (
          <ol className='flex flex-col gap-2' aria-label='Steps of the agent'>
            {run.steps.slice(0, done.length).map(({ action, args, say }, index) => (
              <li key={say} className='flex flex-col gap-1'>
                {say}
                <code
                  dir='ltr'
                  className='font-mono text-xs break-all text-muted-foreground'
                >
                  {action}({args.map((arg) => JSON.stringify(arg)).join(', ')})
                  {!done[index].ok && ' failed'}
                </code>
              </li>
            ))}
          </ol>
        )}
        <p role='status' className='empty:hidden'>
          {isDone && !isPlaying ? run.answer : null}
        </p>
      </div>
      <DataTableAgent
        table={table}
        aria-label={TABLE_NAME}
        hiddenColumns={['rating']}
        editing={agentEditing}
      >
        <DataTableFilterBar table={table} />
        <DataGrid
          table={table}
          grid={cellEditingGrid}
          aria-label='Invoice list'
          className='max-h-80'
        />
      </DataTableAgent>
    </div>
  )
}

export function AgentDemo() {
  const [runs, setRuns] = useState(0)
  return <Demo key={runs} onRestart={() => setRuns((count) => count + 1)} />
}
