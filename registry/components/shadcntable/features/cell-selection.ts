import {
  type Cell,
  type RowData,
  type TableFeature,
  cellSelectionFeature,
} from '@tanstack/react-table'

import { type BaseFeatures, narrowFeatures } from '../lib/features'
import { isGroupRow } from '../lib/rows'

const cellSelectionDefaultsFeature: TableFeature = {
  getDefaultTableOptions: () => ({
    // Cells are selected by id, so new data doesn't move the selection.
    autoResetCellSelection: false,
    // Leaves out checkboxes and buttons, which hold no value to copy.
    enableCellSelection(cell: object) {
      const { row, column } = narrowFeatures<Cell<BaseFeatures, RowData>>(cell)
      return (
        !isGroupRow(row) && !!(column.accessorFn || column.columnDef.meta?.exportValue)
      )
    },
  }),
}

/** Selecting and copying cells of a `DataGrid`. Needs `cellSelectionGrid` too. */
export const cellSelection = { cellSelectionFeature, cellSelectionDefaultsFeature }
