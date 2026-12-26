'use client'

import { type Order, getOrderId, orders } from '@/lib/demo-orders'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableSearch } from '@/registry/components/shadcntable/data-table-search'
import { DataTableTotals } from '@/registry/components/shadcntable/data-table-totals'
import { search } from '@/registry/components/shadcntable/features/search'
import { totals } from '@/registry/components/shadcntable/features/totals'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const formatAmount = (amount: number) =>
  amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

const totalFeatures = dataTableFeatures(totals, search)
const totalHelper = createDataTableColumnHelper<typeof totalFeatures, Order>()

const totalColumns = totalHelper.columns([
  totalHelper.accessor('customer', { header: 'Customer', footer: 'Total' }),
  totalHelper.accessor('region', { header: 'Region' }),
  totalHelper.accessor('amount', {
    header: 'Amount',
    cell: ({ getValue }) => formatAmount(getValue()),
    aggregationFn: ['sum', 'mean'],
    footer: ({ column }) => <DataTableTotals column={column} format={formatAmount} />,
  }),
])

export function TotalsDemo() {
  const table = useDataTable({
    features: totalFeatures,
    columns: totalColumns,
    data: orders,
    getRowId: getOrderId,
  })

  return (
    <div className='space-y-4'>
      <DataTableSearch table={table} />
      <DataTable table={table} />
    </div>
  )
}
