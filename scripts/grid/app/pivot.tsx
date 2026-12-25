// A pivot table and its panel, in a `DataTable` and, with `?grid`, in a `DataGrid`.
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTablePivotPanel } from '@/registry/components/shadcntable/data-table-pivot'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { expanding } from '@/registry/components/shadcntable/features/expanding'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { pinning } from '@/registry/components/shadcntable/features/pinning'
import { pivot } from '@/registry/components/shadcntable/features/pivot'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { usePivotTable } from '@/registry/components/shadcntable/use-pivot-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const count = Number(params.get('count') ?? 200)

const REGIONS = ['Europe', 'Asia', 'Africa']
const STATUSES = ['Paid', 'Open']

const orders = Array.from({ length: count }, (_, index) => ({
  customer: `Customer ${index % 500}`,
  region: REGIONS[index % 3],
  status: STATUSES[index % 2],
  quarter: `Q${1 + (Math.floor(index / 7) % 4)}`,
  amount: (index * 7907) % 1000,
}))

const sourceFeatures = dataTableFeatures(filtering, pivot)
const resultFeatures = dataTableFeatures(expanding, sorting, pinning)
const helper = createDataTableColumnHelper<
  typeof sourceFeatures,
  (typeof orders)[number]
>()

const columns = helper.columns([
  helper.accessor('customer', { header: 'Customer' }),
  helper.accessor('region', { header: 'Region' }),
  helper.accessor('status', { header: 'Status' }),
  helper.accessor('quarter', { header: 'Quarter' }),
  helper.accessor('amount', { header: 'Amount' }),
])

function Page() {
  const source = useDataTable({
    features: sourceFeatures,
    columns,
    data: orders,
    initialState: {
      pivot: {
        rows: params.get('rows')?.split(',') ?? ['region', 'status'],
        columns: ['quarter'],
        values: params.has('two')
          ? [
              { field: 'amount', fn: 'sum' },
              { field: 'amount', fn: 'mean' },
            ]
          : [{ field: 'amount', fn: 'sum' }],
      },
    },
  })
  const table = usePivotTable(source, {
    features: resultFeatures,
    header: DataTableSortHeader,
  })
  useEffect(() => {
    Object.assign(window, { source, table })
  })

  return (
    <div className='space-y-4 p-4' style={{ width: params.get('width') ?? 900 }}>
      <h1>Orders</h1>
      <DataTablePivotPanel table={source} />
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
