import {
  aggregationFn_count,
  aggregationFn_max,
  aggregationFn_mean,
  aggregationFn_min,
  aggregationFn_sum,
} from '@tanstack/react-table'

import { toText } from './cell-text'

export type PivotFunction = 'sum' | 'count' | 'mean' | 'min' | 'max'

interface Aggregation {
  // These functions read nothing else of what TanStack gives them.
  aggregate(context: {
    rows: readonly PivotSourceRow[]
    getValue(row: PivotSourceRow): unknown
  }): unknown
}

const AGGREGATIONS: Record<PivotFunction, Aggregation> = {
  sum: aggregationFn_sum,
  count: aggregationFn_count,
  mean: aggregationFn_mean,
  min: aggregationFn_min,
  max: aggregationFn_max,
}

export interface PivotValue {
  /** The id of a column. */
  field: string
  fn: PivotFunction
}

/** Which columns make the rows, the columns and the values, as plain JSON. */
export interface PivotState {
  rows: string[]
  columns: string[]
  values: PivotValue[]
}

/** A row of your table. */
export interface PivotSourceRow {
  original: unknown
  getValue: (columnId: string) => unknown
}

/** A row of the result: a group, with the groups in it. */
export interface PivotRow {
  /** Such as `region:Europe>status:Paid`. */
  id: string
  /** The values of the row fields, down to this row. One is `undefined` if it's missing. */
  values: unknown[]
  subRows: PivotRow[]
  /** The rows of your table that it adds up. */
  sourceRows: PivotSourceRow[]
  /** The total of a value field, in all columns or in one of the generated ones. */
  getTotal: (value: PivotValue, columnId?: string) => unknown
}

/** A value of a column field, with the values of the next field below it. */
export interface PivotColumn {
  id: string
  value: unknown
  columns: PivotColumn[]
}

export interface PivotModel {
  /** Without fields and values that the table doesn't have. */
  pivot: PivotState
  rows: PivotRow[]
  columns: PivotColumn[]
  /** All rows together, for the last line. */
  total: PivotRow
  /** How many generated columns are over the limit, and left out. */
  hiddenColumns: number
}

const isFunction = (fn: unknown): fn is PivotFunction =>
  typeof fn === 'string' && Object.hasOwn(AGGREGATIONS, fn)

const asRecord = (json: unknown): Record<string, unknown> =>
  typeof json === 'object' && json !== null ? { ...json } : {}
const asList = (json: unknown): unknown[] => (Array.isArray(json) ? json : [])

/**
 * Reads pivot state from a link or from storage. Anything that isn't valid is left
 * out, also the columns that aren't in `ids`.
 */
export function parsePivot(json: unknown, ids?: readonly string[]): PivotState {
  const { rows, columns, values } = asRecord(json)
  const isField = (id: unknown): id is string =>
    typeof id === 'string' && (!ids || ids.includes(id))
  const parsed = asList(values)
    .map(asRecord)
    .flatMap(({ field, fn }) => (isField(field) && isFunction(fn) ? [{ field, fn }] : []))
  return {
    rows: [...new Set(asList(rows).filter(isField))],
    columns: [...new Set(asList(columns).filter(isField))],
    values: [...new Map(parsed.map((value) => [getValueId(value), value])).values()],
  }
}

/** Such as `amount:sum`. */
export const getValueId = ({ field, fn }: PivotValue) => `${field}:${fn}`

/** The value of a field. Empty text, and dates and numbers that aren't valid, are missing. */
function readValue(row: PivotSourceRow, field: string) {
  const value = row.getValue(field)
  const isMissing =
    value == null ||
    value === '' ||
    Number.isNaN(value) ||
    (value instanceof Date && Number.isNaN(value.getTime()))
  return isMissing ? undefined : value
}

// The same order on the server and in every browser.
const collator = new Intl.Collator('en', { numeric: true })

