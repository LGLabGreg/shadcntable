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

export function FiltersDemo() {
  const table = useDataTable({
    features: filterFeatures,
    columns,
    data: shopOrders,
    getRowId: getShopOrderId,
  })

  return <DataTable table={table} />
}
