# Moving to shadcntable

## First, the UI SDK base

shadcntable calls the UI SDK versions of the shadcn components. If `style` in `components.json` doesn't start with `ui-sdk-`, the project is on Radix or another base, and `components/ui` has to change:

```bash
echo y | npx shadcn@latest init --base ui-sdk --preset vega --force --reinstall
```

For `--preset`, take the look the project has: `vega` when `style` is `radix-vega`. `echo y` answers the question that `--yes` doesn't skip. Afterwards `style` must start with `ui-sdk-`.

This **overwrites `components/ui`**, so tell the person first, commit, and look at the diff for changes of their own. Code that uses props of the old base, such as `asChild`, then has to change too. Run the type check to find it.

## From a shadcn/ui or TanStack Table v8 table

Install `data-table-full` (or single items) and rewrite the table. Don't wrap the old one.

| TanStack Table v8                                                      | shadcntable                                                                         |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `useReactTable({ … })`                                                 | `useDataTable({ features, … })`                                                     |
| `getCoreRowModel()`, `getSortedRowModel()`, `getFilteredRowModel()`, … | Nothing. Each feature brings its row model                                          |
| `ColumnDef<User>[]`                                                    | `createDataTableColumnHelper<FullFeatures, User>()` and `columnHelper.columns([…])` |
| `{ accessorKey: 'name', header: 'Name' }`                              | `columnHelper.accessor('name', { header: …, meta: { label: 'Name' } })`             |
| `{ id: 'actions', cell: … }`                                           | `columnHelper.display({ id: 'actions', cell: … })`                                  |
| `useState` for sorting, filters, visibility and selection              | Nothing, unless other code reads it. The table owns its state                       |
| `table.getState()`                                                     | `table.state`                                                                       |
| `flexRender` and the `<Table>` markup                                  | `<DataTable table={table} />`                                                       |
| A button that calls `column.toggleSorting()`                           | `<DataTableFullHeader column={column} />`                                           |
| `<Input>` with `column.setFilterValue`                                 | `meta.filter: textFilter()`, or `DataTableFullToolbar` for a search                 |
| A checkbox column written by hand                                      | `createSelectionColumn<FullFeatures, User>()`                                       |
| Previous and next buttons                                              | `<DataTablePagination table={table} />`                                             |
| `manualPagination`, `pageCount` and state for a server                 | `useServerTable`, see `server.md`                                                   |
| `sortingFn: 'alphanumeric'`                                            | `sortFn: 'alphanumeric'`                                                            |

Keep the `cell` renderers: `getValue()` and `row.original` work the same. Columns with a `footer` now show it.

Delete the old table component, its header, pagination and toolbar when nothing imports them.

## From shadcntable 0.3

0.3 was one `data-table` item with one `DataTable` component that had everything in its props. Now the parts are separate.

1. Move to the UI SDK base, as above.
2. Save changes that people made in `components/shadcntable`, delete the folder, and install `data-table-full`. The old files don't fit the new ones.
3. Change each table with this list:

| 0.3                                                                | Now                                                                                                  |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `<DataTable columns={columns} data={data} />`                      | `useDataTable({ features: fullFeatures, columns, data })`, then `<DataTable table={table} />`        |
| `ColumnDef<User>[]`                                                | `createDataTableColumnHelper<FullFeatures, User>()` and `columnHelper.columns([…])`                  |
| `<DataTableColumnHeader column={column} title='Name' />`           | `<DataTableFullHeader column={column} />` and `meta.label: 'Name'`                                   |
| The toolbar, on by default                                         | `<DataTableFullToolbar table={table} />` above the table                                             |
| `toolbar={{ search: false, viewOptions: false }}`                  | `showSearch={false}` and `showViewOptions={false}` on it                                             |
| The pagination, on by default                                      | `<DataTablePagination table={table} />` below the table                                              |
| `pagination={{ enabled: false }}`                                  | Leave it out, and use single items without the `pagination` feature. `fullFeatures` always has pages |
| `pagination.pageSize`                                              | `initialState: { pagination: { pageIndex: 0, pageSize: 25 } }`                                       |
| `pagination.pageSizeOptions`                                       | `pageSizeOptions` on `DataTablePagination`                                                           |
| `pagination.manual`, `pageIndex`, `rowCount`, `onPaginationChange` | `useServerTable`, see `server.md`                                                                    |
| `rowSelection={{ … }}`                                             | `createSelectionColumn<FullFeatures, User>()` as the first column                                    |
| `rowSelection.enableRowSelection`                                  | The `enableRowSelection` option of `useDataTable`                                                    |
| `rowSelection.onRowSelectionChange(rows)`                          | Read `table.getSelectedRowModel().rows`, with `row.original`                                         |
| `onRowClick={(user) => …}`                                         | `onRowClick={(row) => …}`, with `row.original`                                                       |
| `locale={{ … }}`                                                   | `DataTableLocaleProvider` with `sections`                                                            |
| `isLoading`, `isFetching`, `emptyState`                            | The same                                                                                             |

Filters moved from `meta.filterConfig` to `meta.filter`:

| `filterConfig.variant`      | Now                                              |
| --------------------------- | ------------------------------------------------ |
| `'text'`                    | `textFilter({ title, placeholder, debounceMs })` |
| `'select'`                  | `selectFilter({ title, options })`               |
| `'multi-select'`            | `multiSelectFilter({ title, options })`          |
| `'number-range'`            | `numberRangeFilter({ title })`                   |
| `'date-range'`              | `dateRangeFilter({ title })`                     |
| `'custom'` with `component` | `defineFilter` from `lib/filter`                 |

Text filters now always ignore case.