/** Numbers and dates by value, everything else as text, and missing values last. */
export function comparePivotValues(a: unknown, b: unknown) {
  if (a === undefined || b === undefined)
    return Number(a === undefined) - Number(b === undefined)
  if (typeof a === typeof b && (typeof a !== 'object' || a instanceof Date)) {
    if (typeof a !== 'string') return Number(a) - Number(b)
  }
  return collator.compare(toText(a), toText(b))
}

interface Group {
  id: string
  /** The values from the first field to this one. */
  values: unknown[]
  groups: Map<string, Group>
  rows: PivotSourceRow[]
}

const createGroup = (id = '', values: unknown[] = []): Group => ({
  id,
  values,
  groups: new Map(),
  rows: [],
})

/** The groups that a row belongs to, one for each field. New ones are added. */
function findGroups(root: Group, fields: string[], row: PivotSourceRow) {
  let parent = root
  return fields.map((field) => {
    const value = readValue(row, field)
    const text = value instanceof Date ? value.toISOString() : toText(value)
    // The signs that the ids use themselves.
    const key = text.replaceAll(/[%>]/g, encodeURIComponent)
    let group = parent.groups.get(key)
    if (!group) {
      const id = `${field}:${key}`
      group = createGroup(parent.id ? `${parent.id}>${id}` : id, [
        ...parent.values,
        value,
      ])
      parent.groups.set(key, group)
    }
    parent = group
    return group
  })
}

const sortGroups = ({ groups }: Group) =>
  [...groups.values()].toSorted((a, b) =>
    comparePivotValues(a.values.at(-1), b.values.at(-1)),
  )

/**
 * Adds up the rows by the values of their fields. It goes over the rows once, and
 * works out a total when something reads it first.
 */
export function createPivotModel(
  sourceRows: readonly PivotSourceRow[],
  pivot: PivotState,
  maxColumns: number,
): PivotModel {
  const rowRoot = createGroup()
  const columnRoot = createGroup()
  // The rows of each group, by generated column.
  const cells = new Map<Group, Map<string, PivotSourceRow[]>>()

  for (const row of sourceRows) {
    const column = findGroups(columnRoot, pivot.columns, row).at(-1)
    for (const group of [rowRoot, ...findGroups(rowRoot, pivot.rows, row)]) {
      group.rows.push(row)
      if (!column) continue
      let byColumn = cells.get(group)
      if (!byColumn) cells.set(group, (byColumn = new Map()))
      const cell = byColumn.get(column.id)
      if (cell) cell.push(row)
      else byColumn.set(column.id, [row])
    }
  }

  const toRow = (group: Group): PivotRow => {
    const totals = new Map<string, unknown>()
    return {
      id: group.id,
      values: group.values,
      sourceRows: group.rows,
      subRows: sortGroups(group).map(toRow),
      getTotal: (value, columnId) => {
        const id = `${columnId ?? ''}>${getValueId(value)}`
        if (!totals.has(id)) {
          const rows =
            columnId === undefined ? group.rows : cells.get(group)?.get(columnId)
          const total =
            rows &&
            AGGREGATIONS[value.fn].aggregate({
              rows,
              getValue: (row) => readValue(row, value.field),
            })
          totals.set(id, total)
        }
        return totals.get(id)
      },
    }
  }

  const perGroup = Math.max(pivot.values.length, 1)
  // At least one, however low the limit is.
  let room = Math.max(Math.floor(maxColumns / perGroup), 1)
  let hiddenColumns = 0
  const toColumns = (parent: Group): PivotColumn[] =>
    sortGroups(parent).flatMap((group) => {
      const columns = toColumns(group)
      if (group.groups.size > 0) {
        if (columns.length === 0) return []
      } else if (room > 0) {
        room--
      } else {
        hiddenColumns += perGroup
        return []
      }
      return [{ id: group.id, value: group.values.at(-1), columns }]
    })

  const total = toRow(rowRoot)
  return {
    pivot,
    total,
    rows: pivot.rows.length > 0 ? total.subRows : [total],
    columns: toColumns(columnRoot),
    hiddenColumns,
  }
}
