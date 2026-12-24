---
'shadcntable': minor
---

Select and copy cells, select runs of rows, and merge cells.

- New item `data-table-cell-selection`. With `cellSelection` in the features and `cellSelectionGrid` passed to `DataGrid`, people select cells by drag or keyboard and copy them to Excel or Google Sheets.
- `meta.exportValue` sets what a column copies.
- New item `data-table-spanning`. `spanRows` and `spanColumns` merge cells in `DataTable` and `DataGrid`. `fullFeatures` includes it.
- A click with Shift on a row's checkbox, or Shift and Space, selects every row since the last one.
