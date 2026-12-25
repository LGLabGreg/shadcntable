import {
  type OnChangeFn,
  type RowData,
  type TableFeature,
  type TableFeatures,
  type Updater,
  assignTableAPIs,
  makeStateUpdater,
} from '@tanstack/react-table'

import type { Density } from '../lib/density'
import { narrowFeatures } from '../lib/features'
import { createLocaleSection } from '../lib/locale'

export type { Density } from '../lib/density'

interface DensityState {
  /** How much room the rows have. */
  density: Density
}

interface DensityOptions {
  /** Needed with your own `state.density`. */
  onDensityChange?: OnChangeFn<Density>
}

interface DensityTable {
  setDensity: (density: Updater<Density>) => void
}

// TypeScript only merges interfaces with the same type parameters.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module '@tanstack/react-table' {
  interface Plugins {
    densityFeature: TableFeature
  }
  interface TableState_FeatureMap {
    densityFeature: DensityState
  }
  interface TableOptions_FeatureMap<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
  > {
    densityFeature: DensityOptions
  }
  interface Table_FeatureMap<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
  > {
    densityFeature: DensityTable
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

/** Pick `density` for `dataTableFeatures`, and the table has these. */
export type DensityFeatures = { densityFeature: TableFeature }

const densityFeature: TableFeature = {
  getInitialState: (initialState) => ({ density: 'normal', ...initialState }),
  getDefaultTableOptions: (table) => ({
    onDensityChange: makeStateUpdater('density', table),
  }),
  constructTableAPIs(table) {
    assignTableAPIs('densityFeature', table, {
      table_setDensity: {
        fn: (density: Updater<Density>) =>
          narrowFeatures<{ options: DensityOptions }>(table).options.onDensityChange?.(
            density,
          ),
      },
    })
  },
}

/** Rows with less or more room. */
export const density = { densityFeature }

export const densityLocale = createLocaleSection('density', {
  density: 'Row height',
  compact: 'Compact',
  normal: 'Normal',
  roomy: 'Roomy',
})
