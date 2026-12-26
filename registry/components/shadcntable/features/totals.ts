import {
  type TableFeature,
  aggregationFn_count,
  aggregationFn_max,
  aggregationFn_mean,
  aggregationFn_min,
  aggregationFn_sum,
  rowAggregationFeature,
} from '@tanstack/react-table'

import { DataTableTotals } from '../data-table-totals'
import { narrowFeatures } from '../lib/features'

export { totalsLocale } from '../data-table-totals'

const totalsColumn: object = { aggregationFn: undefined, aggregatedCell: DataTableTotals }

/**
 * Shows totals only in the columns that ask for them. TanStack would add up
 * every column of numbers, including years and ids.
 */
const totalsFeature: TableFeature = {
  getDefaultColumnDef: () => narrowFeatures(totalsColumn),
}

/** Totals of a column, set with its `aggregationFn`. */
export const totals = {
  rowAggregationFeature,
  totalsFeature,
  aggregationFns: {
    count: aggregationFn_count,
    max: aggregationFn_max,
    mean: aggregationFn_mean,
    min: aggregationFn_min,
    sum: aggregationFn_sum,
  },
}
