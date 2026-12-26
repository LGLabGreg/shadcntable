import type { Cell, RowData } from '@tanstack/react-table'

import { narrowFeatures } from './features'
import type { DataTableInstance, WithFeatures } from './types'

type SpanningTable = DataTableInstance<WithFeatures<'cellSpanningFeature'>, RowData>
type SpanIndex = ReturnType<SpanningTable['getCellSpanIndex']>

/** A cell that covers several rows or columns, by position. */
export interface CellSpan {
  row: number
  column: number
  rowSpan: number
  colSpan: number
}

/** Finds the merged cell at a row and column of the page. */
export type FindSpan = (row: number, column: number) => CellSpan | undefined

const finders = new WeakMap<SpanIndex, FindSpan | null>()

/**
 * Finds merged cells, or nothing when no cell is merged. Rows count from the
 * first one shown, with the pinned ones. It stays the same until a merge changes.
 */
export function getFindSpan(table: object) {
  const index = narrowFeatures<Partial<SpanningTable>>(table).getCellSpanIndex?.()
  if (!index) return undefined
  let find = finders.get(index)
  if (find === undefined) {
    find = createFindSpan(index)
    finders.set(index, find)
  }
  return find ?? undefined
}

function createFindSpan({ rowSpans, colSpans, columnIndexes }: SpanIndex) {
  if (colSpans.length === 0 && Object.keys(rowSpans).length === 0) return null
  const columnIds: string[] = []
  for (const [id, index] of Object.entries(columnIndexes)) columnIds[index] = id

  // A covered cell has a span of 0, and the cell that covers it comes before.
  const find: FindSpan = (row, column) => {
    const across = colSpans[row]
    let first = column
    while (across?.[first] === 0) first--
    const down = rowSpans[columnIds[first]]
    let top = row
    while (down?.[top] === 0) top--
    const colSpan = across?.[first] ?? 1
    const rowSpan = down?.[top] ?? 1
    return colSpan > 1 || rowSpan > 1
      ? { row: top, column: first, rowSpan, colSpan }
      : undefined
  }
  return find
}

/** How many rows and columns a cell covers. Both are 1, unless cells are merged. */
export function getSpans(cell: object) {
  const { getRowSpan, getColSpan } =
    narrowFeatures<Partial<Cell<WithFeatures<'cellSpanningFeature'>, RowData>>>(cell)
  return { rowSpan: getRowSpan?.call(cell) ?? 1, colSpan: getColSpan?.call(cell) ?? 1 }
}

/** The rows a cell covers, with its own row first. */
export function getCoveredRowIds(cell: object): string[] {
  const { row, table } = narrowFeatures<{
    row: { id: string }
    table: Partial<SpanningTable>
  }>(cell)
  const { rowSpan } = getSpans(cell)
  const rows = rowSpan > 1 ? table.getCellSpanIndex?.().rows : undefined
  if (!rows) return [row.id]
  const first = rows.findIndex(({ id }) => id === row.id)
  return rows.slice(first, first + rowSpan).map(({ id }) => id)
}

/** Whether a column can merge rows. Their height has to be known for that. */
export const hasRowSpans = (table: object) => {
  const { getCellSpanIndex, getAllLeafColumns } =
    narrowFeatures<Partial<SpanningTable>>(table)
  return (
    !!getCellSpanIndex &&
    !!getAllLeafColumns?.call(table).some(({ columnDef }) => columnDef.spanRows)
  )
}
