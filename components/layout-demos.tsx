'use client'

import { Archive, Copy, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableBulkActions } from '@/registry/components/shadcntable/data-table-bulk-actions'
import { DataTableCards } from '@/registry/components/shadcntable/data-table-cards'
import { DataTableContextMenu } from '@/registry/components/shadcntable/data-table-context-menu'
import { DataTableDensity } from '@/registry/components/shadcntable/data-table-density'
import { DataTableFilterDrawer } from '@/registry/components/shadcntable/data-table-filter-drawer'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableToolbar } from '@/registry/components/shadcntable/data-table-toolbar'
import { density } from '@/registry/components/shadcntable/features/density'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { selection } from '@/registry/components/shadcntable/features/selection'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

interface Invoice {
  id: string
  customer: string
  status: string
  total: string
}

const invoices: Invoice[] = [
  { id: 'INV-101', customer: 'Northwind', status: 'Paid', total: '$1,200' },
  { id: 'INV-102', customer: 'Globex', status: 'Sent', total: '$640' },
  { id: 'INV-103', customer: 'Initech', status: 'Late', total: '$2,150' },
  { id: 'INV-104', customer: 'Umbrella', status: 'Paid', total: '$90' },
  { id: 'INV-105', customer: 'Hooli', status: 'Sent', total: '$3,400' },
]
const getRowId = (invoice: Invoice) => invoice.id

const features = dataTableFeatures(density, filtering, selection)
type Features = typeof features
const helper = createDataTableColumnHelper<Features, Invoice>()

const dataColumns = helper.columns([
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
const columns = helper.columns([
  createSelectionColumn<Features, Invoice>(),
  ...dataColumns,
])

export function DensityDemo() {
  const table = useDataTable({
    features,
    columns: dataColumns,
    data: invoices,
    getRowId,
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

export function ContextMenuDemo() {
  const [data, setData] = useState(invoices)
  const table = useDataTable({ features, columns: dataColumns, data, getRowId })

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

export function BulkActionsDemo() {
  const [data, setData] = useState(invoices)
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId,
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

export function CardsDemo() {
  const table = useDataTable({ features, columns, data: invoices, getRowId })

  return (
    <DataTableCards table={table} aria-label='Invoices'>
      <DataTable table={table} />
    </DataTableCards>
  )
}

export function FilterDrawerDemo() {
  const table = useDataTable({
    features,
    columns: dataColumns,
    data: invoices,
    getRowId,
  })

  return (
    <div className='space-y-4'>
      <DataTableFilterDrawer table={table} />
      <DataTable table={table} />
    </div>
  )
}
