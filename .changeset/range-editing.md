---
'shadcntable': minor
---

Edit many cells of a `DataGrid` at once, like in a spreadsheet.

- New item `data-table-range-editing`. With `rangeEditing` in the features and `rangeEditingGrid` passed to `DataGrid`, people paste from Excel and Google Sheets, cut, clear and fill cells. The editor of each column checks the values, and marks the cells that don't fit. One undo takes back the whole step.
- `onRowsPaste` gets the rows of a paste that is longer than the table.
- `useCellClipboard` has cut, copy, paste and clear for your own menu.
- New item `data-table-bulk-edit`: a button that sets one value in every selected cell, or changes numbers by a percentage.
- New item `data-table-status-bar`: the sum, average and number of the selected cells.
- With `collectCellChanges`, changes wait in the table until `useUnsavedChanges` saves or discards them together.
- An editor made with `defineEditor` can read pasted text with `fromText`.
