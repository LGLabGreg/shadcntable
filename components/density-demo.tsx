'use client'

import { type Invoice, getInvoiceId, invoices } from '@/lib/demo-invoices'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableDensity } from '@/registry/components/shadcntable/data-table-density'
import { DataTableToolbar } from '@/registry/components/shadcntable/data-table-toolbar'
import { density } from '@/registry/components/shadcntable/features/density'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const features = dataTableFeatures(density)
const helper = createDataTableColumnHelper<typeof features, Invoice>()

const columns = helper.columns([
  helper.accessor('id', { header: 'Invoice', meta: { label: 'Invoice' } }),
  helper.accessor('customer', { header: 'Customer', meta: { label: 'Customer' } }),
  helper.accessor('status', { header: 'Status', meta: { label: 'Status' } }),
  helper.accessor('total', { header: 'Total' }),
])

export function DensityDemo() {
  const table = useDataTable({
    features,
    columns,
    data: invoices,
    getRowId: getInvoiceId,
    initialState: { density: 'compact' },
  })

  return (
    <div className='space-y-4'>
      <DataTableToolbar className='justify-end'>
        <DataTableDensity table={table} />
      </DataTableToolbar>
      <DataTable table={table} />
    </div>
  )
}
