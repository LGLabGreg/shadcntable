---
name: shadcntable
description: Build data tables and data grids in React with shadcntable, a shadcn registry on TanStack Table v9 and UI SDK. Use when installing or using shadcntable, or adding a table with sorting, filters, search, pagination, row selection, server-side data, cell or range editing, paste from Excel, CSV or Excel export, saved views, shareable links, pivot tables or an AI agent, and when moving a shadcn/ui or TanStack table, or shadcntable 0.3, to it.
license: MIT
---

# shadcntable

People install these components with the shadcn CLI, and the code becomes theirs, in `components/shadcntable`. Every feature is a separate item and is off until you list it.

## Read the reference for the task

| Task                                                             | File                                               |
| ---------------------------------------------------------------- | -------------------------------------------------- |
| Which item has a feature, and what to import                     | [references/items.md](references/items.md)         |
| Rows come from a server, one page at a time                      | [references/server.md](references/server.md)       |
| Select, edit, paste or fill cells                                | [references/editing.md](references/editing.md)     |
| CSV or Excel export, links, saved views, remembered columns      | [references/saving.md](references/saving.md)       |
| Pivot table                                                      | [references/pivot.md](references/pivot.md)         |
| The AI agent of the app works with the table                     | [references/agent.md](references/agent.md)         |
| Replace a shadcn/ui or TanStack table, or update shadcntable 0.3 | [references/migration.md](references/migration.md) |

The full docs are Markdown too. Their index is `https://www.shadcntable.com/llms.txt`. The installed files are the final word on names and types.

## 1. Install

The project needs shadcn/ui on its **UI SDK** base. Look in `components.json`: `style` starts with `ui-sdk-`. On the Radix or Base UI base, the components don't type check.

```bash
# A project without shadcn/ui
npx shadcn@latest init --base ui-sdk --preset vega --yes
```

`--preset` is the look: `vega`, `nova`, `luma`, `sera` or another one that `init` lists. Without it, `init` waits for an answer. When nobody can answer, it ends without an error and without a change, so check `components.json` after it.

For a project on another base, read [references/migration.md](references/migration.md) first.

Then add items by URL. An item brings the items, shadcn components and packages it needs:

```bash
npx shadcn@latest add --yes https://shadcntable.com/r/data-table-full.json
```

After each `add`, open `package.json`. `@ui-sdk/core` and `@ui-sdk/react` must both be exactly `0.1.0-beta.26`. Remove a `^` if the package manager wrote one, and install again.

Choose what to install:

- **`data-table-full`**: every feature of `DataTable`, with a ready header and toolbar. The best start for most tables.
- **Single items**: only what you need, such as `data-table-sorting` and `data-table-pagination`. You put the header and toolbar together yourself.
- **Always separate**, also with `data-table-full`: the grid, cell selection, editing, server data, links, views, column memory, export, pivot, cards, filter drawer, context menu, bulk actions and the agent.

[references/items.md](references/items.md) lists them all.

## 2. `DataTable` or `DataGrid`

Both take the same `table`, columns, header and toolbar.

- **`DataTable`**: people read it. A normal HTML table. Use it with pagination.
- **`DataGrid`** (item `data-table-grid`): people work in it. Arrow keys move between cells, and only the rows in view are drawn, from 100 rows. Selecting and editing cells need it. It needs an `aria-label`.

## 3. A complete table

With `data-table-full`:

```tsx
'use client'

import { DataTable } from '@/components/shadcntable/data-table'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/components/shadcntable/data-table-pagination'
import { createSelectionColumn } from '@/components/shadcntable/data-table-selection-column'
import { type FullFeatures, fullFeatures } from '@/components/shadcntable/features/full'
import { multiSelectFilter } from '@/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/components/shadcntable/filters/number-range-filter'
import { textFilter } from '@/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/components/shadcntable/lib/features'
import { useDataTable } from '@/components/shadcntable/use-data-table'

export type User = {
  id: string
  name: string
  role: 'admin' | 'viewer'
  age: number
}

const columnHelper = createDataTableColumnHelper<FullFeatures, User>()

const columns = columnHelper.columns([
  createSelectionColumn<FullFeatures, User>(),
  columnHelper.accessor('name', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Name', filter: textFilter() },
  }),
  columnHelper.accessor('role', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: {
      label: 'Role',
      filter: multiSelectFilter({
        options: [
          { label: 'Admin', value: 'admin' },
          { label: 'Viewer', value: 'viewer' },
        ],
      }),
    },
  }),
  columnHelper.accessor('age', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => <span className='tabular-nums'>{getValue()}</span>,
    meta: { label: 'Age', filter: numberRangeFilter() },
  }),
])

export function UsersTable({ users }: { users: User[] }) {
  const table = useDataTable({
    features: fullFeatures,
    columns,
    data: users,
    getRowId: (user) => user.id,
    initialState: {
      sorting: [{ id: 'name', desc: false }],
      pagination: { pageIndex: 0, pageSize: 20 },
    },
  })

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} />
      <DataTable table={table} />
      <DataTablePagination table={table} pageSizeOptions={[10, 20, 50]} />
    </div>
  )
}
```

