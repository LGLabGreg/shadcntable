import {
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
} from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/** Row sorting. `sortFns` holds the functions that `sortFn: 'auto'` picks from. */
export const sorting = {
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
}

export const sortingLocale = createLocaleSection('sorting', {
  sortAscending: 'Sort ascending',
  sortDescending: 'Sort descending',
  addToSort: 'Add to sort',
  clearSorting: 'Clear sorting',
  sortPlace: (place: number) => `Sort ${place}`,
})
