import {
  type TableFeature,
  columnGroupingFeature,
  createGroupedRowModel,
} from '@tanstack/react-table'

import { GroupCell } from '../data-table-grouping'
import { narrowFeatures } from '../lib/features'
import { expanding } from './expanding'
import { totals } from './totals'

export { groupingLocale } from '../data-table-grouping'

const groupColumn: object = { groupedCell: GroupCell }

/**
 * The cell with the value of a group. TanStack also closes every row when the
 * data or a filter changes, and starts over on each render if `data` isn't stable.
 */
const groupCellFeature: TableFeature = {
  getDefaultColumnDef: () => narrowFeatures(groupColumn),
  getDefaultTableOptions: () => ({ autoResetExpanded: false }),
}

/** Rows in groups that open, by the values of one or more columns. */
export const grouping = {
  ...expanding,
  ...totals,
  columnGroupingFeature,
  groupCellFeature,
  groupedRowModel: createGroupedRowModel(),
}
