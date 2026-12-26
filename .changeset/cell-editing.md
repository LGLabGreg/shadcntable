---
'shadcntable': minor
---

Edit cells in place in `DataGrid`.

- New item `data-table-editing`. With `editing` in the features and `cellEditingGrid` passed to `DataGrid`, people change cells with the keyboard, a double click or a tap. `onCellsChange` saves the changes, and a failed save puts the old value back.
- New items for the editors: `data-table-text-editor`, `data-table-number-editor`, `data-table-date-editor`, `data-table-select-editor` and `data-table-boolean-editor`. `defineEditor` makes your own.
- An editor takes a `schema` from any library that follows Standard Schema, such as Zod, and shows its message at the cell.
- Undo and redo with the keyboard, or with `useCellHistory` for buttons.
