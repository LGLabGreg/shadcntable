import {
  type RowData,
  type RowModel,
  type TableFeature,
  constructFilterFn,
  createFilteredRowModel,
} from '@tanstack/react-table'

import type { DataTableInstance, DataTableRow, WithFeatures } from '../lib/types'
import { search } from './search'

type SearchFeatures = WithFeatures<'columnFilteringFeature' | 'globalFilteringFeature'>
type SearchTable = DataTableInstance<SearchFeatures, RowData>
type SearchRow = DataTableRow<SearchFeatures, RowData>

interface Query {
  words: Array<{ text: string; typos: number }>
  /** The scores so far, because many cells have the same text. */
  scores: Map<unknown, number>
}

const WORD_BREAK = /[^\p{L}\p{N}]+/u

/** Short words need every letter. So do numbers, where another digit is another number. */
function getAllowedTypos(word: string) {
  if (word.length < 4 || /\d/.test(word)) return 0
  return word.length < 8 ? 1 : 2
}

function parseQuery(query: unknown): Query {
  const words = String(query).toLowerCase().split(/\s+/).filter(Boolean)
  return {
    words: words.map((text) => ({ text, typos: getAllowedTypos(text) })),
    scores: new Map(),
  }
}

/**
 * How many letters to add, remove, replace or swap with the next one to turn
 * `typed` into the start of `word`. Stops above `limit`.
 */
function countTypos(typed: string, word: string, limit: number) {
  if (word.length < typed.length - limit) return Infinity
  const width = Math.min(word.length, typed.length + limit)
  let beforeLast: number[] = []
  let last = Array.from({ length: width + 1 }, (_, index) => index)

  for (let row = 1; row <= typed.length; row++) {
    const current = [row]
    let lowest = row
    for (let column = 1; column <= width; column++) {
      const isSame = typed[row - 1] === word[column - 1]
      let typos = Math.min(
        last[column] + 1,
        current[column - 1] + 1,
        last[column - 1] + (isSame ? 0 : 1),
      )
      if (
        row > 1 &&
        column > 1 &&
        typed[row - 1] === word[column - 2] &&
        typed[row - 2] === word[column - 1]
      ) {
        typos = Math.min(typos, beforeLast[column - 2] + 1)
      }
      current.push(typos)
      lowest = Math.min(lowest, typos)
    }
    if (lowest > limit) return Infinity
    beforeLast = last
    last = current
  }
  return Math.min(...last)
}

/** 0 when a word of the query isn't in the text. Higher is a better match. */
function scoreText(text: string, { words }: Query) {
  let parts: string[] | undefined
  // Only spaces is a query without words, which every text has.
  let score = words.length === 0 ? 1 : 0
  for (const { text: typed, typos: limit } of words) {
    const index = text.indexOf(typed)
    if (index === 0) {
      score += text.length === typed.length ? 5 : 4
    } else if (index > 0) {
      score += WORD_BREAK.test(text[index - 1]) ? 3 : 2
    } else {
      if (limit === 0) return 0
      parts ??= text.split(WORD_BREAK)
      const typos = Math.min(...parts.map((part) => countTypos(typed, part, limit)))
      if (typos > limit) return 0
      score += 1 / typos
    }
  }
  return score
}

type CellText = string | number | null | undefined

function scoreCell(value: CellText, query: Query) {
  let score = query.scores.get(value)
  if (score === undefined) {
    score = value == null ? 0 : scoreText(String(value).toLowerCase(), query)
    query.scores.set(value, score)
  }
  return score
}

const fuzzyFilterFn = constructFilterFn({
  filter: (value: CellText, query: Query) => scoreCell(value, query) > 0,
  resolveFilterValue: parseQuery,
})

/** Puts the best match first. Sorting comes after it, so a sorted table keeps its order. */
function rankRows(table: SearchTable, rows: SearchRow[]) {
  const query = parseQuery(table.atoms.globalFilter.get())
  const columns = table
    .getAllLeafColumns()
    .filter((column) => column.getCanGlobalFilter())
  const scoreRow = (row: SearchRow): number =>
    Math.max(
      0,
      ...columns.map(({ id }) => scoreCell(row.getValue<CellText>(id), query)),
      ...row.subRows.map(scoreRow),
    )
  const scores = new Map(rows.map((row) => [row, scoreRow(row)]))
  return rows.toSorted((a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0))
}

function createRankedRowModel() {
  const createFiltered = createFilteredRowModel<SearchFeatures, RowData>()

  return (table: SearchTable) => {
    const getFiltered = createFiltered(table)
    let filtered: RowModel<SearchFeatures, RowData> | undefined
    let ranked: RowModel<SearchFeatures, RowData> | undefined

    return () => {
      const model = getFiltered()
      const globalFilterFn: unknown = table.options.globalFilterFn
      if (!table.atoms.globalFilter.get() || globalFilterFn !== fuzzyFilterFn)
        return model
      if (!ranked || model !== filtered) {
        filtered = model
        ranked = { ...model, rows: rankRows(table, model.rows) }
      }
      return ranked
    }
  }
}

/** Named, so that row order can tell that a search changes the order of the rows. */
const fuzzySearchFeature: TableFeature = {
  getDefaultTableOptions: () => ({ globalFilterFn: fuzzyFilterFn }),
}

/** `search` that forgives small typing mistakes, with the best match first. */
export const fuzzySearch = {
  ...search,
  fuzzySearchFeature,
  filteredRowModel: createRankedRowModel(),
}
