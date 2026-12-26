import type { ColumnFiltersState } from '@tanstack/react-table'

import { dateToText } from './cell-text'
import { type DataTableFilter, parseFilterValue } from './filter'

/** Plain JSON. A date is its local day, so a link shows the same day in every time zone. */
export function toJson(value: unknown): unknown {
  if (value instanceof Date) return dateToText(value)
  if (Array.isArray(value)) return value.map(toJson)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, part]) => [key, toJson(part)]),
  )
}

/** Reads filters from JSON, without unknown columns and values that a filter can't use. */
export const parseColumnFilters = (
  json: Array<{ id: string; value: unknown }>,
  filters: Map<string, DataTableFilter | undefined>,
): ColumnFiltersState =>
  json.flatMap(({ id, value: stored }) => {
    const value = filters.has(id) ? parseFilterValue(stored, filters.get(id)) : undefined
    return value === undefined ? [] : [{ id, value }]
  })
