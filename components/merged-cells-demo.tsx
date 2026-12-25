'use client'

import { type Sale, getSaleId, sales } from '@/lib/demo-sales'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { spanning } from '@/registry/components/shadcntable/features/spanning'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

const spanFeatures = dataTableFeatures(spanning)
const spanHelper = createDataTableColumnHelper<typeof spanFeatures, Sale>()

const spanColumns = spanHelper.columns([
  spanHelper.accessor('region', { header: 'Region', spanRows: true }),
  spanHelper.accessor('city', { header: 'City' }),
  spanHelper.accessor('total', {
    header: 'Total',
    cell: ({ getValue }) => currency.format(getValue()),
  }),
])

export function MergedCellsDemo() {
  const table = useDataTable({
    features: spanFeatures,
    columns: spanColumns,
    data: sales,
    getRowId: getSaleId,
  })

  return <DataTable table={table} />
}
