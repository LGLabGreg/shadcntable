'use client'

import { createFilterColumns, filterFeatures } from '@/components/demo-filter-columns'

import { getShopOrderId, shopOrders } from '@/lib/demo-shop-orders'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFilterBar } from '@/registry/components/shadcntable/data-table-filter-bar'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const columns = createFilterColumns()

export function FilterBarDemo() {
  const table = useDataTable({
    features: filterFeatures,
    columns,
    data: shopOrders,
    getRowId: getShopOrderId,
    initialState: {
      columnFilters: [
        { id: 'status', value: { rule: 'isNot', value: 'Cancelled' } },
        { id: 'total', value: [50, undefined] },
      ],
    },
  })

  return (
    <div className='space-y-4'>
      <DataTableFilterBar table={table} />
      <DataTable table={table} />
    </div>
  )
}
