import { dataTableFeatures } from '../lib/features'
import { filtering } from './filtering'
import { pagination } from './pagination'
import { search } from './search'
import { selection } from './selection'
import { sorting } from './sorting'
import { visibility } from './visibility'

/** Every feature, for tables that use all of them. */
export const fullFeatures = dataTableFeatures(
  sorting,
  filtering,
  search,
  pagination,
  selection,
  visibility,
)

export type FullFeatures = typeof fullFeatures
