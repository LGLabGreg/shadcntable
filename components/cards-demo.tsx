'use client'

import { type Invoice, getInvoiceId, invoices } from '@/lib/demo-invoices'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableCards } from '@/registry/components/shadcntable/data-table-cards'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { selection } from '@/registry/components/shadcntable/features/selection'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const features = dataTableFeatures(selection)
const helper = createDataTableColumnHelper<typeof features, Invoice>()

const columns = helper.columns([
  createSelectionColumn<typeof features, Invoice>(),
  helper.accessor('id', { header: 'Invoice', meta: { label: 'Invoice' } }),
  helper.accessor('customer', { header: 'Customer', meta: { label: 'Customer' } }),
  helper.accessor('status', { header: 'Status', meta: { label: 'Status' } }),
  helper.accessor('total', { header: 'Total' }),
])

export function CardsDemo() {
  const table = useDataTable({
    features,
    columns,
    data: invoices,
    getRowId: getInvoiceId,
  })

  return (
    <DataTableCards table={table} aria-label='Invoices'>
      <DataTable table={table} />
    </DataTableCards>
  )
}
