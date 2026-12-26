import type { Cell, RowData } from '@tanstack/react-table'
import { cellsToText } from '@ui-sdk/core'

import { getCellText, isFormula } from '../lib/cell-text'
import { narrowFeatures } from '../lib/features'
import type { DataTableInstance, WithFeatures } from '../lib/types'

export type SelectionFeatures = WithFeatures<'cellSelectionFeature'>
export type SelectionTable = DataTableInstance<SelectionFeatures, RowData>
export type SelectionCell = Cell<SelectionFeatures, RowData>

type OptionalSpans = Partial<Cell<WithFeatures<'cellSpanningFeature'>, RowData>>

/**
 * The selected cells as rows of text. Several ranges become one block of all their
 * rows and columns, with the cells between them left empty.
 */
export function getSelectedText(table: SelectionTable) {
  const rows = table.getRowsInDisplayOrder()
  const columnIds: string[] = []
  for (const [id, index] of Object.entries(table.getCellSelectionColumnIndexes())) {
    columnIds[index] = id
  }

  const lines = new Map<number, Map<number, string>>()
  const usedColumns = new Set<number>()
  let count = 0
  for (const bounds of table.getCellSelectionBounds()) {
    for (let row = bounds.minRowIndex; row <= bounds.maxRowIndex; row++) {
      const cells = rows[row].getAllCellsByColumnId()
      for (let col = bounds.minColumnIndex; col <= bounds.maxColumnIndex; col++) {
        const cell = cells[columnIds[col]]
        if (!cell?.getCanSelect()) continue
        const { getIsCovered } = narrowFeatures<OptionalSpans>(cell)
        // A merged cell gives its value once, in its first row and column.
        const isCovered = getIsCovered?.call(cell) ?? false
        const line = lines.get(row) ?? new Map<number, string>()
        lines.set(row, line.set(col, isCovered ? '' : getCellText(cell)))
        usedColumns.add(col)
        if (!isCovered) count++
      }
    }
  }

  const inOrder = (a: number, b: number) => a - b
  const columns = [...usedColumns].sort(inOrder)
  return {
    count,
    text: [...lines.keys()]
      .sort(inOrder)
      .map((row) => columns.map((column) => lines.get(row)?.get(column) ?? '')),
  }
}

/** What goes on the clipboard, by type. */
export const toClipboard = (text: string[][]) => ({
  'text/plain': cellsToText(text),
  'text/html': toHtml(text),
})

// Tells a grid that numbers and dates are written the way `toText` does.
const COPIED = 'data-shadcntable'

/** Whether a grid copied this, going by the `text/html` on the clipboard. */
export const isCopiedCells = (html: string) => html.includes(COPIED)

/** The active cell when nothing is selected. */
export function getCopiedText(table: SelectionTable, active: SelectionCell | undefined) {
  const selected = getSelectedText(table)
  return selected.count === 0 && active?.getCanSelect()
    ? { count: 1, text: [[getCellText(active)]] }
    : selected
}

// Excel turns these into another number: `007`, and a long card number. It runs a
// formula. Plain text has no way to say so.
const LOSES_DIGITS = /^(?:0\d+|\d{16,})$/

const toHtml = (text: string[][]) =>
  `<meta charset="utf-8"><table ${COPIED}="">${text
    .map((line) => `<tr>${line.map(toHtmlCell).join('')}</tr>`)
    .join('')}</table>`

function toHtmlCell(text: string) {
  const style =
    LOSES_DIGITS.test(text) || isFormula(text)
      ? ` style='white-space:pre-wrap;mso-number-format:"\\@"'`
      : ' style="white-space:pre-wrap"'
  const html = text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    // Without the style, Excel starts a new cell at a line break.
    .replaceAll(/\r\n?|\n/g, '<br style="mso-data-placement:same-cell">')
  return `<td${style}>${html}</td>`
}
