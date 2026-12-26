import {
  columnFacetingFeature,
  createFacetedRowModel,
  createFacetedUniqueValues,
  metaHelper,
} from '@tanstack/react-table'

import type { FilterFacets } from '../lib/filter'

export interface FacetingTableMeta {
  /**
   * Counts and lowest and highest numbers from your server, by column id. They
   * replace the ones counted in the table's rows.
   */
  facets?: Record<string, FilterFacets | undefined>
}

/** Counts the rows for each filter option, and finds the lowest and highest number. */
export const faceting = {
  columnFacetingFeature,
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  tableMeta: metaHelper<FacetingTableMeta>(),
}
