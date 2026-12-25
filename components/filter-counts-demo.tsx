'use client'

import {
  FilterHeader,
  createFilterColumns,
  filterFeatures,
} from '@/components/demo-filter-columns'

import { getShopOrderId, shopOrders } from '@/lib/demo-shop-orders'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const columns = createFilterColumns(FilterHeader)

export function FilterCountsDemo() {
  const table = useDataTable({
    features: filterFeatures,
    columns,
    data: shopOrders,
    getRowId: getShopOrderId,
    initialState: { columnFilters: [{ id: 'isPaid', value: true }] },
  })

  return <DataTable table={table} />
}
