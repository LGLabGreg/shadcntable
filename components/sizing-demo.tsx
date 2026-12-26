'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableResizeHandle } from '@/registry/components/shadcntable/data-table-sizing'
import { sizing } from '@/registry/components/shadcntable/features/sizing'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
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

const features = dataTableFeatures(sizing)
const columnHelper = createDataTableColumnHelper<typeof features, Order>()

const columns = columnHelper.columns([
  columnHelper.accessor('customer', {
    header: ({ column }) => (
      <>
        Customer
        <DataTableResizeHandle column={column} />
      </>
    ),
    meta: { label: 'Customer' },
    size: 160,
  }),
  columnHelper.accessor('note', {
    header: ({ column }) => (
      <>
        Note
        <DataTableResizeHandle column={column} />
      </>
    ),
    meta: { label: 'Note' },
    size: 200,
  }),
  columnHelper.accessor('total', { header: 'Total', size: 80, maxSize: 80 }),
])

export function SizingDemo() {
  const table = useDataTable({ features, columns, data: orders })

  return <DataTable table={table} />
}
