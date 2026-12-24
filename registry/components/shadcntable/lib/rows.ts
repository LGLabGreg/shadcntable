import type { RowData, TableFeatures } from '@tanstack/react-table'

import { narrowFeatures } from './features'
import type { DataTableInstance, DataTableRow, WithFeatures } from './types'

type OptionalTable = Partial<
  DataTableInstance<WithFeatures<'rowPinningFeature'>, RowData>
>
type OptionalRow = Partial<
  DataTableRow<
    WithFeatures<'columnGroupingFeature' | 'rowExpandingFeature' | 'rowSelectionFeature'>,
    RowData
  >
>

export interface RowSections<TFeatures extends TableFeatures, TData extends RowData> {
  top: DataTableRow<TFeatures, TData>[]
  /** The rows that aren't pinned. */
  center: DataTableRow<TFeatures, TData>[]
  bottom: DataTableRow<TFeatures, TData>[]
}

const NO_ROWS: never[] = []

/** The rows on the page, by where they are pinned. TanStack keeps each list until it changes. */
export function getRowSections<TFeatures extends TableFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
): RowSections<TFeatures, TData> {
  const { getTopRows, getCenterRows, getBottomRows } =
    narrowFeatures<OptionalTable>(table)
  const top = getTopRows?.call(table) ?? NO_ROWS
  const bottom = getBottomRows?.call(table) ?? NO_ROWS
  if (top.length + bottom.length === 0) {
    return { top: NO_ROWS, center: table.getRowModel().rows, bottom: NO_ROWS }
  }
  return narrowFeatures<RowSections<TFeatures, TData>>({
    top,
    center: getCenterRows?.call(table),
    bottom,
  })
}

/** Whether the row stands for a group of rows, and not for a row of the data. */
export const isGroupRow = (row: object) =>
  narrowFeatures<OptionalRow>(row).getIsGrouped?.() ?? false

/** Whether the row is selected. A group is when all of its rows are. */
export function isRowSelected(row: object) {
  const { getIsAllSubRowsSelected, getIsSelected } = narrowFeatures<OptionalRow>(row)
  return (isGroupRow(row) ? getIsAllSubRowsSelected : getIsSelected)?.call(row)
}

/** Whether the row can open, and is open. */
export function isRowOpen(row: object) {
  const { getCanExpand, getIsExpanded } = narrowFeatures<OptionalRow>(row)
  return !!getCanExpand?.call(row) && !!getIsExpanded?.call(row)
}

/** Whether the detail panel of the row shows. Rows with rows inside open those instead. */
export const isDetailOpen = (row: { subRows: unknown[] }) =>
  row.subRows.length === 0 && isRowOpen(row)
