import { textToCells } from '@ui-sdk/core'

import type { EditingColumnMeta } from '../features/editing'
import type { RangeEditingOptions } from '../features/range-editing'
import type { RejectedCell } from '../lib/cell-changes'
import { getCellText } from '../lib/cell-text'
import { type ParsedDraft, checkText, checkValue } from '../lib/editor'
import { narrowFeatures } from '../lib/features'
import { isGroupRow } from '../lib/rows'
import { getCoveredRowIds, getSpans } from '../lib/spans'
import type { SelectionCell, SelectionTable } from './copy-cells'
import { type EditedCell, type EditedTable, canEditCell, getEditor } from './edit-session'

/** How many cells took their value. The others are read-only, wrong or outside the table. */
export interface EditResult {
  done: number
  not: number
}

/** `isPlain` is for text that a grid copied. */
export type CellEdit = { cell: SelectionCell } & (
  | { text: string; isPlain?: boolean }
  | { value: unknown }
)

/** A block of cells, counted the way the selection counts them. */
export type CellBlock = ReturnType<SelectionTable['getCellSelectionBounds']>[number]

const range = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index)

/** The cells by position: the rows of every page, and the columns in view. */
function getCells(table: SelectionTable) {
  const rows = table.getRowsInDisplayOrder()
  const columnIds: string[] = []
  for (const [id, index] of Object.entries(table.getCellSelectionColumnIndexes())) {
    columnIds[index] = id
  }
  const at = (row: number, column: number): SelectionCell | undefined =>
    rows[row]?.getAllCellsByColumnId()[columnIds[column]]

  return {
    at,
    columnIds,
    /** Leaves out groups. */
    rows: (from: number, to = rows.length - 1) =>
      range(from, to).filter((row) => !isGroupRow(rows[row])),
    /** Leaves out columns such as checkboxes. */
    columns: (row: number, from: number, to = columnIds.length - 1) =>
      range(from, to).filter((column) => at(row, column)?.getCanSelect()),
  }
}

export function blockOf(table: SelectionTable, cell: SelectionCell): CellBlock {
  const row = cell.row.getDisplayIndex()
  const column = table.getCellSelectionColumnIndexes()[cell.column.id]
  return {
    minRowIndex: row,
    maxRowIndex: row,
    minColumnIndex: column,
    maxColumnIndex: column,
  }
}

/** The selected blocks, or the active cell. */
export function getBlocks(table: SelectionTable, active?: SelectionCell) {
  const selected = table.getCellSelectionBounds()
  return selected.length === 0 && active?.getCanSelect()
    ? [blockOf(table, active)]
    : selected
}

/** A merged cell counts once, in its first row and column. */
const isCovered = (cell: SelectionCell) => {
  const { rowSpan, colSpan } = getSpans(cell)
  return rowSpan === 0 || colSpan === 0
}

function getSelectedCells(table: SelectionTable, active?: SelectionCell) {
  const cells = getCells(table)
  return getBlocks(table, active).flatMap((block) =>
    range(block.minRowIndex, block.maxRowIndex).flatMap((row) =>
      range(block.minColumnIndex, block.maxColumnIndex).flatMap((column) => {
        const cell = cells.at(row, column)
        return cell?.getCanSelect() && !isCovered(cell) ? cell : []
      }),
    ),
  )
}

/** A schema that throws has no message of its own. */
function check(run: () => ParsedDraft | Promise<ParsedDraft>) {
  const failed: ParsedDraft = { error: 'checkFailed' }
  try {
    const result = run()
    return 'then' in result ? result.catch(() => failed) : result
  } catch {
    return failed
  }
}

/** Waits only when a schema does, so other changes show right away. */
const settle = async (results: (ParsedDraft | Promise<ParsedDraft>)[]) =>
  results.some((result) => 'then' in result)
    ? Promise.all(results.map(async (result) => result))
    : (results as ParsedDraft[])

/**
 * Every change of several cells is checked here: `canEdit`, the editor and the
 * schema of each cell decide.
 */
