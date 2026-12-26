'use client'

import type { CellData } from '@tanstack/react-table'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import { DataTablePinItems } from '@/registry/components/shadcntable/data-table-pinning'
import { pinning } from '@/registry/components/shadcntable/features/pinning'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableColumn } from '@/registry/components/shadcntable/lib/types'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

interface Order {
  id: string
  customer: string
  city: string
  note: string
  total: number
}

const orders: Order[] = [
  {
    id: 'ORD-1',
    customer: 'Ada Lovelace',
    city: 'London',
    note: 'Leave the parcel with the neighbour on the left',
    total: 120,
  },
  {
    id: 'ORD-2',
    customer: 'Grace Hopper',
    city: 'New York',
    note: 'Call before delivery',
    total: 85,
  },
  {
    id: 'ORD-3',
    customer: 'Alan Turing',
    city: 'Manchester',
    note: 'Gift, so no receipt in the box',
    total: 240,
  },
]

const features = dataTableFeatures(pinning)
const columnHelper = createDataTableColumnHelper<typeof features, Order>()

function ColumnHeader<TValue extends CellData>({
  column,
}: {
  column: DataTableColumn<typeof features, Order, TValue>
}) {
  return (
    <DataTableColumnHeader column={column}>
      <DataTablePinItems column={column} />
    </DataTableColumnHeader>
  )
}

const columns = columnHelper.columns([
  columnHelper.accessor('id', {
    header: ({ column }) => <ColumnHeader column={column} />,
    meta: { label: 'Order' },
    size: 110,
  }),
  columnHelper.accessor('customer', {
    header: ({ column }) => <ColumnHeader column={column} />,
    meta: { label: 'Customer' },
    size: 220,
  }),
  columnHelper.accessor('city', {
    header: ({ column }) => <ColumnHeader column={column} />,
    meta: { label: 'City' },
    size: 220,
  }),
  columnHelper.accessor('note', {
    header: ({ column }) => <ColumnHeader column={column} />,
    meta: { label: 'Note' },
    size: 380,
  }),
  columnHelper.accessor('total', {
    header: ({ column }) => <ColumnHeader column={column} />,
    meta: { label: 'Total' },
    size: 100,
  }),
])

export function PinningDemo() {
  const table = useDataTable({
    features,
    columns,
    data: orders,
    initialState: { columnPinning: { start: ['id'], end: ['total'] } },
  })

  return <DataTable table={table} />
}
