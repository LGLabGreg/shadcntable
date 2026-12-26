'use client'

import { type Invoice, getInvoiceId, invoices } from '@/lib/demo-invoices'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFilterDrawer } from '@/registry/components/shadcntable/data-table-filter-drawer'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const features = dataTableFeatures(filtering)
const helper = createDataTableColumnHelper<typeof features, Invoice>()

const columns = helper.columns([
  helper.accessor('id', {
    header: 'Invoice',
    meta: { label: 'Invoice', filter: textFilter() },
  }),
  helper.accessor('customer', {
    header: 'Customer',
    meta: { label: 'Customer', filter: textFilter() },
  }),
  helper.accessor('status', {
    header: 'Status',
    meta: { label: 'Status', filter: selectFilter() },
  }),
  helper.accessor('total', { header: 'Total' }),
])

export function FilterDrawerDemo() {
  const table = useDataTable({
    features,
    columns,
    data: invoices,
    getRowId: getInvoiceId,
  })

  return (
    <div className='space-y-4'>
      <DataTableFilterDrawer table={table} />
      <DataTable table={table} />
    </div>
  )
}
