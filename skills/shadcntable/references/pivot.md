# Pivot tables

Item: `data-table-pivot`. It isn't in `data-table-full`.

There are **two tables**. The first has your data, the filters and the fields. The second is the result, and the one you show:

```tsx
'use client'

import { DataTable } from '@/components/shadcntable/data-table'
import { DataTablePivotPanel } from '@/components/shadcntable/data-table-pivot'
import { expanding } from '@/components/shadcntable/features/expanding'
import { pivot } from '@/components/shadcntable/features/pivot'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/components/shadcntable/lib/features'
import { useDataTable } from '@/components/shadcntable/use-data-table'
import { usePivotTable } from '@/components/shadcntable/use-pivot-table'

type Sale = { id: string; region: string; quarter: string; amount: number }

const sourceFeatures = dataTableFeatures(pivot)
const resultFeatures = dataTableFeatures(expanding)

const columnHelper = createDataTableColumnHelper<typeof sourceFeatures, Sale>()

const columns = columnHelper.columns([
  columnHelper.accessor('region', { meta: { label: 'Region' } }),
  columnHelper.accessor('quarter', { meta: { label: 'Quarter' } }),
  columnHelper.accessor('amount', { meta: { label: 'Amount' } }),
])

export function SalesPivot({ sales }: { sales: Sale[] }) {
  const source = useDataTable({
    features: sourceFeatures,
    columns,
    data: sales,
    getRowId: (sale) => sale.id,
    initialState: {
      pivot: {
        rows: ['region'],
        columns: ['quarter'],
        values: [{ field: 'amount', fn: 'sum' }],
      },
    },
  })
  const table = usePivotTable(source, { features: resultFeatures })

  return (
    <div className='space-y-4'>
      <DataTablePivotPanel table={source} />
      <DataTable table={table} />
    </div>
  )
}
```

- `fn` is `sum`, `count`, `mean`, `min` or `max`. `count` counts rows and works for every field.
- The result needs the `expanding` feature. Add others for the result to `resultFeatures`: with `sorting`, pass `header: DataTableSortHeader` to `usePivotTable`.
- Filters and search belong to the first table: `dataTableFeatures(filtering, search, pivot)` and `<DataTableSearch table={source} />`.
- `formatValue: (total, value) => …` shows a total, such as money. `formatGroup: (value, field) => …` returns the text of a group. Keep both, and `header`, outside the component.
- Each date is its own group. To group by month, add a column with an `accessorFn` that returns the month.
- `enablePivoting: false` on a column takes it out of the fields. At most 100 columns are made; change it with `maxPivotColumns`.
- From code: `source.setPivot({ rows, columns, values })`. The state is plain JSON.
- It adds up the rows in the browser. With one page at a time from a server, it adds up that page only.
- `DataTableExport` with the result table saves the groups with their subtotals.
