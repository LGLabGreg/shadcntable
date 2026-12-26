'use client'

import { type Order, getOrderId, orders } from '@/lib/demo-orders'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableExpandAllButton,
  DataTableExpandCell,
  createExpandColumn,
} from '@/registry/components/shadcntable/data-table-expanding'
import { expanding } from '@/registry/components/shadcntable/features/expanding'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const expandFeatures = dataTableFeatures(expanding)
const expandHelper = createDataTableColumnHelper<typeof expandFeatures, Order>()
const canExpand = () => true

const detailColumns = expandHelper.columns([
  createExpandColumn<typeof expandFeatures, Order>(),
  expandHelper.accessor('id', { header: 'Order' }),
  expandHelper.accessor('customer', { header: 'Customer' }),
  expandHelper.accessor('status', { header: 'Status' }),
])

export function DetailDemo() {
  const table = useDataTable({
    features: expandFeatures,
    columns: detailColumns,
    data: orders,
    getRowId: getOrderId,
    getRowCanExpand: canExpand,
    initialState: { expanded: { 'A-101': true } },
  })

  return (
    <DataTable
      table={table}
      renderDetail={({ original }) => (
        <>
          <p className='font-medium'>Delivery note</p>
          <p className='text-muted-foreground'>{original.note}</p>
        </>
      )}
    />
  )
}

interface FileItem {
  name: string
  size: string
  files?: FileItem[]
}

const files: FileItem[] = [
  {
    name: 'src',
    size: '48 kB',
    files: [
      {
        name: 'components',
        size: '36 kB',
        files: [
          { name: 'button.tsx', size: '4 kB' },
          { name: 'table.tsx', size: '32 kB' },
        ],
      },
      { name: 'index.ts', size: '12 kB' },
    ],
  },
  { name: 'docs', size: '9 kB', files: [{ name: 'guide.md', size: '9 kB' }] },
  { name: 'readme.md', size: '3 kB' },
]
const getFiles = (item: FileItem) => item.files
const treeHelper = createDataTableColumnHelper<typeof expandFeatures, FileItem>()

const treeColumns = treeHelper.columns([
  treeHelper.accessor('name', {
    header: ({ table }) => (
      <div className='flex items-center gap-1'>
        <DataTableExpandAllButton table={table} />
        Name
      </div>
    ),
    cell: ({ row, getValue }) => (
      <DataTableExpandCell row={row}>{getValue()}</DataTableExpandCell>
    ),
  }),
  treeHelper.accessor('size', { header: 'Size' }),
])

export function TreeDemo() {
  const table = useDataTable({
    features: expandFeatures,
    columns: treeColumns,
    data: files,
    getSubRows: getFiles,
    initialState: { expanded: { '0': true } },
  })

  return <DataTable table={table} />
}
