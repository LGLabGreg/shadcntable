import type { FindSpan } from '../lib/spans'

/** A cell named by its row and column, so it stays the same cell after a sort. */
export interface GridPlace {
  rowId: string
  /** The first column, for a cell that covers several. */
  columnId: string
}

/** A header, detail panel or merged cell. */
export interface GridSpan {
  /** The first column it covers. */
  start: number
  /** How many columns it covers. */
  span: number
  /** The empty space above a header that belongs to no group. */
  isPlaceholder: boolean
  /** The first row it covers, for a cell that covers several. */
  row?: number
  rowSpan?: number
}

export interface GridModelSource {
  /** One list per header row, from left to right. */
  headers: { rowId: string; cells: GridSpan[] }[]
  rowCount: number
  getRowId: (index: number) => string
  /** Whether one cell fills the row, as in a detail panel. */
  isDetail: (index: number) => boolean
  /** The merged cell at a position. Rows count like `getRowId`. */
  findSpan?: FindSpan
  columnIds: string[]
  /** Pixels taken by the pinned columns on each side. */
  pinnedStart: number
  pinnedEnd: number
  isPinned: (column: number) => boolean
}

/**
 * The shape of the grid: which row and column sits where. Row 0 is the first
 * header row. The first body row comes after the last header row.
 */
export interface GridModel extends GridModelSource {
  rowIndex: (rowId: string) => number
  columnIndex: (columnId: string) => number
  /** The header, detail panel or merged cell at a position, with what it covers. */
  spanAt: (row: number, column: number) => GridSpan | undefined
  /** The place at a position, or the cell that covers it. */
  placeAt: (row: number, column: number) => GridPlace | null
  rowIdAt: (row: number) => string | undefined
  totalRows: number
}

// Header rows and body rows can have the same id, so header rows get a prefix.
export const headerRowId = (id: string) => `header:${id}`

export const samePlace = (a: GridPlace | null, b: GridPlace | null) =>
  a?.rowId === b?.rowId && a?.columnId === b?.columnId

export const placeKey = (rowId: string, columnId: string) => `${rowId}|${columnId}`

export function createGridModel(source: GridModelSource): GridModel {
  const { headers, rowCount, getRowId, isDetail, findSpan, columnIds } = source
  const detail = { start: 0, span: columnIds.length, isPlaceholder: false }
  // Built on first use, since it reads every row.
  let rowIndexes: Map<string, number> | undefined

  const model: GridModel = {
    ...source,
    totalRows: headers.length + rowCount,
    rowIndex(rowId) {
      const header = headers.findIndex((row) => row.rowId === rowId)
      if (header !== -1) return header
      if (!rowIndexes) {
        rowIndexes = new Map()
        for (let index = 0; index < rowCount; index++) {
          rowIndexes.set(getRowId(index), index)
        }
      }
      const index = rowIndexes.get(rowId)
      return index === undefined ? -1 : headers.length + index
    },
    columnIndex: (columnId) => columnIds.indexOf(columnId),
    spanAt(row, column) {
      const index = row - headers.length
      if (index >= rowCount) return undefined
      if (index >= 0) {
        if (isDetail(index)) return detail
        const merged = findSpan?.(index, column)
        return (
          merged && {
            start: merged.column,
            span: merged.colSpan,
            isPlaceholder: false,
            row: headers.length + merged.row,
            rowSpan: merged.rowSpan,
          }
        )
      }
      return headers[row]?.cells.find(
        ({ start, span }) => column >= start && column < start + span,
      )
    },
    rowIdAt(row) {
      if (row < 0 || row >= model.totalRows) return undefined
      return headers[row]?.rowId ?? getRowId(row - headers.length)
    },
    placeAt(row, column) {
      const span = model.spanAt(row, column)
      const rowId = model.rowIdAt(span?.row ?? row)
      const columnId = columnIds[span?.start ?? column]
      return rowId === undefined || columnId === undefined ? null : { rowId, columnId }
    },
  }
  return model
}

/** The cell at a position, or the first header below an empty space. */
export function findCell(model: GridModel, row: number, column: number) {
  let at = row
  while (model.spanAt(at, column)?.isPlaceholder) at++
  return model.placeAt(at, column)
}

/**
 * Where to go when a cell is gone: the next row that is still there, then the
 * one before, then the same position. A hidden column works the same way.
 */
export function findNeighbour(
  before: GridModel,
  after: GridModel,
  place: GridPlace,
): GridPlace | null {
  const column = surviving(
    before.columnIndex(place.columnId),
    before.columnIds.length,
    (index) => after.columnIndex(before.columnIds[index]),
    after.columnIds.length,
  )
  const row = surviving(
    before.rowIndex(place.rowId),
    before.totalRows,
    (index) => {
      const id = before.rowIdAt(index)
      return id === undefined ? -1 : after.rowIndex(id)
    },
    after.totalRows,
    before.headers.length,
  )
  return findCell(after, row, column)
}

function surviving(
  from: number,
  count: number,
  find: (index: number) => number,
  countAfter: number,
  first = 0,
) {
  for (let index = Math.max(from, 0); index < count; index++) {
    const found = find(index)
    if (found !== -1) return found
  }
  for (let index = from - 1; index >= first; index--) {
    const found = find(index)
    if (found !== -1) return found
  }
  return Math.max(0, Math.min(from, countAfter - 1))
}
