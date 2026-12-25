'use client'

import { type ShopOrder, getShopOrderId, shopOrders } from '@/lib/demo-shop-orders'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableSearch } from '@/registry/components/shadcntable/data-table-search'
import { fuzzySearch } from '@/registry/components/shadcntable/features/fuzzy-search'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const searchFeatures = dataTableFeatures(fuzzySearch)
const searchHelper = createDataTableColumnHelper<typeof searchFeatures, ShopOrder>()

const searchColumns = searchHelper.columns([
  searchHelper.accessor('customer', { header: 'Customer' }),
  searchHelper.accessor('city', { header: 'City' }),
  searchHelper.accessor('status', { header: 'Status' }),
])

export function FuzzySearchDemo() {
  const table = useDataTable({
    features: searchFeatures,
    columns: searchColumns,
    data: shopOrders,
    getRowId: getShopOrderId,
    initialState: { globalFilter: 'lisbno' },
  })

  return (
    <div className='space-y-4'>
      <DataTableSearch table={table} />
      <DataTable table={table} />
    </div>
  )
}
