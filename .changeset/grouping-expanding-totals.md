---
'shadcntable': minor
---

Group rows, open them and show totals, in both `DataTable` and `DataGrid`.

- New item `data-table-expanding`. `renderDetail` on `DataTable` and `DataGrid` shows a panel below an open row, and `createExpandColumn` adds the button. `DataTableExpandCell` shows nested data as a tree, and `DataTableExpandAllButton` opens every row.
- New item `data-table-totals`. `DataTableTotals` shows one or more totals in the `footer` of a column, over all rows or the filtered ones.
- New item `data-table-grouping`. `DataTableGroupItems` groups by a column from its menu. A group shows its value, its number of rows and its totals.
- Both tables show a footer when a column has a `footer`. **Check your columns:** a `footer` you set before was ignored, and now appears.
- `fullFeatures` includes grouping, totals and expanding rows, and `DataTableFullHeader` has the group items. Set `enableGrouping: false` on a column to leave them out.
- The checkbox of a row with rows inside shows when only some of them are selected.