export async function checkEdits(table: SelectionTable, edits: CellEdit[]) {
  const { rowsById } = narrowFeatures<EditedTable>(table).getCoreRowModel()
  const readOnly: SelectionCell[] = []
  const checked = edits.flatMap((edit) => {
    const cell = narrowFeatures<EditedCell>(edit.cell)
    const editor = getEditor(cell)
    const rowIds = getCoveredRowIds(cell)
    const canEdit = rowIds.every((id) =>
      canEditCell(rowsById[id]?.getAllCellsByColumnId()[cell.column.id]),
    )
    if (!editor || !canEdit) {
      readOnly.push(edit.cell)
      return []
    }
    const result = check(() =>
      'value' in edit
        ? checkValue(editor, edit.value)
        : checkText(editor, edit.text, edit.isPlain ?? false, cell.getValue()),
    )
    return { rowIds, columnId: cell.column.id, result }
  })
  const settled = await settle(checked.map(({ result }) => result))

  const rejected: RejectedCell[] = []
  const values = checked.flatMap(({ rowIds, columnId }, index) => {
    const result = settled[index]
    if ('error' in result) {
      rejected.push({ rowId: rowIds[0], columnId, error: result.error })
      return []
    }
    return rowIds.map((rowId) => ({ rowId, columnId, value: result.value }))
  })
  return { values, rejected, readOnly }
}

/** Saves what fits as one step of undo, and marks the cells that don't fit. */
async function editCells(
  table: SelectionTable,
  edits: CellEdit[],
  skipped = 0,
): Promise<EditResult> {
  const { cellChanges } = narrowFeatures<EditedTable>(table)
  const { values, rejected, readOnly } = await checkEdits(table, edits)
  cellChanges.reject(rejected)
  void cellChanges.change(values)
  const not = rejected.length + readOnly.length
  return { done: edits.length - not, not: not + skipped }
}

/** Changes every selected cell to what typing `text` would give. */
export const setCells = (table: SelectionTable, text: string, active?: SelectionCell) =>
  editCells(
    table,
    getSelectedCells(table, active).map((cell) => ({ cell, text })),
  )

export const clearCells = (table: SelectionTable, active?: SelectionCell) =>
  setCells(table, '', active)

// Leaves out what binary numbers add, such as in 110.00000000000001.
const DIGITS = 12

/** Raises the selected numbers by a percentage, or lowers them by a negative one. */
export function changeByPercent(table: SelectionTable, percent: number) {
  const selected = getSelectedCells(table)
  const edits = selected.flatMap((cell) => {
    const value = cell.getValue()
    const isNumber = getEditor(narrowFeatures<EditedCell>(cell))?.variant === 'number'
    if (!isNumber || typeof value !== 'number') return []
    return { cell, value: Number((value * (1 + percent / 100)).toPrecision(DIGITS)) }
  })
  return editCells(table, edits, selected.length - edits.length)
}

function getFill(table: SelectionTable, source: CellBlock, target: CellBlock) {
  const cells = getCells(table)
  const rows = cells.rows(target.minRowIndex, target.maxRowIndex)
  const columns = cells.columns(rows[0], target.minColumnIndex, target.maxColumnIndex)
  const isInside = (index: number, min: number, max: number) =>
    index >= min && index <= max
  const repeat = (all: number[], min: number, max: number) => {
    const from = all.filter((index) => isInside(index, min, max))
    const start = all.indexOf(from[0])
    const { length } = from
    return all.map((_, index) => from[(((index - start) % length) + length) % length])
  }
  const sourceRows = repeat(rows, source.minRowIndex, source.maxRowIndex)
  const sourceColumns = repeat(columns, source.minColumnIndex, source.maxColumnIndex)

  return rows.flatMap((row, r) =>
    columns.flatMap((column, c): CellEdit[] => {
      const isSource =
        isInside(row, source.minRowIndex, source.maxRowIndex) &&
        isInside(column, source.minColumnIndex, source.maxColumnIndex)
      const cell = cells.at(row, column)
      const from = cells.at(sourceRows[r], sourceColumns[c])
      if (isSource || !from || !cell?.getCanSelect() || isCovered(cell)) return []
      return column === sourceColumns[c]
        ? [{ cell, value: from.getValue() }]
        : [{ cell, text: getCellText(from), isPlain: true }]
    }),
  )
}

/** Repeats the cells of `source` in the rest of `target`, which is around it. */
export const fillCells = (table: SelectionTable, source: CellBlock, target: CellBlock) =>
  editCells(table, getFill(table, source, target))

/** Repeats the first row or column of each selected block in the rest of it. */
export function fillSelection(table: SelectionTable, direction: 'down' | 'right') {
  const edits = getBlocks(table).flatMap((block) => {
    const first =
      direction === 'down'
        ? { maxRowIndex: block.minRowIndex }
        : { maxColumnIndex: block.minColumnIndex }
    return getFill(table, { ...block, ...first }, block)
  })
  return editCells(table, edits)
}

