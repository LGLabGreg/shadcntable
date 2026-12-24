import type { RowData, TableFeatures } from '@tanstack/react-table'

import { narrowFeatures } from './features'
import type { DataTableInstance, DataTableRow, WithFeatures } from './types'

type OptionalTable = Partial<
  DataTableInstance<WithFeatures<'rowPinningFeature'>, RowData>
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
