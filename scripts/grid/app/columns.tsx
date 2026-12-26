// The same columns in a `DataTable` and, with `?grid`, in a `DataGrid`.
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const sticky = params.get('sticky')

interface Order {
  id: string
  customer: string
  city: string
  notes: string
  total: number
}

const orders = Array.from({ length: 60 }, (_, index): Order => ({
  id: `ORD-${index}`,
  customer: ['Ada Lovelace', 'Grace Hopper', 'Alan Turing'][index % 3],
  city: ['Lisbon', 'Oslo', 'Nairobi'][index % 3],
  notes: 'Leave at the door, or with the neighbour on the left. ',
  total: (index * 7907) % 10_007,
}))

window.drawn = 0

const helper = createDataTableColumnHelper<FullFeatures, Order>()
const columns = helper.columns([
  createSelectionColumn<FullFeatures, Order>(),
  helper.accessor('id', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Order' />,
    cell: ({ getValue }) => {
      window.drawn++
      return getValue()
    },
    size: 130,
  }),
  helper.group({
    id: 'buyer',
    header: 'Buyer',
    columns: helper.columns([
      helper.accessor('customer', {
        header: ({ column }) => <DataTableFullHeader column={column} title='Customer' />,
        meta: { filter: textFilter() },
        size: 200,
        minSize: 100,
      }),
      helper.accessor('city', {
        header: ({ column }) => <DataTableFullHeader column={column} title='City' />,
        size: 150,
      }),
    ]),
  }),
  helper.accessor('notes', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Notes' />,
    size: 250,
  }),
  helper.accessor('total', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Total' />,
    size: 130,
  }),
])

function Page() {
  const table = useDataTable({
    data: orders,
    columns,
    features: fullFeatures,
    getRowId: (order) => order.id,
    initialState: {
      pagination: { pageIndex: 0, pageSize: 60 },
      columnPinning: { start: ['select', 'id'], end: ['total'] },
    },
  })
  useEffect(() => {
    window.table = table
  })

  return (
    <div className='p-4' style={{ width: params.get('width') ?? undefined }}>
      <h1>Orders</h1>
      {params.has('grid') ? (
        <DataGrid table={table} aria-label='Orders' className='max-h-100' />
      ) : (
        <DataTable
          table={table}
          stickyHeader={sticky === 'table' || sticky === 'page' ? sticky : undefined}
          className={sticky === 'table' ? 'max-h-100' : undefined}
        />
      )}
    </div>
  )
}

declare global {
  interface Window {
    /** How many cells of the first column were drawn. */
    drawn: number
    table: unknown
  }
}

document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(<Page />)
