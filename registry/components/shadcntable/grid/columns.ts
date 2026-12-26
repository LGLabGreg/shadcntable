import type { RowData, TableFeatures } from '@tanstack/react-table'

import { type LayoutColumn, getHeaderRows } from '../lib/columns'
import type { DataTableInstance } from '../lib/types'
import { type GridModelSource, headerRowId } from './model'

/** Changes when a column is added, removed, moved or pinned. */
export const getColumnsKey = (columns: LayoutColumn[]) =>
  columns.map(({ id, pinned }) => `${id}:${pinned}`).join('|')

export function getGridHeaders<TFeatures extends TableFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
) {
  return getHeaderRows(table).map(({ id, cells }) => ({
    rowId: headerRowId(id),
    cells,
  })) satisfies GridModelSource['headers']
}
