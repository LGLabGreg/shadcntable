# Items and imports

Install an item with `npx shadcn@latest add --yes https://shadcntable.com/r/<item>.json`. Several URLs in one command work too. Paths below are in `@/components/shadcntable/`. Items bring the items they depend on.

"Feature" is what to pass to `dataTableFeatures`, from `features/<file>`. A dash means the item needs none of its own.

## In `data-table-full`

`fullFeatures` from `features/full` has all these features, with `fuzzySearch` in place of `search`. `DataTableFullHeader` and `DataTableFullToolbar` from `data-table-full` have the header menu and the toolbar.

| Item                             | Feature                                                          | Import                                                                                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-table`                     | –                                                                | `DataTable` from `data-table`, `useDataTable` from `use-data-table`, `DataTableToolbar` from `data-table-toolbar`, `DataTableLocaleProvider` from `data-table-locale-provider`            |
| `data-table-column-header`       | –                                                                | `DataTableColumnHeader` from `data-table-column-header`                                                                                                                                   |
| `data-table-sorting`             | `sorting` from `features/sorting`                                | `DataTableSortHeader`, `DataTableSortIcon` from `data-table-sort-header`, `DataTableSortItems` from `data-table-sort-items`                                                               |
| `data-table-visibility`          | `visibility` from `features/visibility`                          | `DataTableViewOptions`, `DataTableHideItem` from `data-table-visibility`                                                                                                                  |
| `data-table-sizing`              | `sizing` from `features/sizing`                                  | `DataTableResizeHandle` from `data-table-sizing`                                                                                                                                          |
| `data-table-density`             | `density` from `features/density`                                | `DataTableDensity`, `DataTableDensityItems` from `data-table-density`                                                                                                                     |
| `data-table-pinning`             | `pinning` from `features/pinning`                                | `DataTablePinItems` from `data-table-pinning`                                                                                                                                             |
| `data-table-column-order`        | `columnOrder` from `features/column-order`                       | `DataTableColumnMoveHandle`, `DataTableMoveItems` from `data-table-column-order`                                                                                                          |
| `data-table-row-order`           | –                                                                | `createRowOrderColumn`, `DataTableRowMoveItems` from `data-table-row-order`                                                                                                               |
| `data-table-row-pinning`         | `rowPinning` from `features/row-pinning`                         | `DataTableRowPinItems` from `data-table-row-pinning`                                                                                                                                      |
| `data-table-spanning`            | `spanning` from `features/spanning`                              | –                                                                                                                                                                                         |
| `data-table-expanding`           | `expanding` from `features/expanding`                            | `createExpandColumn`, `DataTableExpandCell`, `DataTableExpandAllButton` from `data-table-expanding`                                                                                       |
| `data-table-totals`              | `totals` from `features/totals`                                  | `DataTableTotals` from `data-table-totals`                                                                                                                                                |
| `data-table-grouping`            | `grouping` from `features/grouping`                              | `DataTableGroupItems` from `data-table-grouping`                                                                                                                                          |
| `data-table-pagination`          | `pagination` from `features/pagination`                          | `DataTablePagination` from `data-table-pagination`                                                                                                                                        |
| `data-table-selection`           | `selection` from `features/selection`                            | `createSelectionColumn` from `data-table-selection-column`                                                                                                                                |
| `data-table-search`              | `search` from `features/search`                                  | `DataTableSearch` from `data-table-search`                                                                                                                                                |
| `data-table-fuzzy-search`        | `fuzzySearch` from `features/fuzzy-search`, in place of `search` | `DataTableSearch` from `data-table-search`                                                                                                                                                |
| `data-table-filtering`           | `filtering` from `features/filtering`                            | `DataTableColumnFilter` from `data-table-column-filter`, `DataTableFilterReset` from `data-table-filter-reset`, `textFilter` from `filters/text-filter`, `defineFilter` from `lib/filter` |
| `data-table-faceting`            | `faceting` from `features/faceting`, with `filtering`            | –                                                                                                                                                                                         |
| `data-table-filter-bar`          | `filtering`                                                      | `DataTableFilterBar` from `data-table-filter-bar`                                                                                                                                         |
| `data-table-select-filter`       | `filtering`                                                      | `selectFilter` from `filters/select-filter`, `multiSelectFilter` from `filters/multi-select-filter`                                                                                       |
| `data-table-number-range-filter` | `filtering`                                                      | `numberRangeFilter` from `filters/number-range-filter`                                                                                                                                    |
| `data-table-date-range-filter`   | `filtering`                                                      | `dateRangeFilter` from `filters/date-range-filter`                                                                                                                                        |
| `data-table-boolean-filter`      | `filtering`                                                      | `booleanFilter` from `filters/boolean-filter`                                                                                                                                             |

## Always separate

| Item                        | Feature                                            | Import                                                                                                                                       |
| --------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-table-grid`           | –                                                  | `DataGrid`, `valueCell`, `tableCell` from `data-grid`                                                                                        |
| `data-table-cell-selection` | `cellSelection` from `features/cell-selection`     | `cellSelectionGrid` from `grid/cell-selection`                                                                                               |
| `data-table-editing`        | `editing` from `features/editing`                  | `cellEditingGrid` from `grid/cell-editing`, `useCellHistory` from `lib/use-cell-history`, `useUnsavedChanges` from `lib/use-unsaved-changes` |
| `data-table-text-editor`    | `editing`                                          | `textEditor` from `editors/text-editor`                                                                                                      |
| `data-table-number-editor`  | `editing`                                          | `numberEditor` from `editors/number-editor`                                                                                                  |
| `data-table-date-editor`    | `editing`                                          | `dateEditor` from `editors/date-editor`                                                                                                      |
| `data-table-select-editor`  | `editing`                                          | `selectEditor` from `editors/select-editor`                                                                                                  |
| `data-table-boolean-editor` | `editing`                                          | `booleanEditor` from `editors/boolean-editor`                                                                                                |
| `data-table-range-editing`  | `rangeEditing` from `features/range-editing`       | `rangeEditingGrid` from `grid/range-editing`, `useCellClipboard` from `use-cell-clipboard`                                                   |
| `data-table-bulk-edit`      | `rangeEditing`                                     | `DataTableBulkEdit` from `data-table-bulk-edit`                                                                                              |
| `data-table-status-bar`     | `cellSelection` or `rangeEditing`                  | `DataTableStatusBar` from `data-table-status-bar`                                                                                            |
| `data-table-server`         | –                                                  | `useServerTable` from `use-server-table`, types from `lib/server-request`                                                                    |
| `data-table-url-state`      | –                                                  | `useTableUrlState` from `use-table-url-state`                                                                                                |
| `data-table-views`          | One that a view can save, such as `sorting`        | `DataTableViews` from `data-table-views`                                                                                                     |
| `data-table-column-memory`  | `sizing`, `columnOrder`, `pinning` or `visibility` | `useColumnMemory` from `use-column-memory`                                                                                                   |
| `data-table-export`         | –                                                  | `DataTableExport` from `data-table-export`, `csvFormat`, `exportTable` from `lib/export`                                                     |
| `data-table-excel`          | –                                                  | `excelFormat` from `lib/excel`                                                                                                               |
| `data-table-pivot`          | `pivot` from `features/pivot`                      | `DataTablePivotPanel` from `data-table-pivot`, `usePivotTable` from `use-pivot-table`                                                        |
| `data-table-bulk-actions`   | `selection`                                        | `DataTableBulkActions` from `data-table-bulk-actions`, shows only while rows are selected                                                    |
| `data-table-context-menu`   | –                                                  | `DataTableContextMenu` from `data-table-context-menu`                                                                                        |
| `data-table-cards`          | –                                                  | `DataTableCards` from `data-table-cards`                                                                                                     |
| `data-table-filter-drawer`  | `filtering`                                        | `DataTableFilterDrawer` from `data-table-filter-drawer`                                                                                      |
| `data-table-agent`          | One for each action                                | `DataTableAgent` from `data-table-agent`                                                                                                     |
| `data-table-agent-editing`  | `editing` or `rangeEditing`                        | `agentEditing` from `grid/agent-editing`                                                                                                     |

