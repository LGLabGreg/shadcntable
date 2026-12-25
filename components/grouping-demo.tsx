'use client'

import { type Order, getOrderId, orders } from '@/lib/demo-orders'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import { DataTableGroupItems } from '@/registry/components/shadcntable/data-table-grouping'
import { grouping } from '@/registry/components/shadcntable/features/grouping'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const groupFeatures = dataTableFeatures(grouping)
const groupHelper = createDataTableColumnHelper<typeof groupFeatures, Order>()

const groupColumns = groupHelper.columns([
  ...(['region', 'status'] as const).map((key) =>
    groupHelper.accessor(key, {
      header: ({ column }) => (
        <DataTableColumnHeader column={column}>
          <DataTableGroupItems column={column} />
        </DataTableColumnHeader>
      ),
      meta: { label: key[0].toUpperCase() + key.slice(1) },
    }),
  ),
  groupHelper.accessor('customer', { header: 'Customer' }),
  groupHelper.accessor('amount', {
    header: 'Amount',
    aggregationFn: ['sum', 'mean'],
  }),
])

export function GroupingDemo() {
  const table = useDataTable({
    features: groupFeatures,
    columns: groupColumns,
    data: orders,
    getRowId: getOrderId,
    initialState: {
      grouping: ['region', 'status'],
      expanded: { 'region:Europe': true },
    },
  })

  return <DataGrid table={table} aria-label='Orders by region' />
}
