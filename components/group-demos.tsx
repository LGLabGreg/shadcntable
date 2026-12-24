'use client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import {
  DataTableExpandAllButton,
  DataTableExpandCell,
  createExpandColumn,
} from '@/registry/components/shadcntable/data-table-expanding'
import { DataTableGroupItems } from '@/registry/components/shadcntable/data-table-grouping'
import { DataTableSearch } from '@/registry/components/shadcntable/data-table-search'
import { DataTableTotals } from '@/registry/components/shadcntable/data-table-totals'
import { expanding } from '@/registry/components/shadcntable/features/expanding'
import { grouping } from '@/registry/components/shadcntable/features/grouping'
import { search } from '@/registry/components/shadcntable/features/search'
import { totals } from '@/registry/components/shadcntable/features/totals'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

interface Order {
  id: string
  customer: string
  region: string
  status: string
  amount: number
  note: string
}

const orders: Order[] = [
  {
    id: 'A-101',
    customer: 'Ada',
    region: 'Europe',
    status: 'Paid',
    amount: 120,
    note: 'Leave it with the neighbor on the second floor.',
  },
  {
    id: 'A-102',
    customer: 'Grace',
    region: 'Americas',
    status: 'Open',
    amount: 80,
    note: 'Deliver after 5 pm.',
  },
  {
    id: 'A-103',
    customer: 'Alan',
    region: 'Europe',
    status: 'Open',
    amount: 45,
    note: 'A gift. Leave the price out.',
  },
  {
    id: 'A-104',
    customer: 'Margaret',
    region: 'Americas',
    status: 'Paid',
    amount: 210,
    note: 'Call before you deliver.',
  },
  {
    id: 'A-105',
    customer: 'Edsger',
    region: 'Europe',
    status: 'Paid',
    amount: 95,
    note: 'No note from the customer.',
  },
]
const getOrderId = (order: Order) => order.id
const formatAmount = (amount: number) =>
  amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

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

const groupFeatures = dataTableFeatures(grouping)
const groupHelper = createDataTableColumnHelper<typeof groupFeatures, Order>()

const groupColumns = groupHelper.columns([
  ...(['region', 'status'] as const).map((key) =>
    groupHelper.accessor(key, {
      header: ({ column }) => (
        <DataTableColumnHeader column={column}>
          <DataTableGroupItems column={column} />
        </DataTableColumnHeader>
      ),
      meta: { label: key[0].toUpperCase() + key.slice(1) },
    }),
  ),
  groupHelper.accessor('customer', { header: 'Customer' }),
  groupHelper.accessor('amount', {
    header: 'Amount',
    aggregationFn: ['sum', 'mean'],
  }),
])

export function GroupingDemo() {
  const table = useDataTable({
    features: groupFeatures,
    columns: groupColumns,
    data: orders,
    getRowId: getOrderId,
    initialState: {
      grouping: ['region', 'status'],
      expanded: { 'region:Europe': true },
    },
  })

  return <DataGrid table={table} aria-label='Orders by region' />
}

const totalFeatures = dataTableFeatures(totals, search)
const totalHelper = createDataTableColumnHelper<typeof totalFeatures, Order>()

const totalColumns = totalHelper.columns([
  totalHelper.accessor('customer', { header: 'Customer', footer: 'Total' }),
  totalHelper.accessor('region', { header: 'Region' }),
  totalHelper.accessor('amount', {
    header: 'Amount',
    cell: ({ getValue }) => formatAmount(getValue()),
    aggregationFn: ['sum', 'mean'],
    footer: ({ column }) => <DataTableTotals column={column} format={formatAmount} />,
  }),
])

export function TotalsDemo() {
  const table = useDataTable({
    features: totalFeatures,
    columns: totalColumns,
    data: orders,
    getRowId: getOrderId,
  })

  return (
    <div className='space-y-4'>
      <DataTableSearch table={table} />
      <DataTable table={table} />
    </div>
  )
}
