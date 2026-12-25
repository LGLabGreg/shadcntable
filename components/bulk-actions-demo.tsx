'use client'

import { Archive } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

import { type Invoice, getInvoiceId, invoices } from '@/lib/demo-invoices'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableBulkActions } from '@/registry/components/shadcntable/data-table-bulk-actions'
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

export function BulkActionsDemo() {
  const [data, setData] = useState(invoices)
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: getInvoiceId,
    initialState: { rowSelection: { 'INV-102': true } },
  })
  const archive = () => {
    const { rowSelection } = table.state
    setData((all) => all.filter(({ id }) => !rowSelection[id]))
    table.resetRowSelection(true)
  }

  return (
    <div className='space-y-4'>
      <DataTable table={table} />
      <DataTableBulkActions table={table}>
        <Button variant='outline' size='sm' onClick={archive}>
          <Archive />
          Archive
        </Button>
      </DataTableBulkActions>
    </div>
  )
}