The header menu sorts, groups, pins, moves and hides the column. A column with `meta.filter` gets a filter button. The toolbar has the search, a reset button and the column menu.

## 4. Only some features

`dataTableFeatures` merges the features you installed. The options of the table, its columns and the components are typed from it. A component without its feature is a **type error**: add the feature, don't cast.

```bash
npx shadcn@latest add --yes https://shadcntable.com/r/data-table-sorting.json https://shadcntable.com/r/data-table-pagination.json
```

```tsx
'use client'

import { DataTable } from '@/components/shadcntable/data-table'
import { DataTablePagination } from '@/components/shadcntable/data-table-pagination'
import { DataTableSortHeader } from '@/components/shadcntable/data-table-sort-header'
import { pagination } from '@/components/shadcntable/features/pagination'
import { sorting } from '@/components/shadcntable/features/sorting'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/components/shadcntable/lib/features'
import { useDataTable } from '@/components/shadcntable/use-data-table'

type Order = { id: string; customer: string }

const features = dataTableFeatures(sorting, pagination)
const columnHelper = createDataTableColumnHelper<typeof features, Order>()

const columns = columnHelper.columns([
  columnHelper.accessor('customer', {
    header: ({ column }) => <DataTableSortHeader column={column} />,
    meta: { label: 'Customer' },
  }),
])

export function OrdersTable({ orders }: { orders: Order[] }) {
  const table = useDataTable({
    features,
    columns,
    data: orders,
    getRowId: (order) => order.id,
  })
  return (
    <>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </>
  )
}
```

`fullFeatures` can be combined too: `dataTableFeatures(fullFeatures, rangeEditing)`.

## Rules

- Keep `features` and `columns` outside the component, and `data` the same array between renders. An array made during a render, such as `data={users ?? []}`, makes the table work again each time.
- Always pass `getRowId`. Without it a row's id is its position, so a selection or an edit moves to another row when the data changes.
- When your own code changes `data`, such as a button that updates the selected rows, the table goes back to page 1. The `editing` feature (item `data-table-editing`) keeps the page, also in `DataTable`: `dataTableFeatures(fullFeatures, editing)`.
- Set `meta.label` on every column. Headers, menus, filters, exports and screen readers use it.
- Filters go in `meta.filter`, editors in `meta.editor`. Don't write a `filterFn` for them.
- `dateRangeFilter` reads a `Date`, text such as `2026-01-15` or an ISO time, and a number of milliseconds. Turn other text into one of these in an `accessorFn`.
- The search reads the raw value of a column, not what its `cell` shows. It skips a column whose first value isn't text or a number, such as a `Date`. `enableGlobalFilter: true` adds the column, but searches a `Date` as `Thu Jan 15 2026 …`. To search other text, return it from an `accessorFn`.
- `table.getSelectedRowModel().rows` has every selected row, also on other pages or hidden by a filter (`getFilteredSelectedRowModel()` leaves out the hidden ones). The checkbox in the header selects only the page. Clear the selection with `table.resetRowSelection(true)`.
- `DataTablePagination` shows how many rows are selected. Don't add a second count, or pass `showSelectedCount={false}`.
- In Next.js, a file with a table needs `'use client'`. Columns hold functions, so they can't come from a server component.
- With React Compiler, a component of your own that gets a `table`, `row` or `column` as a prop and calls its methods needs `'use no memo'` as its first line. The object stays the same, so the compiler can't see a change.
- It is TanStack Table **v9**. `useReactTable`, `getCoreRowModel()` and `ColumnDef<T>[]` are v8: use `useDataTable`, features and the column helper.
- Import shadcntable files from `@/components/shadcntable/…`. Don't add Radix or Base UI components to them.
- Don't rebuild what an item has: look in [references/items.md](references/items.md) first.

## State

The table owns its state. Start it with `initialState`, read it from `table.state`, change it with methods such as `table.setSorting(…)`. To own a part yourself, pass `state` with its callback, for example `state: { sorting }` and `onSortingChange: setSorting`.

`DataTable` and `DataGrid` take `isLoading` (`skeletonRowCount` skeleton rows, 5 by default), `isFetching` (spinner over the rows), `error` with `onRetry`, `emptyState`, `onRowClick={(row) => …}` (your data is `row.original`) and `className`. `stickyHeader='table'` is for `DataTable` only. `error` is `true` for a default message, or your own text. It shows above the rows that are there, or in their place when there are none.

To translate, wrap tables in `DataTableLocaleProvider` with `sections`, such as `[paginationLocale.with({ rowsPerPage: 'Lignes par page' })]`. Each feature file exports its own section.

## Check your work

1. Run the project's type check. A missing feature, a wrong column id and a wrong option show up there.
2. Run the build.
3. Open the page, and sort, filter, change page or edit a cell.
