import type { Cell, RowData } from '@tanstack/react-table'
import { cellsToText } from '@ui-sdk/core'

import { getCellText } from '../lib/cell-text'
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

export function writeCells(clipboard: DataTransfer, text: string[][]) {
  clipboard.setData('text/plain', cellsToText(text))
  clipboard.setData('text/html', toHtml(text))
}

// Excel turns these into a number or a formula: `007`, a long card number, `=A1`.
// Plain text has no way to say so, and -5 and +44 stay as they are in both.
const KEPT_AS_TEXT = /^(?:0\d+$|\d{16,}$|\s*(?:[=@]|[+-](?![\d.,\s]+$)))/

const toHtml = (text: string[][]) =>
  `<meta charset="utf-8"><table>${text
    .map((line) => `<tr>${line.map(toHtmlCell).join('')}</tr>`)
    .join('')}</table>`

function toHtmlCell(text: string) {
  const style = KEPT_AS_TEXT.test(text)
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
