import type { RowData, TableFeature, TableFeatures } from '@tanstack/react-table'

import type { WithFeatures } from '../lib/types'
import { cellSelection } from './cell-selection'
import { type EditingFeatures, editing } from './editing'

export interface RangeEditingOptions {
  /**
   * Gets the rows of a paste that don't fit below the last row, as values by column
   * id. Add them to your data. Without it, they are left out.
   */
  onRowsPaste?: (rows: Record<string, unknown>[]) => void
}

// TypeScript only merges interfaces with the same type parameters.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module '@tanstack/react-table' {
  interface Plugins {
    cellRangeEditingFeature: TableFeature
  }
  interface TableOptions_FeatureMap<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
  > {
    cellRangeEditingFeature: RangeEditingOptions
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

/** Pick `rangeEditing` for `dataTableFeatures`, and the table has these. */
export type RangeEditingFeatures = WithFeatures<'cellSelectionFeature'> &
  EditingFeatures & { cellRangeEditingFeature: TableFeature }

/** The grid shows the fill handle for a table with this. */
const cellRangeEditingFeature: TableFeature = {}

/**
 * Pasting, cutting, clearing and filling cells of a `DataGrid`. It has
 * `cellSelection` and `editing` in it. Needs `rangeEditingGrid` too.
 */
export const rangeEditing = { ...cellSelection, ...editing, cellRangeEditingFeature }
