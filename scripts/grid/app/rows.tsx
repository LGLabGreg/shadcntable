// Rows that move and pin, in a `DataTable` and, with `?grid`, in a `DataGrid`.
import { MoreHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import {
  DataTableRowMoveItems,
  createRowOrderColumn,
} from '@/registry/components/shadcntable/data-table-row-order'
import { DataTableRowPinItems } from '@/registry/components/shadcntable/data-table-row-pinning'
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
const count = Number(params.get('count') ?? 30)

interface Order {
  id: string
  customer: string
  total: number
}

const orders = Array.from({ length: count }, (_, index): Order => ({
  id: `ORD-${index}`,
  customer: ['Ada Lovelace', 'Grace Hopper', 'Alan Turing'][index % 3],
  total: (index * 7907) % 10_007,
}))

window.drawn = 0

const helper = createDataTableColumnHelper<FullFeatures, Order>()

const createColumns = (onOrderChange: (data: Order[]) => void) =>
  helper.columns([
    createRowOrderColumn<FullFeatures, Order>({ onOrderChange }),
    createSelectionColumn<FullFeatures, Order>(),
    helper.accessor('id', {
      header: ({ column }) => <DataTableFullHeader column={column} title='Order' />,
      cell: ({ getValue }) => {
        window.drawn++
        return getValue()
      },
      size: 160,
    }),
    helper.accessor('customer', {
      header: ({ column }) => <DataTableFullHeader column={column} title='Customer' />,
      meta: { filter: textFilter() },
      size: 200,
    }),
    helper.accessor('total', {
      header: ({ column }) => <DataTableFullHeader column={column} title='Total' />,
    }),
    helper.display({
      id: 'actions',
      header: () => <span className='sr-only'>Actions</span>,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant='ghost'
                size='icon-sm'
                aria-label={`Actions for ${row.id}`}
              />
            }
          >
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent className='w-auto'>
            <DataTableRowMoveItems row={row} onOrderChange={onOrderChange} />
            <DataTableRowPinItems row={row} />
          </DropdownMenuContent>
        </DropdownMenu>
      ),
      size: 60,
      maxSize: 60,
      enableResizing: false,
    }),
  ])

function Page() {
  const [data, setData] = useState(orders)
  const [columns] = useState(() => createColumns(setData))
  const table = useDataTable({
    data,
    columns,
    features: fullFeatures,
    getRowId: (order) => order.id,
    initialState: {
      pagination: { pageIndex: 0, pageSize: count },
      columnPinning: { start: ['move', 'select'], end: ['actions'] },
    },
  })
  useEffect(() => {
    window.table = table
    window.order = data.map(({ id }) => id)
  })

  return (
    <div className='p-4' style={{ width: params.get('width') ?? 800 }}>
      <h1>Orders</h1>
      {params.has('grid') ? (
        <DataGrid
          table={table}
          aria-label='Orders'
          className='max-h-100'
          measureRows={params.has('measure')}
        />
      ) : (
        <DataTable table={table} stickyHeader='table' className='max-h-100' />
      )}
    </div>
  )
}

declare global {
  interface Window {
    /** How many cells of the order column were drawn. */
    drawn: number
    table: unknown
    /** The ids of the data, in order. */
    order: string[]
  }
}

document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(<Page />)
