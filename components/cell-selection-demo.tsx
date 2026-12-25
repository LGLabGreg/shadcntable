'use client'

import { type Sale, getSaleId, sales } from '@/lib/demo-sales'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { cellSelectionGrid } from '@/registry/components/shadcntable/grid/cell-selection'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

const selectFeatures = dataTableFeatures(cellSelection)
const selectHelper = createDataTableColumnHelper<typeof selectFeatures, Sale>()

const selectColumns = selectHelper.columns([
  selectHelper.accessor('city', { header: 'City' }),
  selectHelper.accessor('region', { header: 'Region' }),
  selectHelper.accessor('date', {
    header: 'Date',
    cell: ({ getValue }) => day.format(getValue()),
  }),
  selectHelper.accessor('total', {
    header: 'Total',
    cell: ({ getValue }) => currency.format(getValue()),
  }),
])

export function CellSelectionDemo() {
  const table = useDataTable({
    features: selectFeatures,
    columns: selectColumns,
    data: sales,
    getRowId: getSaleId,
  })

  return <DataGrid table={table} grid={cellSelectionGrid} aria-label='Sales' />
}
