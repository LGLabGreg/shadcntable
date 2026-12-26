import type { ColumnFiltersState, RowData, SortingState } from '@tanstack/react-table'

import type { FilterColumnMeta } from '../features/filtering'
import { DENSITIES, type Density } from './density'
import { narrowFeatures } from './features'
import { getActiveFilter } from './filter'
import {
  type SavedColumns,
  applyColumns,
  asList,
  asRecord,
  cleanColumns,
  getColumnIds,
  parseIds,
  pickParts,
} from './saved-columns'
import { parseColumnFilters, toJson } from './saved-filters'
import type { DataTableInstance, WithFeatures } from './types'

// The table's own type is in `data-table-pivot`, which people may not have.
interface SavedPivot {
  rows: string[]
  columns: string[]
  values: Array<{ field: string; fn: string }>
}

/** What people chose in a table, as plain JSON. */
export interface SavedTableState extends SavedColumns {
  sorting?: SortingState
  columnFilters?: ColumnFiltersState
  globalFilter?: string
  grouping?: string[]
  density?: Density
  pivot?: SavedPivot
}

type SavedTable = DataTableInstance<
  WithFeatures<
    | 'rowSortingFeature'
    | 'columnFilteringFeature'
    | 'globalFilteringFeature'
    | 'columnGroupingFeature'
  > & { columnMeta: FilterColumnMeta },
  RowData
> & {
  setDensity: (density: Density) => void
  parsePivot?: (json: unknown) => SavedPivot
  setPivot: (pivot: SavedPivot) => void
}

/** Items such as `{ id: 'price' }` of the columns that the table has. */
const parseItems = (json: unknown, ids: string[]) =>
  asList(json)
    .map(asRecord)
    .flatMap(({ id, ...item }) =>
      typeof id === 'string' && ids.includes(id) ? [{ ...item, id }] : [],
    )

/** The choices in JSON as this table can use them: without columns that don't exist. */
function parseChoices(table: object, json: object) {
  const { columnFilters, density, globalFilter, grouping, pivot, sorting } =
    asRecord(json)
  const ids = getColumnIds(table)
  const filters = new Map(
    ids.map((id) => {
      const column = narrowFeatures<SavedTable>(table).getColumn(id)
      const { filterFn, meta } = column?.columnDef ?? {}
      return [id, getActiveFilter(meta?.filter, filterFn)]
    }),
  )
  return pickParts(table, json, {
    sorting: parseItems(sorting, ids).map(
      ({ id, desc }: { id: string; desc?: unknown }) => ({ id, desc: desc === true }),
    ),
    columnFilters: parseColumnFilters(
      parseItems(columnFilters, ids).map(
        ({ id, value }: { id: string; value?: unknown }) => ({
          id,
          value: toJson(value),
        }),
      ),
      filters,
    ),
    globalFilter: typeof globalFilter === 'string' ? globalFilter : '',
    grouping: parseIds(grouping, ids),
    density: DENSITIES.find((name) => name === density) ?? 'normal',
    pivot: narrowFeatures<SavedTable>(table).parsePivot?.(pivot),
  })
}

/** The parts of `json` that the table can use, in a form that can be compared. */
export function cleanTableState(table: object, json: object): SavedTableState {
  const { columnFilters, ...choices } = parseChoices(table, json)
  return {
    ...choices,
    ...(columnFilters && {
      columnFilters: columnFilters
        .map(({ id, value }) => ({ id, value: toJson(value) }))
        .toSorted((a, b) => (a.id < b.id ? -1 : 1)),
    }),
    ...cleanColumns(table, json),
  }
}

/** What people chose in the table. */
export const readTableState = (table: object): SavedTableState =>
  cleanTableState(table, narrowFeatures<SavedTable>(table).store.get())

/** Puts saved state back in the table. Parts that aren't in `json` stay as they are. */
export function applyTableState(table: object, json: object) {
  const target = narrowFeatures<SavedTable>(table)
  const { sorting, columnFilters, globalFilter, grouping, density, pivot } = parseChoices(
    table,
    json,
  )
  if (sorting) target.setSorting(sorting)
  if (columnFilters) target.setColumnFilters(columnFilters)
  if (globalFilter !== undefined) target.setGlobalFilter(globalFilter)
  if (grouping) target.setGrouping(grouping)
  if (density) target.setDensity(density)
  if (pivot) target.setPivot(pivot)
  applyColumns(table, json)
}
