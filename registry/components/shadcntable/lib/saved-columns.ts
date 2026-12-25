import type { ColumnPinningState, RowData } from '@tanstack/react-table'

import { narrowFeatures } from './features'
import type { DataTableInstance, WithFeatures } from './types'

/** The widths, order, pinned places and visibility of the columns, as plain JSON. */
export interface SavedColumns {
  /** Empty when no column was moved. */
  columnOrder?: string[]
  columnPinning?: ColumnPinningState
  /** Only the columns that someone showed or hid. */
  columnVisibility?: Record<string, boolean>
  columnSizing?: Record<string, number>
}

type ColumnsTable = DataTableInstance<
  WithFeatures<
    | 'columnOrderingFeature'
    | 'columnPinningFeature'
    | 'columnVisibilityFeature'
    | 'columnSizingFeature'
  >,
  RowData
>

export const asList = (json: unknown): unknown[] => (Array.isArray(json) ? json : [])
export const asRecord = (json: unknown): Record<string, unknown> =>
  typeof json === 'object' && json !== null ? { ...json } : {}

/** The ids of the columns, in the order of their definitions. */
export const getColumnIds = (table: object) =>
  narrowFeatures<ColumnsTable>(table)
    .getAllFlatColumns()
    .filter(({ columns }) => columns.length === 0)
    .map(({ id }) => id)

/** The ids in JSON that the table has a column for. */
export const parseIds = (json: unknown, ids: string[]) => [
  ...new Set(asList(json).flatMap((id) => ids.filter((known) => known === id))),
]

/** The entries in JSON of the table's columns, in the order of their definitions. */
const parseEntries = <TValue>(
  json: unknown,
  ids: string[],
  isValue: (value: unknown, id: string) => value is TValue,
): Record<string, TValue> => {
  const record = asRecord(json)
  return Object.fromEntries(
    ids.flatMap((id) => {
      const value = record[id]
      return isValue(value, id) ? [[id, value]] : []
    }),
  )
}

/** The saved columns as this table can use them: without the ones that don't exist. */
function parseColumns(table: ColumnsTable, json: object): Required<SavedColumns> {
  const saved = asRecord(json)
  const ids = getColumnIds(table)
  // A column that is new in the app goes after the others.
  const order = [...new Set([...parseIds(saved.columnOrder, ids), ...ids])]
  const pinning = asRecord(saved.columnPinning)
  const start = parseIds(pinning.start, ids)
  const isShownAtFirst = (id: string) => table.initialState.columnVisibility?.[id] ?? true

  return {
    columnOrder: order.every((id, index) => id === ids[index]) ? [] : order,
    columnPinning: {
      start,
      end: parseIds(pinning.end, ids).filter((id) => !start.includes(id)),
    },
    columnVisibility: parseEntries(
      saved.columnVisibility,
      ids,
      (value, id): value is boolean =>
        typeof value === 'boolean' && value !== isShownAtFirst(id),
    ),
    columnSizing: parseEntries(
      saved.columnSizing,
      ids,
      (value): value is number => typeof value === 'number' && value > 0,
    ),
  }
}

/** Keeps the parts that are in `json`, and that the table has a feature for. */
export function pickParts<TParts extends object>(
  table: object,
  json: object,
  parts: TParts,
): Partial<TParts> {
  const state = narrowFeatures<ColumnsTable>(table).store.get()
  const entries = Object.entries(parts).filter(([part]) => part in json && part in state)
  return Object.fromEntries(entries) as Partial<TParts>
}

/** The columns in `json` in a form that can be compared. */
export const cleanColumns = (table: object, json: object): SavedColumns =>
  pickParts(table, json, parseColumns(narrowFeatures<ColumnsTable>(table), json))

/** Puts saved columns back in the table. Parts that aren't in `json` stay as they are. */
export function applyColumns(table: object, json: object) {
  const target = narrowFeatures<ColumnsTable>(table)
  const { columnOrder, columnPinning, columnVisibility, columnSizing } = cleanColumns(
    table,
    json,
  )
  if (columnOrder) target.setColumnOrder(columnOrder)
  if (columnPinning) target.setColumnPinning(columnPinning)
  if (columnSizing) target.setColumnSizing(columnSizing)
  if (columnVisibility)
    target.setColumnVisibility({
      ...target.initialState.columnVisibility,
      ...columnVisibility,
    })
}
