'use client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTablePivotPanel } from '@/registry/components/shadcntable/data-table-pivot'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { expanding } from '@/registry/components/shadcntable/features/expanding'
import { pivot } from '@/registry/components/shadcntable/features/pivot'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { usePivotTable } from '@/registry/components/shadcntable/use-pivot-table'

const REGIONS = ['Europe', 'Americas', 'Asia']
const PRODUCTS = ['Chairs', 'Desks', 'Lamps', 'Shelves']

const orders = Array.from({ length: 240 }, (_, index) => ({
  region: REGIONS[(index * 7) % 3],
  product: PRODUCTS[(index * 5) % 4],
  status: index % 5 === 0 ? 'Open' : 'Paid',
  quarter: `Q${1 + (Math.floor(index / 12) % 4)}`,
  units: 1 + ((index * 13) % 9),
  amount: 40 + ((index * 7907) % 460),
}))

const sourceFeatures = dataTableFeatures(pivot)
const resultFeatures = dataTableFeatures(expanding, sorting)
const helper = createDataTableColumnHelper<
  typeof sourceFeatures,
  (typeof orders)[number]
>()

const columns = helper.columns([
  helper.accessor('region', { header: 'Region' }),
  helper.accessor('product', { header: 'Product' }),
  helper.accessor('status', { header: 'Status' }),
  helper.accessor('quarter', { header: 'Quarter' }),
  helper.accessor('units', { header: 'Units' }),
  helper.accessor('amount', { header: 'Amount' }),
])

export function PivotDemo() {
  const source = useDataTable({
    features: sourceFeatures,
    columns,
    data: orders,
    initialState: {
      pivot: {
        rows: ['region', 'product'],
        columns: ['quarter'],
        values: [{ field: 'amount', fn: 'sum' }],
      },
    },
  })
  const table = usePivotTable(source, {
    features: resultFeatures,
    header: DataTableSortHeader,
    initialState: { expanded: { 'region:Europe': true } },
  })

  return (
    <div className='space-y-4'>
      <DataTablePivotPanel table={source} />
      <DataGrid table={table} aria-label='Orders by region and quarter' />
    </div>
  )
}
