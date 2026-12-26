---
'shadcntable': minor
---

Set, resize and pin columns, and keep the header in view, in both `DataTable` and `DataGrid`.

- New item `data-table-sizing`. With `sizing` in the features, columns have the width in their `size` and grow to fill the table. `DataTableResizeHandle` resizes a column by drag, touch or keyboard, and fits its content on a double-click.
- New item `data-table-pinning`. `DataTablePinItems` pins a column to either side from its menu, also under a grouped header.
- `DataTable` has `stickyHeader`: `'table'` for a table with its own height, `'page'` for a page that scrolls.
- `fullFeatures` includes sizing and pinning, so its columns are 150 pixels wide unless you set `size`. `DataTableFullHeader` has the handle and the pin items.
