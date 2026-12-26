import type { RowData } from '@tanstack/react-table'

import { getCellText, toText } from './cell-text'
import { narrowFeatures } from './features'
import { isGroupRow, isRowSelected } from './rows'
import type { DataTableColumn, DataTableInstance, DataTableRow } from './types'

type Table = DataTableInstance<object, RowData>
export type AgentRow = DataTableRow<object, RowData>
export type AgentColumn = DataTableColumn<object, RowData>

/** What an agent asks about the rows. */
export interface AgentReadRequest {
  /** Defaults to `matching`: every row that the filters and the search keep. */
  rows: 'matching' | 'selected'
  /** The ids of the columns to get. */
  columns: string[]
  /** The number of rows to leave out first. */
  from: number
  count: number
  /** The ids of the columns to add up. */
  totals: string[]
  /** Counts the rows for each value of this column. */
  by?: string
  /**
   * The search of the table now. The request of `useServerTable` has it 300 ms later,
   * and an agent can ask right after it searched.
   */
  search: string
}

type Totals = Record<string, object>

interface AgentGroup {
  value: string
  rows: number
  totals?: Totals
}

/** The answer, as plain JSON. */
export interface AgentReadResult {
  /** How many rows there are. */
  matching: number
  /** The values of some of them by column id. */
  rows?: Array<Record<string, unknown>>
  totals?: Totals
  groups?: AgentGroup[]
}

// An agent pays for each word it reads, so no answer is longer than this.
const MAX_ANSWER = 8000
export const MAX_ROWS = 50
const MAX_GROUPS = 20
const MAX_TEXT = 200

const cut = (text: string) =>
  text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text

/** The rows of the data. A group gives its rows, and not a row for itself. */
const flatten = (rows: AgentRow[]): AgentRow[] =>
  rows.flatMap((row) =>
    isGroupRow(row) ? flatten(row.subRows) : [row, ...flatten(row.subRows)],
  )

/** The rows on all pages that the filters keep, in the order of the table. */
export const getMatchingRows = (table: object) =>
  flatten(narrowFeatures<Table>(table).getSortedRowModel().rows)

const getCell = (row: AgentRow, columnId: string) => row.getAllCellsByColumnId()[columnId]

function readValue(row: AgentRow, columnId: string) {
  const cell = getCell(row, columnId)
  const value = cell.getValue()
  return typeof value === 'number' || typeof value === 'boolean'
    ? value
    : cut(getCellText(cell))
}

function addUp(rows: AgentRow[], columnIds: string[]): Totals {
  return Object.fromEntries(
    columnIds.map((id) => {
      const values = rows
        .map((row) => getCell(row, id).getValue())
        .filter((value) => value !== null && value !== undefined && value !== '')
      const numbers = values.filter((value) => typeof value === 'number')
      const dates = values.filter((value) => value instanceof Date)
      const sorted = (numbers.length > 0 ? numbers : dates).toSorted(
        (a, b) => Number(a) - Number(b),
      )
      const ends = sorted.length > 0 && {
        min: toPlain(sorted[0]),
        max: toPlain(sorted.at(-1)),
      }
      const sum = numbers.reduce((all, value) => all + value, 0)
      return [
        id,
        {
          filled: values.length,
          ...ends,
          ...(numbers.length > 0 && {
            sum: round(sum),
            average: round(sum / numbers.length),
          }),
        },
      ]
    }),
  )
}

const toPlain = (value: unknown) => (typeof value === 'number' ? value : toText(value))
// Leaves out what binary numbers add, such as in 0.30000000000000004.
const round = (value: number) => Number(value.toPrecision(12))

function getGroups(rows: AgentRow[], by: string, totals: string[]): AgentGroup[] {
  const groups = new Map<string, AgentRow[]>()
  for (const row of rows) {
    const value = cut(getCellText(getCell(row, by)))
    const group = groups.get(value)
    if (group) group.push(row)
    else groups.set(value, [row])
  }
  return [...groups]
    .toSorted(([, a], [, b]) => b.length - a.length)
    .map(([value, own]) => ({
      value,
      rows: own.length,
      ...(totals.length > 0 && { totals: addUp(own, totals) }),
    }))
}

/** Answers from the rows in the table. `nameRow` gives an agent a name for a row. */
export function readRows(
  table: object,
  request: AgentReadRequest,
  nameRow: (rowId: string) => string,
): AgentReadResult {
  const { by, columns, count, from, totals } = request
  const matching = getMatchingRows(table)
  const rows = request.rows === 'selected' ? matching.filter(isRowSelected) : matching
  return {
    matching: rows.length,
    ...(count > 0 && {
      rows: rows.slice(from, from + count).map((row) => ({
        row: nameRow(row.id),
        ...Object.fromEntries(columns.map((id) => [id, readValue(row, id)])),
      })),
    }),
    ...(totals.length > 0 && { totals: addUp(rows, totals) }),
    ...(by !== undefined && { groups: getGroups(rows, by, totals) }),
  }
}

const pick = (record: object | undefined, keys: string[]) =>
  Object.fromEntries(Object.entries(record ?? {}).filter(([key]) => keys.includes(key)))

const toShort = (value: unknown) =>
  typeof value === 'number' || typeof value === 'boolean' ? value : cut(toText(value))

/** Leaves out what the agent didn't ask for, in an answer from your own function. */
export const cleanAnswer = (
  { matching, rows, totals, groups }: AgentReadResult,
  request: AgentReadRequest,
): AgentReadResult => ({
  matching,
  ...(rows &&
    request.count > 0 && {
      rows: rows
        .slice(0, request.count)
        .map((row) =>
          Object.fromEntries(
            Object.entries(pick(row, request.columns)).map(([id, value]) => [
              id,
              toShort(value),
            ]),
          ),
        ),
    }),
  ...(totals && request.totals.length > 0 && { totals: pick(totals, request.totals) }),
  ...(groups &&
    request.by !== undefined && {
      groups: groups.map(({ value, rows: size, totals: own }) => ({
        value: cut(toText(value)),
        rows: size,
        ...(own && request.totals.length > 0 && { totals: pick(own, request.totals) }),
      })),
    }),
})

/** Makes an answer short enough, and says what it left out. */
export function shorten({ rows = [], groups = [], ...answer }: AgentReadResult) {
  let rowCount = rows.length
  let groupCount = Math.min(groups.length, MAX_GROUPS)
  const write = () => ({
    ...answer,
    ...(rows.length > 0 && { rows: rows.slice(0, rowCount) }),
    ...(rowCount < rows.length && { rowsLeftOut: rows.length - rowCount }),
    ...(groups.length > 0 && { groups: groups.slice(0, groupCount) }),
    ...(groupCount < groups.length && { groupsLeftOut: groups.length - groupCount }),
  })
  while (rowCount + groupCount > 0 && JSON.stringify(write()).length > MAX_ANSWER) {
    if (rowCount >= groupCount) rowCount--
    else groupCount--
  }
  return write()
}
