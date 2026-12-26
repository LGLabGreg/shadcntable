---
'shadcntable': minor
---

Move columns and rows, and pin rows, in both `DataTable` and `DataGrid`.

- New item `data-table-column-order`. `DataTableColumnMoveHandle` moves a column by drag, touch or arrow keys, and `DataTableMoveItems` from its menu. Pinned columns stay on their side, and grouped columns in their group.
- New item `data-table-row-order`. `createRowOrderColumn({ onOrderChange })` adds a handle to each row and gives you the data in its new order. `DataTableRowMoveItems` does the same from a menu.
- New item `data-table-row-pinning`. `DataTableRowPinItems` keeps a row in view at the top or bottom.
- `fullFeatures` includes column order and row pinning, and `DataTableFullHeader` has the handle and the move items.
