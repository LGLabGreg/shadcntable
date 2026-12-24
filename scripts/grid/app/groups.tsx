// Groups, trees and detail panels, in a `DataTable` and, with `?grid`, in a `DataGrid`.
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'

import { Button } from '@/components/ui/button'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableExpandCell,
  createExpandColumn,
} from '@/registry/components/shadcntable/data-table-expanding'
import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableTotals } from '@/registry/components/shadcntable/data-table-totals'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const count = Number(params.get('count') ?? 30)
const isTree = params.has('tree')
const hasDetail = params.has('detail')

interface Order {
  id: string
  region: string
  status: string
  total: number
  parts?: Order[]
}

const REGIONS = ['Europe', 'Asia', 'Africa']
const STATUSES = ['Paid', 'Open']

const createOrder = (index: number): Order => ({
  id: `ORD-${index}`,
  region: REGIONS[index % 3],
  status: STATUSES[index % 2],
  total: (index * 7907) % 1000,
})
const list = Array.from({ length: count }, (_, index) => createOrder(index))
// Three parents. Every fourth row in them is a parent too.
const roots = list.slice(0, 3).map((order, index) => ({
  ...order,
  parts: list
    .filter((_, at) => at > 2 && at % 3 === index)
    .map((part, at) => ({
      ...part,
      parts: at % 4 === 0 ? [createOrder(count + at * 3 + index)] : undefined,
    })),
}))

const helper = createDataTableColumnHelper<FullFeatures, Order>()

const columns = helper.columns([
  ...(hasDetail ? [createExpandColumn<FullFeatures, Order>()] : []),
  createSelectionColumn<FullFeatures, Order>(),
  helper.accessor('id', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Order' />,
    cell: ({ row, getValue }) =>
      isTree ? (
        <DataTableExpandCell row={row}>{getValue()}</DataTableExpandCell>
      ) : (
        getValue()
      ),
    footer: 'Total',
    size: 200,
  }),
  helper.accessor('region', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Region' />,
    meta: { filter: textFilter() },
    size: 200,
  }),
  helper.accessor('status', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Status' />,
    size: 200,
  }),
  helper.accessor('total', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Amount' />,
    aggregationFn: ['sum', 'mean'],
    footer: ({ column }) => <DataTableTotals column={column} />,
    size: 260,
  }),
])

const getParts = (order: Order) => order.parts
const canExpand = () => true

function Detail({ id }: { id: string }) {
  return (
    <div className='space-y-2'>
      <p>
        Details of {id}. They can take several lines, and stay as wide as the table when
        the columns scroll sideways.
      </p>
      <Button size='sm' variant='outline'>
        Edit {id}
      </Button>{' '}
      <Button size='sm' variant='outline'>
        Delete {id}
      </Button>
    </div>
  )
}

function Page() {
  const table = useDataTable({
    data: isTree ? roots : list,
    columns,
    features: fullFeatures,
    getRowId: (order) => order.id,
    getSubRows: isTree ? getParts : undefined,
    getRowCanExpand: hasDetail ? canExpand : undefined,
    initialState: {
      grouping: params.get('group')?.split(',') ?? [],
      pagination: { pageIndex: 0, pageSize: 1_000_000 },
      columnPinning: { start: hasDetail ? ['expand', 'select'] : ['select'], end: [] },
    },
  })
  useEffect(() => {
    window.table = table
  })
  const renderDetail = hasDetail
    ? ({ id }: { id: string }) => <Detail id={id} />
    : undefined

  return (
    <div className='p-4' style={{ width: params.get('width') ?? 800 }}>
      <h1>Orders</h1>
      {params.has('grid') ? (
        <DataGrid
          table={table}
          aria-label='Orders'
          className='max-h-100'
          measureRows={params.has('measure')}
          renderDetail={renderDetail}
        />
      ) : (
        <DataTable
          table={table}
          stickyHeader='table'
          className='max-h-100'
          renderDetail={renderDetail}
        />
      )}
    </div>
  )
}

document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(<Page />)
