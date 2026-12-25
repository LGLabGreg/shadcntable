# Export, links, saved views and column memory

These work with `DataTable` and `DataGrid`, and bring no feature of their own. Views and column memory save the parts that the table has a feature for.

```bash
npx shadcn@latest add --yes https://shadcntable.com/r/data-table-export.json https://shadcntable.com/r/data-table-excel.json
npx shadcn@latest add --yes https://shadcntable.com/r/data-table-url-state.json
npx shadcn@latest add --yes https://shadcntable.com/r/data-table-views.json
npx shadcn@latest add --yes https://shadcntable.com/r/data-table-column-memory.json
```

## Export

A menu with the selected, filtered or all rows. CSV is in `data-table-export`, Excel in `data-table-excel`:

```tsx
import { DataTableExport } from '@/components/shadcntable/data-table-export'
import { DataTableToolbar } from '@/components/shadcntable/data-table-toolbar'
import { excelFormat } from '@/components/shadcntable/lib/excel'
import { csvFormat } from '@/components/shadcntable/lib/export'

const formats = [csvFormat, excelFormat]

return (
  <DataTableToolbar>
    <DataTableExport table={table} fileName='tasks' formats={formats} />
  </DataTableToolbar>
)
```

- `fileName` has no extension. Without `formats`, there is only CSV.
- The file has the columns that show, with `meta.label` as the title and the raw value. For another value, set `meta.exportValue: (value: Date, row: Task) => …`, with the types written out. A `columnHelper.display` column is only in the file with `exportValue`.
- With `useServerTable`, the table has one page. Pass `fetchRows: (rows: 'selected' | 'filtered' | 'all') => Promise<TData[]>` to get the rest.
- From your own button: `await exportTable(table, { fileName: 'tasks', format: csvFormat, rows: 'all' })`, from `lib/export`. It rejects when `fetchRows` or the file fails, so catch that and show a message. Only `DataTableExport` does it for you.

## Links

`useTableUrlState` keeps the filters, sort, search and page in the URL, with nuqs. nuqs needs its adapter once around the app:

```tsx
// app/layout.tsx
import { NuqsAdapter } from 'nuqs/adapters/next/app'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='en'>
      <body>
        <NuqsAdapter>{children}</NuqsAdapter>
      </body>
    </html>
  )
}
```

In a Vite app without a router, import it from `nuqs/adapters/react`. In Next.js, put the table in `<Suspense>`, or the build fails.

```tsx
import { useTableUrlState } from '@/components/shadcntable/use-table-url-state'

const url = useTableUrlState({ columns })
const table = useDataTable({ features: fullFeatures, columns, data, ...url })
```

For server data, give it to the server hook in place of the table: `useServerTable({ columns, ...url })`. The sort and page size to start with go in `useTableUrlState({ columns, initialState: { sorting, pageSize: 25 } })`. Two tables on a page need their own `prefix`.

## Saved views

A menu where people save the filters, search, sort, groups and columns under a name:

```tsx
import { DataTableViews } from '@/components/shadcntable/data-table-views'

return <DataTableViews table={table} storage='users' />
```

`storage` is a name, for `localStorage`. To keep views on a server, pass a `ViewStorage` from `lib/view-storage` instead: `{ load: async () => views, save: async (views) => … }`. `save` gets the whole list as JSON, and `load` runs right before each `save`.

## Column memory

Remembers the widths, order, pinning and visibility on the device:

```tsx
import { useColumnMemory } from '@/components/shadcntable/use-column-memory'

const table = useDataTable({ features: fullFeatures, columns, data })
useColumnMemory(table, 'users')
```
