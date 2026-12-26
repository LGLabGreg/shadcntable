'use client'

import { Copy, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu'

import { type Invoice, getInvoiceId, invoices } from '@/lib/demo-invoices'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableContextMenu } from '@/registry/components/shadcntable/data-table-context-menu'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const features = dataTableFeatures()
const helper = createDataTableColumnHelper<typeof features, Invoice>()

const columns = helper.columns([
  helper.accessor('id', { header: 'Invoice', meta: { label: 'Invoice' } }),
  helper.accessor('customer', { header: 'Customer', meta: { label: 'Customer' } }),
  helper.accessor('status', { header: 'Status', meta: { label: 'Status' } }),
  helper.accessor('total', { header: 'Total' }),
])

export function ContextMenuDemo() {
  const [data, setData] = useState(invoices)
  const table = useDataTable({ features, columns, data, getRowId: getInvoiceId })

  return (
    <DataTableContextMenu
      table={table}
      renderItems={({ row, column }) => (
        <>
          {column && (
            <ContextMenuItem
              onSelect={() => {
                void navigator.clipboard.writeText(String(row.getValue(column.id)))
              }}
            >
              <Copy />
              Copy value
            </ContextMenuItem>
          )}
          <ContextMenuItem
            onSelect={() => {
              void navigator.clipboard.writeText(row.id)
            }}
          >
            <Copy />
            Copy number
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem
            variant='destructive'
            onSelect={() => setData((all) => all.filter(({ id }) => id !== row.id))}
          >
            <Trash2 />
            Delete
          </ContextMenuItem>
        </>
      )}
    >
      <DataTable table={table} />
    </DataTableContextMenu>
  )
}
