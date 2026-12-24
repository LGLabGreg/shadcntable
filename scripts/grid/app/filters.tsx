// The filter bar over a `DataTable` and, with `?grid`, over a `DataGrid`.
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFilterBar } from '@/registry/components/shadcntable/data-table-filter-bar'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { booleanFilter } from '@/registry/components/shadcntable/filters/boolean-filter'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const count = Number(params.get('count') ?? 60)

interface Order {
  id: string
  customer: string
  city: string
  status: string
  total: number
  date: Date
  isPaid: boolean
}

const orders = Array.from({ length: count }, (_, index): Order => ({
  id: `ORD-${index}`,
  customer: `${['Ada Lovelace', 'Grace Hopper', 'Alan Turing'][index % 3]} ${index}`,
  city: ['Lisbon', 'Oslo', 'Nairobi', 'Lima', 'Osaka'][index % 5],
  status: ['Paid', 'Open', 'Late'][index % 3],
  total: 20 + ((index * 7907) % 5000),
  date: new Date(2025, 0, 1 + (index % 365)),
  isPaid: index % 3 === 0,
}))

const helper = createDataTableColumnHelper<FullFeatures, Order>()
const columns = helper.columns([
  helper.accessor('id', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Order' },
  }),
  helper.accessor('customer', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Customer', filter: textFilter() },
    size: 220,
  }),
  helper.accessor('city', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'City', filter: multiSelectFilter() },
  }),
  helper.accessor('status', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Status', filter: selectFilter({ placeholder: 'Any' }) },
  }),
  helper.accessor('total', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Total', filter: numberRangeFilter() },
  }),
  helper.accessor('date', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => getValue().toLocaleDateString('en'),
    meta: { label: 'Date', filter: dateRangeFilter() },
  }),
  helper.accessor('isPaid', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => (getValue() ? 'Yes' : 'No'),
    meta: { label: 'Paid', filter: booleanFilter() },
  }),
])

const filters = {
  city: ['Lisbon', 'Oslo'],
  status: { rule: 'isNot', value: 'Late' },
  date: { rule: 'after', value: { from: new Date(2025, 0, 5) } },
  isPaid: true,
}

function Page() {
  const table = useDataTable({
    data: orders,
    columns,
    features: fullFeatures,
    getRowId: (order) => order.id,
    initialState: {
      pagination: { pageIndex: 0, pageSize: 1_000_000 },
      columnFilters: params.has('filtered')
        ? Object.entries(filters).map(([id, value]) => ({ id, value }))
        : [],
    },
  })
  useEffect(() => {
    window.table = table
  })

  return (
    <div className='space-y-3 p-4'>
      <h1>Orders</h1>
      <DataTableFullToolbar table={table} />
      <DataTableFilterBar table={table} />
      {params.has('grid') ? (
        <DataGrid table={table} aria-label='Orders' className='max-h-100' />
      ) : (
        <DataTable table={table} stickyHeader='table' className='max-h-100' />
      )}
    </div>
  )
}

document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(<Page />)