`data-table-reorder`, `data-table-cell-text`, `data-table-saved-filters` and `data-table-calendar` come with other items. Don't add them yourself.

Each feature has a page with its props and options, such as `https://www.shadcntable.com/docs/components/grouping.md`. The index is `https://www.shadcntable.com/llms.txt`.

## Filters

| Function            | Options                                             | Value                        | Rules, the first is the default |
| ------------------- | --------------------------------------------------- | ---------------------------- | ------------------------------- |
| `textFilter`        | `placeholder`, `debounceMs`                         | `string`                     | `contains`, `notContains`, `is` |
| `selectFilter`      | `options: { label, value, icon? }[]`, `placeholder` | `string \| number`           | `is`, `isNot`                   |
| `multiSelectFilter` | `options`                                           | `(string \| number)[]`       | `anyOf`, `noneOf`               |
| `numberRangeFilter` |                                                     | `[min?, max?]`               | `between`                       |
| `dateRangeFilter`   |                                                     | `{ from?: Date, to?: Date }` | `between`, `before`, `after`    |
| `booleanFilter`     |                                                     | `boolean`                    | `is`                            |

All take a `title` and `description` for the popover. With the `faceting` feature, `selectFilter()` and `multiSelectFilter()` list the values in the rows, so `options` can be left out.

