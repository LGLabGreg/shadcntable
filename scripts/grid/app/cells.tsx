// Selected and merged cells in a `DataGrid` and, with `?table`, merged cells in a
// `DataTable`.
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { createExpandColumn } from '@/registry/components/shadcntable/data-table-expanding'
import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import { createRowOrderColumn } from '@/registry/components/shadcntable/data-table-row-order'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { cellSelectionGrid } from '@/registry/components/shadcntable/grid/cell-selection'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const count = Number(params.get('count') ?? 30)
const merge = Number(params.get('merge') ?? 0)

interface Item {
  id: string
  region: string
  name: string
  code: string
  amount: number
  due: Date
  note: string | null
  status: 'open' | 'done'
}

const notes = ['one\ttab', 'two\nlines', 'say "hi"', null, '=1+1', '<b>&amp;</b>']
const items = Array.from({ length: count }, (_, index): Item => ({
  id: `I-${index}`,
  region: `Region ${merge ? Math.floor(index / merge) : index % 4}`,
  name: `Item ${index}`,
  code: String(index + 7).padStart(3, '0'),
  amount: index % 2 ? index * 10.5 : -5 - index,
  due: new Date(2026, 0, 1 + index),
  note: notes[index % notes.length],
  status: index % 2 ? 'done' : 'open',
}))

window.drawn = 0
window.rowClicks = 0

const features = dataTableFeatures(fullFeatures, cellSelection)
type Features = typeof features
const helper = createDataTableColumnHelper<Features, Item>()
const labels = { open: 'Still open', done: 'Done' }

const columns = (setData: (data: Item[]) => void) =>
  helper.columns([
    ...(params.has('move')
      ? [createRowOrderColumn<Features, Item>({ onOrderChange: setData })]
      : []),
    createSelectionColumn<Features, Item>(),
    ...(params.has('detail') ? [createExpandColumn<Features, Item>()] : []),
    helper.accessor('region', {
      header: ({ column }) => <DataTableFullHeader column={column} title='Region' />,
      meta: { label: 'Region' },
      spanRows: merge > 0,
      size: 120,
    }),
    helper.accessor('name', {
      header: ({ column }) => <DataTableFullHeader column={column} title='Name' />,
      meta: { label: 'Name' },
      spanColumns: ({ row }) => (merge > 0 && row.index % 5 === 4 ? 2 : 1),
      size: 120,
    }),
    helper.accessor('code', {
      header: 'Code',
      cell: ({ getValue }) => {
        window.drawn++
        return getValue()
      },
      size: 90,
    }),
    helper.accessor('amount', {
      header: 'Amount',
      ...(params.has('footer') && { footer: 'Total' }),
      size: 100,
    }),
    helper.accessor('due', {
      header: 'Due',
      cell: ({ getValue }) => getValue().toLocaleDateString('en-GB'),
      size: 110,
    }),
    helper.accessor('note', { header: 'Note', size: 140 }),
    helper.accessor('status', {
      header: 'Status',
      cell: ({ getValue }) => labels[getValue()],
      meta: { exportValue: (value) => labels[value as Item['status']] },
      size: 120,
    }),
    helper.display({
      id: 'actions',
      header: () => <span className='sr-only'>Actions</span>,
      cell: () => (
        <Button variant='ghost' size='sm'>
          Edit
        </Button>
      ),
      size: 70,
    }),
  ])

function Page() {
  const [data, setData] = useState(items)
  const [, render] = useState(0)
  const [columnDefs] = useState(() => columns(setData))
  const table = useDataTable({
    data,
    columns: columnDefs,
    features,
    getRowId: (item) => item.id,
    getRowCanExpand: () => params.has('detail'),
    initialState: {
      pagination: { pageIndex: 0, pageSize: Number(params.get('page') ?? count) },
      columnPinning: { start: params.has('pin') ? ['select', 'region'] : [], end: [] },
    },
  })
  useEffect(() => {
    window.table = table
    window.rerender = () => render((value) => value + 1)
  })
  const shared = {
    onRowClick: () => window.rowClicks++,
    renderDetail: params.has('detail') ? () => <p>More about it</p> : undefined,
  }

  return (
    <div className='p-4' style={{ width: params.get('width') ?? 900 }}>
      <h1>Items</h1>
      <Input aria-label='Notes' defaultValue='typed text' />
      <p id='text'>Plain text</p>
      {params.has('table') ? (
        <DataTable table={table} stickyHeader='table' className='max-h-100' {...shared} />
      ) : (
        <DataGrid
          table={table}
          grid={cellSelectionGrid}
          aria-label='Items'
          className='max-h-100'
          {...shared}
        />
      )}
      <textarea aria-label='Paste here' />
    </div>
  )
}

declare global {
  interface Window {
    rowClicks: number
    rerender: () => void
  }
}

document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(<Page />)
