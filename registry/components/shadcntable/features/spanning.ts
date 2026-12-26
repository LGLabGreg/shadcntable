import {
  type Column,
  type RowData,
  type TableFeature,
  cellSpanningFeature,
  columnVisibilityFeature,
} from '@tanstack/react-table'

import { narrowFeatures } from '../lib/features'
import { isDetailOpen } from '../lib/rows'
import type { WithFeatures } from '../lib/types'

// An open panel sits between two rows, so a merged cell ends above it.
const endAtPanelsFeature: TableFeature = {
  initColumnInstanceData(column) {
    const { columnDef } =
      narrowFeatures<Column<WithFeatures<'cellSpanningFeature'>, RowData>>(column)
    const { spanRows } = columnDef
    if (!spanRows) return
    columnDef.spanRows = (context) => {
      if (isDetailOpen(context.previousRow)) return false
      if (typeof spanRows === 'function') return spanRows(context)
      return context.value != null && Object.is(context.value, context.anchorValue)
    }
  },
}

/** Cells that cover several rows or columns, with `spanRows` and `spanColumns`. */
export const spanning = {
  cellSpanningFeature,
  endAtPanelsFeature,
  // TanStack only knows the order of pinned columns with this one.
  columnVisibilityFeature,
}
