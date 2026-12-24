import {
  type Cell,
  type CellContext,
  type RowData,
  type TableFeatures,
  flexRender,
} from '@tanstack/react-table'
import type { ReactNode } from 'react'

import { narrowFeatures } from './features'
import { isGroupRow } from './rows'
import type { DataTableInstance } from './types'

type Renderer = ((context: object) => ReactNode) | undefined

interface GroupRenderers {
  /** From the `grouping` feature: the cell with the value of the group. */
  groupedCell?: Renderer
  aggregatedCell?: Renderer
}

interface GroupedCell {
  getIsGrouped: () => boolean
  getIsPlaceholder: () => boolean
}

interface CellContentProps<TFeatures extends TableFeatures, TData extends RowData> {
  table: DataTableInstance<TFeatures, TData>
  cell: Cell<TFeatures, TData>
}

/**
 * What a cell shows. The row of a group has the `original` of its first row, so
 * a column's `cell` would show the wrong data there. It shows `aggregatedCell`.
 */
export function CellContent<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  cell,
}: CellContentProps<TFeatures, TData>) {
  'use no memo'
  if (!isGroupRow(cell.row)) return <table.FlexRender cell={cell} />
  const { groupedCell, aggregatedCell } = narrowFeatures<GroupRenderers>(
    cell.column.columnDef,
  )
  const context: CellContext<TFeatures, TData> = cell.getContext()
  const { getIsGrouped, getIsPlaceholder } = narrowFeatures<GroupedCell>(cell)
  if (getIsGrouped.call(cell)) return flexRender(groupedCell, context)
  // The value of the group around this one.
  return getIsPlaceholder.call(cell) ? null : flexRender(aggregatedCell, context)
}
