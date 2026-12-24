import {
  columnFilteringFeature,
  createFilteredRowModel,
  globalFilteringFeature,
} from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/**
 * One search across every column. TanStack Table's global filter needs
 * `columnFilteringFeature`, so it is part of this fragment too.
 */
export const search = {
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
}

export const searchLocale = createLocaleSection('search', {
  placeholder: 'Search...',
})
