// Links, views, remembered columns and export, in a `DataTable` or, with `?grid`, a
// `DataGrid`. With `?server`, the rows come from a pretend server.
import { NuqsAdapter } from 'nuqs/adapters/react'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableExport } from '@/registry/components/shadcntable/data-table-export'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { DataTableViews } from '@/registry/components/shadcntable/data-table-views'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { excelFormat } from '@/registry/components/shadcntable/lib/excel'
import { csvFormat } from '@/registry/components/shadcntable/lib/export'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import type {
  ServerPageRequest,
  ServerResponse,
} from '@/registry/components/shadcntable/lib/server-request'
import { useColumnMemory } from '@/registry/components/shadcntable/use-column-memory'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { useServerTable } from '@/registry/components/shadcntable/use-server-table'
import { useTableUrlState } from '@/registry/components/shadcntable/use-table-url-state'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)

interface Order {
  id: string
  note: string
  region: string
  amount: number
  day: Date
}

const NOTES = ['=1+1', 'Zoë, "VIP"', 'Two\nlines', 'Plain']
const REGIONS = ['North', 'South', 'West']

const orders = Array.from({ length: 95 }, (_, index): Order => ({
  id: `O-${index}`,
  note: NOTES[index % NOTES.length],
  region: REGIONS[index % REGIONS.length],
  amount: index * 10 - 200,
  day: new Date(2026, 0, 1 + index),
}))

const helper = createDataTableColumnHelper<FullFeatures, Order>()
const columns = helper.columns([
  helper.accessor('id', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Order' />,
    size: 110,
    meta: { label: 'Order' },
  }),
  helper.accessor('note', { header: 'Note', size: 140 }),
  helper.accessor('region', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Region' />,
    size: 140,
    meta: {
      label: 'Region',
      filter: multiSelectFilter({
        options: REGIONS.map((region) => ({ label: region, value: region })),
      }),
    },
  }),
  helper.accessor('amount', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Amount' />,
    size: 140,
    meta: { label: 'Amount', filter: numberRangeFilter() },
  }),
  helper.accessor('day', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Day' />,
    cell: ({ getValue }) => getValue().toLocaleDateString('en-US'),
    size: 140,
    meta: { label: 'Day', filter: dateRangeFilter() },
  }),
])

window.requests = []

async function fetchOrders(request: ServerPageRequest): Promise<ServerResponse<Order>> {
  window.requests.push(request)
  await new Promise((resolve) => setTimeout(resolve, 50))
  const matches = orders.filter(({ id }) => id.includes(request.search))
  const start = (request.page - 1) * request.pageSize
  return {
    rows: matches.slice(start, start + request.pageSize),
    rowCount: matches.length,
  }
}

function useOrders() {
  const url = useTableUrlState({ columns })
  const { request, getTableOptions } = useServerTable({ columns, ...url })
  const [response, setResponse] = useState<ServerResponse<Order>>()

  const isServer = params.has('server')
  useEffect(() => {
    let isCurrent = true
    if (isServer) {
      void fetchOrders(request).then((next) => isCurrent && setResponse(next))
    }
    return () => {
      isCurrent = false
    }
  }, [isServer, request])

  return isServer
    ? {
        tableOptions: getTableOptions(response),
        fetchRows: async () => {
          const all = { ...request, page: 1, pageSize: orders.length }
          return (await fetchOrders(all)).rows
        },
      }
    : { tableOptions: { ...url, data: orders }, fetchRows: undefined }
}

function Page() {
  const { tableOptions, fetchRows } = useOrders()
  const table = useDataTable({
    features: fullFeatures,
    columns,
    getRowId: (order) => order.id,
    ...tableOptions,
  })
  useColumnMemory(table, 'orders')
  useEffect(() => {
    window.table = table
  })

  return (
    <div className='space-y-4 p-4' style={{ maxWidth: 900 }}>
      <h1>Orders</h1>
      <DataTableFullToolbar table={table}>
        <DataTableViews table={table} storage='orders' />
        <DataTableExport
          table={table}
          fileName='orders'
          formats={[csvFormat, excelFormat]}
          fetchRows={fetchRows}
        />
      </DataTableFullToolbar>
      {params.has('grid') ? (
        <DataGrid table={table} aria-label='Orders' />
      ) : (
        <DataTable table={table} />
      )}
      <DataTablePagination table={table} />
    </div>
  )
}

document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(
  <NuqsAdapter>
    <Page />
  </NuqsAdapter>,
)
