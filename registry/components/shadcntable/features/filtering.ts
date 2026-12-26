import {
  type TableFeature,
  columnFilteringFeature,
  createFilteredRowModel,
  filterFn_arrIncludes,
  filterFn_equals,
  filterFn_inDateRange,
  filterFn_inNumberRange,
  filterFn_includesString,
  filterFn_weakEquals,
  metaHelper,
} from '@tanstack/react-table'

import type { DataTableFilter } from '../lib/filter'
import { createLocaleSection, inEnglish } from '../lib/locale'

export interface FilterColumnMeta {
  /** Adds a filter to the column, e.g. `textFilter()`. */
  filter?: DataTableFilter
}

/**
 * Gives a column the `filterFn` of its `meta.filter`, unless it has its own.
 * `columnDef` is the table's copy, so your column definitions don't change.
 */
const metaFilterFeature: TableFeature = {
  initColumnInstanceData: ({ columnDef }) => {
    const column = columnDef as { filterFn?: unknown; meta?: FilterColumnMeta }
    const filterFn = column.meta?.filter?.filterFn
    if (filterFn && (column.filterFn === undefined || column.filterFn === 'auto')) {
      column.filterFn = filterFn
    }
  },
}

/** Column filters. `filterFns` holds the functions `filterFn: 'auto'` picks from. */
export const filtering = {
  columnFilteringFeature,
  metaFilterFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: {
    arrIncludes: filterFn_arrIncludes,
    equals: filterFn_equals,
    inDateRange: filterFn_inDateRange,
    inNumberRange: filterFn_inNumberRange,
    includesString: filterFn_includesString,
    weakEquals: filterFn_weakEquals,
  },
  columnMeta: metaHelper<FilterColumnMeta>(),
}

export const filteringLocale = createLocaleSection('filtering', {
  filterColumn: (title: string) => `Filter ${title}`,
  clearFilter: 'Clear filter',
  reset: 'Reset',
})

export const filterBarLocale = createLocaleSection('filterBar', {
  filters: 'Filters',
  addFilter: 'Add filter',
  clearAll: 'Clear all',
  chooseValue: 'Choose a value',
  removeFilter: (title: string) => `Remove ${title} filter`,
  filterRemoved: (title: string) => `${title} filter removed`,
  allCleared: 'All filters removed',
})

export const filterDrawerLocale = createLocaleSection('filterDrawer', {
  /** The button that closes the drawer. `count` is missing when the server filters and doesn't count. */
  showRows: (count: number | undefined) =>
    count === undefined
      ? 'Show rows'
      : count === 1
        ? 'Show 1 row'
        : `Show ${inEnglish(count)} rows`,
})
