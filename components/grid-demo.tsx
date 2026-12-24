'use client'

import { Badge } from '@/components/ui/badge'

import { DataGrid, valueCell } from '@/registry/components/shadcntable/data-grid'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableResizeHandle } from '@/registry/components/shadcntable/data-table-sizing'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { pinning } from '@/registry/components/shadcntable/features/pinning'
import { selection } from '@/registry/components/shadcntable/features/selection'
import { sizing } from '@/registry/components/shadcntable/features/sizing'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

interface Order {
  id: string
  customer: string
  city: string
  status: string
  items: number
  total: number
}

const CUSTOMERS = ['Ada', 'Grace', 'Alan', 'Edsger', 'Barbara', 'Donald', 'Margaret']
const CITIES = ['Lisbon', 'Oslo', 'Nairobi', 'Lima', 'Osaka']
const STATUSES = ['Paid', 'Open', 'Late']

const orders = Array.from({ length: 10_000 }, (_, index): Order => ({
  id: `ORD-${index + 1}`,
  customer: CUSTOMERS[(index * 5) % CUSTOMERS.length],
  city: CITIES[(index * 3) % CITIES.length],
  status: STATUSES[index % STATUSES.length],
  items: 1 + ((index * 7) % 12),
  total: ((index * 7907) % 100_003) / 100,
}))

const features = dataTableFeatures(sorting, selection, sizing, pinning)
const columnHelper = createDataTableColumnHelper<typeof features, Order>()
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

const columns = columnHelper.columns([
  createSelectionColumn<typeof features, Order>(),
  columnHelper.accessor('id', { header: 'Order', size: 110 }),
  columnHelper.accessor('customer', {
    header: ({ column }) => (
      <>
        <DataTableSortHeader column={column} title='Customer' />
        <DataTableResizeHandle column={column} />
      </>
    ),
    meta: { label: 'Customer' },
    size: 160,
  }),
  columnHelper.accessor('city', {
    header: ({ column }) => (
      <>
        <DataTableSortHeader column={column} title='City' />
        <DataTableResizeHandle column={column} />
      </>
    ),
    meta: { label: 'City' },
    size: 160,
  }),
  columnHelper.accessor('status', {
    header: 'Status',
    cell: valueCell(({ getValue }) => <Badge variant='secondary'>{getValue()}</Badge>),
    size: 140,
  }),
  columnHelper.accessor('items', { header: 'Items', size: 140 }),
  columnHelper.accessor('total', {
    header: ({ column }) => <DataTableSortHeader column={column} title='Total' />,
    cell: valueCell(({ getValue }) => currency.format(getValue())),
    meta: { label: 'Total' },
    size: 130,
  }),
])

export function GridDemo() {
  const table = useDataTable({
    features,
    columns,
    data: orders,
    getRowId: (order) => order.id,
    initialState: { columnPinning: { start: ['select', 'id'], end: ['total'] } },
  })

  return <DataGrid table={table} aria-label='Orders' className='max-h-100' />
}
