import type { Cell, RowData, TableFeatures } from '@tanstack/react-table'

import { type BaseFeatures, narrowFeatures } from './features'

/** The text of a cell for a spreadsheet: `meta.exportValue`, or else the raw value. */
export function getCellText<TFeatures extends TableFeatures, TData extends RowData>(
  cell: Cell<TFeatures, TData>,
) {
  const { column, row } = narrowFeatures<Cell<BaseFeatures, RowData>>(cell)
  const value = column.accessorFn ? cell.getValue() : undefined
  const { meta } = column.columnDef
  return toText(meta?.exportValue ? meta.exportValue(value, row.original) : value)
}

/** Writes dates and numbers in a way every spreadsheet reads as dates and numbers. */
function toText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return dateToText(value)
  if (Array.isArray(value)) return value.map(toText).join(', ')
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'bigint') return String(value)
  try {
    return JSON.stringify(value) ?? ''
  } catch {
    // An object that holds itself, or a bigint. Its name is all there is to copy.
    // oxlint-disable-next-line typescript/no-base-to-string
    return String(value)
  }
}

function dateToText(date: Date) {
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part: number, length = 2) => String(part).padStart(length, '0')
  const day = [
    pad(date.getFullYear(), 4),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-')
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()]
  return time.some(Boolean) ? `${day} ${time.map((part) => pad(part)).join(':')}` : day
}
