import type { RowData, TableFeatures } from '@tanstack/react-table'

import { narrowFeatures } from '../lib/features'
import { isGroupRow } from '../lib/rows'
import type { DataTableInstance, DataTableRow } from '../lib/types'

/**
 * When a cell redraws:
 * - `value`: its own value changed. Cells without a `cell` renderer do this.
 * - `row`: its row changed, or anything in the table's state did.
 * - `table`: any data changed.
 */
export type CellRedraw = 'value' | 'row' | 'table'

const marks = new WeakMap<object, CellRedraw>()

/**
 * Marks a `cell` renderer that shows nothing but its own value, so it doesn't
 * redraw when another field of its row changes. Whatever else it reads,
 * including `row.original` in a click handler, can be out of date.
 *
 * @example
 * cell: valueCell(({ getValue }) => <Badge>{getValue()}</Badge>)
 */
export function valueCell<TRender extends object>(render: TRender): TRender {
  marks.set(render, 'value')
  return render
}

/**
 * Marks a `cell` renderer that reads other rows, such as a share of the total,
 * so it redraws whenever the data changes.
 *
 * @example
 * cell: tableCell(({ row, table }) => <Share row={row} table={table} />)
 */
export function tableCell<TRender extends object>(render: TRender): TRender {
  marks.set(render, 'table')
  return render
}

/** Finds how each column's cells redraw. */
export function getColumnRedraws<TFeatures extends TableFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
) {
  const usesOwnDefault = !!table.options.defaultColumn?.cell
  const defaultCell = table.getDefaultColumnDef().cell

  return (columnDef: object = {}): CellRedraw => {
    const { cell: render, meta } = narrowFeatures<DrawnColumn>(columnDef)
    // Whether it can change depends on its row, and a checkbox shows it.
    const { canEdit, isAlwaysOpen } = meta?.editor ?? {}
    if ((canEdit || isAlwaysOpen) && marks.get(render as object) !== 'table') return 'row'
    if (render === defaultCell && !usesOwnDefault) return 'value'
    if (render === null || (typeof render !== 'function' && typeof render !== 'object')) {
      return 'value'
    }
    return marks.get(render) ?? 'row'
  }
}

interface DrawnColumn {
  cell?: unknown
  meta?: { editor?: { canEdit?: unknown; isAlwaysOpen?: boolean } }
}

/** What a row was drawn from. */
export interface RowSnapshot<TFeatures extends TableFeatures, TData extends RowData> {
  row: DataTableRow<TFeatures, TData>
  state: object
  options: object
}

export function isSameRow<TFeatures extends TableFeatures, TData extends RowData>(
  a: RowSnapshot<TFeatures, TData>,
  b: RowSnapshot<TFeatures, TData>,
) {
  // TanStack makes new row objects for every change of the data. The rows that
  // didn't change keep their `original`.
  return (
    a.state === b.state &&
    a.options === b.options &&
    (a.row === b.row ||
      (a.row.original === b.row.original &&
        a.row.id === b.row.id &&
        a.row.index === b.row.index &&
        a.row.depth === b.row.depth &&
        a.row.subRows.length === 0 &&
        b.row.subRows.length === 0))
  )
}

// Options that don't change what a cell shows. `data` is compared row by row, and
// the functions run when something happens, always in their latest version.
const NOT_DRAWN =
  /^(data|state|initialState|atoms|features|key|on[A-Z].*|getRowId|getSubRows)$/

/** The options a `cell` renderer can depend on, such as `meta` and `enableRowSelection`. */
export function getDrawnOptions(options: object): Map<string, unknown> {
  const drawn = new Map(Object.entries(options).filter(([name]) => !NOT_DRAWN.test(name)))
  // Without it, the editors that always show are disabled.
  return drawn.set('isEditable', !!(options as { onCellsChange?: unknown }).onCellsChange)
}

export function isSameOptions(a: Map<string, unknown>, b: Map<string, unknown>) {
  return isSameMap(a, b, (before, after) => {
    if (Object.is(before, after)) return true
    // `meta` and `defaultColumn` are often written inline.
    return (
      isPlainObject(before) &&
      isPlainObject(after) &&
      isSameMap(
        new Map(Object.entries(before)),
        new Map(Object.entries(after)),
        Object.is,
      )
    )
  })
}

/** The state a `cell` renderer can depend on. Selected cells only change their look. */
export function getDrawnState(state: object): Map<string, unknown> {
  return new Map(Object.entries(state).filter(([name]) => name !== 'cellSelection'))
}

export const isSameState = (a: Map<string, unknown>, b: Map<string, unknown>) =>
  isSameMap(a, b, Object.is)

function isSameMap(
  a: Map<string, unknown>,
  b: Map<string, unknown>,
  isSame: (before: unknown, after: unknown) => boolean,
) {
  return (
    a.size === b.size &&
    [...a].every(([key, value]) => b.has(key) && isSame(value, b.get(key)))
  )
}

const isPlainObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

interface GroupedCell {
  row: object
  getIsPlaceholder?: () => boolean
}

/** How grouping draws a cell, which can change while its value stays the same. */
export function getCellKind(cell: object) {
  const { row, getIsPlaceholder } = narrowFeatures<GroupedCell>(cell)
  if (isGroupRow(row)) return 'group'
  return getIsPlaceholder?.call(cell) ? 'placeholder' : 'plain'
}