interface PasteOptions {
  /** Where to paste when nothing is selected. */
  active?: SelectionCell
  /** Whether a grid copied the text. */
  isPlain?: boolean
}

/**
 * Pastes text from a spreadsheet at the first selected cell. One value goes in every
 * selected cell, and a block repeats when the selection is a multiple of it.
 */
export async function pasteCells(
  table: SelectionTable,
  text: string,
  { active, isPlain }: PasteOptions = {},
): Promise<EditResult> {
  // A spreadsheet ends its text with a line break. A grid doesn't, so one at the end
  // of its text is an empty cell.
  const lines = textToCells(isPlain ? `${text}\n` : text)
  const width = lines.reduce((most, line) => Math.max(most, line.length), 0)
  if (lines.length === 1 && width === 1) {
    const selected = getSelectedCells(table, active)
    return editCells(
      table,
      selected.map((cell) => ({ cell, text: lines[0][0], isPlain })),
    )
  }

  const cells = getCells(table)
  const blocks = getBlocks(table, active)
  if (blocks.length === 0) return { done: 0, not: 0 }
  const rows = cells.rows(Math.min(...blocks.map(({ minRowIndex }) => minRowIndex)))
  const columns = cells.columns(
    rows[0],
    Math.min(...blocks.map(({ minColumnIndex }) => minColumnIndex)),
  )
  const [{ maxRowIndex, maxColumnIndex }] = blocks
  const selectedRows = rows.filter((row) => row <= maxRowIndex).length
  const selectedColumns = columns.filter((column) => column <= maxColumnIndex).length
  const repeats =
    blocks.length === 1 &&
    selectedRows % lines.length === 0 &&
    selectedColumns % width === 0
  const height = repeats ? selectedRows : lines.length
  const across = repeats ? selectedColumns : width

  let outside = 0
  const edits: CellEdit[] = []
  for (let r = 0; r < Math.min(height, rows.length); r++) {
    const line = lines[r % lines.length]
    for (let c = 0; c < across; c++) {
      const value = line[c % width]
      if (value === undefined) continue
      const cell = cells.at(rows[r], columns[c])
      if (!cell?.getCanSelect()) outside++
      else if (!isCovered(cell)) edits.push({ cell, text: value, isPlain })
    }
  }
  const last = {
    row: rows[Math.min(height, rows.length) - 1],
    column: columns[Math.min(across, columns.length) - 1],
  }
  const from = cells.at(rows[0], columns[0])
  const to = cells.at(last.row, last.column)
  if (from && to) {
    table.setCellSelection([
      {
        anchorRowId: from.row.id,
        anchorColumnId: from.column.id,
        focusRowId: to.row.id,
        focusColumnId: to.column.id,
      },
    ])
  }
  const columnIds = columns.map((column) => cells.columnIds[column])
  const added = await addRows(table, lines.slice(repeats ? height : rows.length), {
    columnIds,
    isPlain,
  })
  const result = await editCells(table, edits, outside)
  return { done: result.done + added.done, not: result.not + added.not }
}

/** Hands the lines below the last row to the app, when it takes them. */
async function addRows(
  table: SelectionTable,
  lines: string[][],
  { columnIds, isPlain = false }: { columnIds: string[]; isPlain?: boolean },
): Promise<EditResult> {
  const { onRowsPaste } = narrowFeatures<RangeEditingOptions>(table.options)
  const count = lines.reduce((sum, line) => sum + line.length, 0)
  if (!onRowsPaste || count === 0) return { done: 0, not: count }
  const values = lines.flatMap((line, row) =>
    line.flatMap((text, column) => {
      const columnId = columnIds[column]
      const { meta } = (table.getColumn(columnId)?.columnDef ?? {}) as {
        meta?: EditingColumnMeta
      }
      const editor = meta?.editor
      if (!editor) return []
      return {
        row,
        columnId,
        result: check(() => checkText(editor, text, isPlain, null)),
      }
    }),
  )
  const settled = await settle(values.map(({ result }) => result))
  const rows: Record<string, unknown>[] = lines.map(() => ({}))
  let done = 0
  settled.forEach((result, index) => {
    if ('error' in result) return
    const { row, columnId } = values[index]
    rows[row][columnId] = result.value
    done++
  })
  onRowsPaste(rows)
  return { done, not: count - done }
}