A filter that is on from the start goes in `initialState`:

```ts
const initialState = {
  columnFilters: [
    { id: 'city', value: ['Lisbon'] },
    { id: 'status', value: { rule: 'isNot', value: 'cancelled' } },
  ],
}
```

## Your own header

With single items, put a header together from the features you have. Its children are the menu items:

```tsx
import type { CellData, RowData } from '@tanstack/react-table'

import { DataTableColumnFilter } from '@/components/shadcntable/data-table-column-filter'
import { DataTableColumnHeader } from '@/components/shadcntable/data-table-column-header'
import { DataTableSortIcon } from '@/components/shadcntable/data-table-sort-header'
import { DataTableSortItems } from '@/components/shadcntable/data-table-sort-items'
import { DataTableHideItem } from '@/components/shadcntable/data-table-visibility'
import { filtering } from '@/components/shadcntable/features/filtering'
import { sorting } from '@/components/shadcntable/features/sorting'
import { visibility } from '@/components/shadcntable/features/visibility'
import { dataTableFeatures } from '@/components/shadcntable/lib/features'
import type { DataTableColumn } from '@/components/shadcntable/lib/types'

export const features = dataTableFeatures(sorting, filtering, visibility)

export function ColumnHeader<TData extends RowData, TValue extends CellData>({
  column,
}: {
  column: DataTableColumn<typeof features, TData, TValue>
}) {
  'use no memo'
  return (
    <DataTableColumnHeader
      column={column}
      icon={<DataTableSortIcon column={column} />}
      actions={<DataTableColumnFilter column={column} />}
    >
      {column.getCanSort() && <DataTableSortItems column={column} />}
      {column.getCanHide() && <DataTableHideItem column={column} />}
    </DataTableColumnHeader>
  )
}
```

A toolbar is `DataTableToolbar` around `DataTableSearch`, `DataTableFilterReset` and `DataTableViewOptions`. It only lays them out.

## Column options

From TanStack Table, and typed by the features: `size`, `minSize`, `maxSize` (with `sizing` or `pinning`, also in `DataGrid`; 150 pixels by default), `enableSorting`, `enableColumnFilter`, `enableGlobalFilter`, `enableHiding`, `enablePinning`, `enableGrouping`, `enableResizing`, `aggregationFn` and `footer`.

A column without a value, such as one with buttons, is `columnHelper.display({ id: 'actions', cell: ({ row }) => … })`.
