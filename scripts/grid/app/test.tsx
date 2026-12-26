import { columnOrderingFeature } from '@tanstack/react-table'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import type { FullFeatures } from '@/registry/components/shadcntable/features/full'
import { grouping } from '@/registry/components/shadcntable/features/grouping'
import { pinning } from '@/registry/components/shadcntable/features/pinning'
import { search } from '@/registry/components/shadcntable/features/search'
import { selection } from '@/registry/components/shadcntable/features/selection'
import { sizing } from '@/registry/components/shadcntable/features/sizing'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import { visibility } from '@/registry/components/shadcntable/features/visibility'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
  narrowFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type {
  DataTableColumn,
  DataTableInstance,
} from '@/registry/components/shadcntable/lib/types'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const rowCount = Number(params.get('rows') ?? 10_000)
const measureRows = params.has('measure')

interface Order {
  id: string
  customer: string
  status: string
  total: number
  date: Date
  city: string
  notes: string
}

const STATUSES = ['Paid', 'Open', 'Late']
const NAMES = ['Ada', 'Grace', 'Alan', 'Edsger', 'Barbara', 'Donald', 'Margaret']
const CITIES = ['Lisbon', 'Oslo', 'Nairobi', 'Lima', 'Osaka']

const orders = Array.from({ length: rowCount }, (_, index): Order => ({
  id: `ORD-${index}`,
  customer: `${NAMES[(index * 5) % 7]} ${(index * 7919) % 9973}`,
  status: STATUSES[index % 3],
  total: (index * 7907) % 10_007,
  date: new Date(2025, 0, 1 + (index % 365)),
  city: CITIES[index % 5],
  notes: 'Leave at the door. '.repeat(measureRows ? 1 + ((index * 7) % 5) : 1).trim(),
}))
const sum = orders.reduce((total, order) => total + order.total, 0)

const features = dataTableFeatures(
  grouping,
  sorting,
  filtering,
  search,
  selection,
  visibility,
  sizing,
  pinning,
  { columnOrderingFeature },
)
type Features = typeof features

const helper = createDataTableColumnHelper<Features, Order>()
const money = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })
const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

const columns = helper.columns([
  createSelectionColumn<Features, Order>(),
  helper.accessor('id', { header: 'Order', size: 110 }),
  helper.group({
    id: 'buyer',
    header: 'Buyer',
    columns: helper.columns([
      helper.accessor('customer', {
        header: ({ column }) => <Header column={column} />,
        meta: { label: 'Customer', filter: textFilter() },
        size: 220,
      }),
      helper.accessor('city', {
        header: ({ column }) => <Header column={column} />,
        meta: { label: 'City' },
        size: 200,
      }),
    ]),
  }),
  helper.accessor('status', {
    header: ({ column }) => <Header column={column} />,
    cell: ({ getValue }) => <Badge variant='secondary'>{getValue()}</Badge>,
    meta: {
      label: 'Status',
      filter: multiSelectFilter({
        options: STATUSES.map((value) => ({ label: value, value })),
      }),
    },
    size: 180,
  }),
  helper.accessor('date', {
    header: ({ column }) => <Header column={column} />,
    cell: ({ getValue }) => day.format(getValue()),
    meta: { label: 'Date', filter: dateRangeFilter() },
    size: 200,
  }),
  helper.accessor('notes', { header: 'Notes', size: 300 }),
  helper.accessor('total', {
    header: ({ column }) => <Header column={column} />,
    cell: ({ getValue }) => money.format(getValue()),
    meta: { label: 'Total' },
    size: 160,
  }),
  helper.display({
    id: 'actions',
    header: 'Actions',
    cell: ({ row }) => (
      <>
        <Button size='sm' variant='ghost' onClick={() => (window.pressed = row.id)}>
          Edit
        </Button>
        <Button size='sm' variant='ghost'>
          Copy
        </Button>
      </>
    ),
    size: 130,
  }),
])

// The full header and toolbar also ask for pagination, which this grid leaves out.
function Header({ column }: { column: object }) {
  return (
    <DataTableFullHeader
      column={narrowFeatures<DataTableColumn<FullFeatures, Order>>(column)}
    />
  )
}

function Page() {
  const [data, setData] = useState(orders)
  const table = useDataTable({
    data,
    columns,
    features,
    getRowId: (order) => order.id,
    initialState: { columnPinning: { start: ['select', 'id'], end: ['actions'] } },
  })
  useEffect(() => {
    window.grid = {
      table,
      remove: (id) => setData((data) => data.filter((order) => order.id !== id)),
    }
  })

  return (
    <div className='flex flex-col gap-4 p-4'>
      <h1 className='font-semibold' id='title'>
        {rowCount.toLocaleString('en')} orders, {money.format(sum)}
      </h1>
      <DataTableFullToolbar
        table={narrowFeatures<DataTableInstance<FullFeatures, Order>>(table)}
      />
      <DataGrid
        aria-labelledby='title'
        table={table}
        measureRows={measureRows}
        className='max-h-100'
      />
      <Button className='self-start'>After</Button>
    </div>
  )
}

declare global {
  interface Window {
    grid: {
      table: DataTableInstance<Features, Order>
      remove: (id: string) => void
    }
    pressed?: string
  }
}

document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <Page />
  </StrictMode>
)
if (params.has('server')) {
  root.innerHTML = renderToString(app)
  document.documentElement.dataset.serverRows = String(
    root.querySelectorAll('[data-slot=data-grid-body] [role=row]').length,
  )
  hydrateRoot(root, app, {
    onRecoverableError: (error) => console.error('Hydration failed', error),
  })
} else {
  createRoot(root).render(app)
}
