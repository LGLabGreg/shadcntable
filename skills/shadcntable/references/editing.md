# Selecting and editing cells

All of this needs `DataGrid`. (In a plain `DataTable`, `editing` only keeps the page when the data changes.) Pick one level. Each has a feature for `dataTableFeatures` and a grid for the `grid` prop, and **they go together**:

| People can                                          | Item                        | Feature         | `grid`              |
| --------------------------------------------------- | --------------------------- | --------------- | ------------------- |
| Move between cells                                  | `data-table-grid`           | –               | –                   |
| Select cells and copy them                          | `data-table-cell-selection` | `cellSelection` | `cellSelectionGrid` |
| Edit one cell at a time                             | `data-table-editing`        | `editing`       | `cellEditingGrid`   |
| All of that, and paste, fill, cut and clear a range | `data-table-range-editing`  | `rangeEditing`  | `rangeEditingGrid`  |

`rangeEditing` includes the other two features, so don't list them too. Editors are items of their own:

```bash
npx shadcn@latest add --yes https://shadcntable.com/r/data-table-range-editing.json https://shadcntable.com/r/data-table-text-editor.json https://shadcntable.com/r/data-table-number-editor.json https://shadcntable.com/r/data-table-select-editor.json
npm install zod
```

## A complete editable grid

```tsx
'use client'

import { useState } from 'react'
import { z } from 'zod'

import { DataGrid } from '@/components/shadcntable/data-grid'
import { numberEditor } from '@/components/shadcntable/editors/number-editor'
import { selectEditor } from '@/components/shadcntable/editors/select-editor'
import { textEditor } from '@/components/shadcntable/editors/text-editor'
import { rangeEditing } from '@/components/shadcntable/features/range-editing'
import { rangeEditingGrid } from '@/components/shadcntable/grid/range-editing'
import type { CellChange } from '@/components/shadcntable/lib/cell-changes'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/components/shadcntable/lib/features'
import { useDataTable } from '@/components/shadcntable/use-data-table'

type Task = { id: string; name: string; status: string; hours: number | null }

const features = dataTableFeatures(rangeEditing)
const columnHelper = createDataTableColumnHelper<typeof features, Task>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', editor: textEditor() },
  }),
  columnHelper.accessor('status', {
    header: 'Status',
    meta: {
      label: 'Status',
      editor: selectEditor({
        options: [
          { label: 'Open', value: 'open' },
          { label: 'Done', value: 'done' },
        ],
        // Without it, Delete saves `null`.
        schema: z.enum(['open', 'done'], 'Choose a status.'),
      }),
    },
  }),
  columnHelper.accessor('hours', {
    header: 'Hours',
    meta: { label: 'Hours', editor: numberEditor() },
  }),
])

/** Puts the changes in the rows. A paste can change several cells of one row. */
function applyChanges(rows: Task[], changes: CellChange[]): Task[] {
  const changed = new Map<string, Record<string, unknown>>()
  for (const { rowId, columnId, value } of changes) {
    changed.set(rowId, { ...changed.get(rowId), [columnId]: value })
  }
  return rows.map((row) =>
    changed.has(row.id) ? { ...row, ...changed.get(row.id) } : row,
  )
}

export function TasksGrid({ tasks }: { tasks: Task[] }) {
  const [data, setData] = useState(tasks)
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: (task) => task.id,
    onCellsChange: async (changes) => {
      // Save to your server here, before the data changes. If it rejects, the cells go back.
      setData((rows) => applyChanges(rows, changes))
    },
    // A paste can be longer than the table. Without this, the extra rows are left out.
    onRowsPaste: (rows) =>
      setData((old) => [
        ...old,
        ...rows.map((values) => ({
          name: '',
          status: 'open',
          hours: null,
          ...values,
          id: crypto.randomUUID(),
        })),
      ]),
  })

  return <DataGrid table={table} grid={rangeEditingGrid} aria-label='Tasks' />
}
```

What often goes wrong:

- **Every cell is read-only.** `onCellsChange` is missing, the column has no `meta.editor`, or the `grid` prop is missing.
- **A cell jumps back to its old value.** `onCellsChange` must put the change in `data` before its promise ends. It may also be a normal function, and one that throws counts as failed.
- **An edit lands on the wrong row.** `getRowId` is missing.
- **A paste changes one cell per row.** The code uses only the first change of each row. Use all of them, as `applyChanges` does.

## Editors

| Function                    | Saves                                | Item                        |
| --------------------------- | ------------------------------------ | --------------------------- |
| `textEditor()`              | `string`                             | `data-table-text-editor`    |
| `numberEditor()`            | `number`, or `null` when it is empty | `data-table-number-editor`  |
| `dateEditor()`              | A `Date`, or text like the cell had  | `data-table-date-editor`    |
| `selectEditor({ options })` | The `value` of the option            | `data-table-select-editor`  |
| `booleanEditor()`           | `boolean`                            | `data-table-boolean-editor` |

All take `schema`, from Zod, Valibot or another Standard Schema library, and `canEdit`, which gets the row of your data:

```tsx
import { z } from 'zod'

import { numberEditor } from '@/components/shadcntable/editors/number-editor'

const editor = numberEditor({
  schema: z.number('Enter a number.').min(0, 'Enter 0 or more.'),
  canEdit: (task: Task) => task.status !== 'done',
})
```

The schema also checks pasted values. A cell that doesn't take a pasted value keeps the old one and gets a red border, with the message while the cell has the pointer or focus. A typed value that is refused shows its message right away, and the field stays open. Clearing a cell saves `null`, `''` in a text column or `false` in a checkbox column, so a schema can refuse that too.

Enter, F2, a double click or typing opens a cell. Enter saves and goes down, Tab saves and goes to the next cell, leaving the field saves, and Escape cancels. Space changes a checkbox.

A column with an editor can have its own `cell`, which shows until the editor opens. Only `booleanEditor` always shows its checkbox. For a slow `cell`, wrap it in `valueCell` from `data-grid`: it then only redraws when its own value changes, so don't read `row.original` in it. A `cell` that reads other rows needs `tableCell`, which redraws it when any data changes.

## Copy and paste

Ctrl or ⌘ + C, X, V, D (fill down) and R (fill right), Delete, and Ctrl or ⌘ + Z work without more code. A paste from Excel or Google Sheets starts at the selected cell. For an option, its label or its value can be pasted, and for a checkbox `true`, `yes`, `1`, `false`, `no` or `0`. Copied cells have the raw value. To copy something else, set `meta.exportValue: (value: string, row: Task) => …`, with the types written out.

For your own buttons, `useCellClipboard(table)` has `cut`, `copy`, `paste` and `clear`, and `useCellHistory(table)` has `undo`, `redo`, `canUndo` and `canRedo`.

## Save with one button

```tsx
import { useUnsavedChanges } from '@/components/shadcntable/lib/use-unsaved-changes'

const table = useDataTable({
  features,
  columns,
  data,
  getRowId: (task) => task.id,
  collectCellChanges: true,
  onCellsChange: saveTasks,
})
const { count, isSaving, save, discard } = useUnsavedChanges(table)
```

`onCellsChange` then runs once, on `save()`, with every changed cell. It still has to put them in `data`.

## With other features

List them together, such as `dataTableFeatures(rangeEditing, sorting, filtering)`, or `dataTableFeatures(fullFeatures, rangeEditing)`. Headers, filters, search and export work the same in `DataGrid`. `DataTableBulkEdit` sets one value in all selected cells, and `DataTableStatusBar` shows their sum and average.

With `useServerTable`, save, then load the page again before the promise of `onCellsChange` ends.
