import { dataTableFeatures } from '../lib/features'
import { columnOrder } from './column-order'
import { density } from './density'
import { faceting } from './faceting'
import { filtering } from './filtering'
import { fuzzySearch } from './fuzzy-search'
import { grouping } from './grouping'
import { pagination } from './pagination'
import { pinning } from './pinning'
import { rowPinning } from './row-pinning'
import { selection } from './selection'
import { sizing } from './sizing'
import { sorting } from './sorting'
import { spanning } from './spanning'
import { visibility } from './visibility'

/** Every feature, for tables that use all of them. */
export const fullFeatures = dataTableFeatures(
  sorting,
  filtering,
  faceting,
  fuzzySearch,
  pagination,
  selection,
  visibility,
  sizing,
  pinning,
  columnOrder,
  rowPinning,
  grouping,
  spanning,
  density,
)

export type FullFeatures = typeof fullFeatures
