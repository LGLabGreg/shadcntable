import { dataTableFeatures } from '../lib/features'
import { filtering } from './filtering'
import { pagination } from './pagination'
import { pinning } from './pinning'
import { search } from './search'
import { selection } from './selection'
import { sizing } from './sizing'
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
  sizing,
  pinning,
)

export type FullFeatures = typeof fullFeatures
