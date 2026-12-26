import type {
  Cell,
  CellData,
  Column,
  RowData,
  TableFeatures,
} from '@tanstack/react-table'

import { type BaseFeatures, narrowFeatures } from './features'

/** What a column gives to a spreadsheet: `meta.exportValue`, or else the raw value. */
export function getExportValue(column: object, value: unknown, row: unknown): unknown {
  const { accessorFn, columnDef } = narrowFeatures<Column<BaseFeatures, RowData>>(column)
  const raw = accessorFn ? value : undefined
  return columnDef.meta?.exportValue ? columnDef.meta.exportValue(raw, row) : raw
}

/** The text of a cell for a spreadsheet. */
export function getCellText<
  TFeatures extends TableFeatures,
  TData extends RowData,
  TValue extends CellData,
>(cell: Cell<TFeatures, TData, TValue>) {
  const { column, row } = narrowFeatures<Cell<BaseFeatures, RowData>>(cell)
  const value = column.accessorFn ? cell.getValue() : undefined
  return toText(getExportValue(column, value, row.original))
}

// `＝`, `＋`, `－` and `＠` do the same as `=`, `+`, `-` and `@` in some languages.
const FORMULA = /^(?:[\t\r]|\s*(?:[=@＝＠]|[+\-＋－](?![\d.,\s]+(?:e[+-]?\d+)?$)))/i

/** Whether a spreadsheet can run the text as a formula. Numbers such as -5 and +44 can't. */
export const isFormula = (text: string) => FORMULA.test(text)

/** Writes dates and numbers in a way every spreadsheet reads as dates and numbers. */
export function toText(value: unknown): string {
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

export function dateToText(date: Date) {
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
