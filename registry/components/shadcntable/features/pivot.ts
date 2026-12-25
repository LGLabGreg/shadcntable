import {
  type CellData,
  type Column,
  type OnChangeFn,
  type RowData,
  type TableFeature,
  type TableFeatures,
  type Updater,
  assignTableAPIs,
  makeStateUpdater,
} from '@tanstack/react-table'

import { type BaseFeatures, narrowFeatures } from '../lib/features'
import { createLocaleSection, inEnglish } from '../lib/locale'
import {
  type PivotFunction,
  type PivotModel,
  type PivotState,
  createPivotModel,
  parsePivot,
} from '../lib/pivot'
import type { DataTableInstance } from '../lib/types'

export type { PivotFunction, PivotState, PivotValue } from '../lib/pivot'

/** A column that people can put in the rows, columns or values. */
export interface PivotField {
  id: string
  title: string
  /** What makes sense for its values. A new value field starts with the first one. */
  functions: PivotFunction[]
}

interface PivotTableState {
  /** Which columns make the rows, the columns and the values of the result. */
  pivot: PivotState
}

interface PivotOptions {
  /** Needed with your own `state.pivot`. */
  onPivotChange?: OnChangeFn<PivotState>
  /** The most columns to make from the data. Defaults to 100, without the totals. */
  maxPivotColumns?: number
}

interface PivotColumnDef {
  /** `false` leaves the column out of the fields. */
  enablePivoting?: boolean
}

interface PivotTable {
  setPivot: (pivot: Updater<PivotState>) => void
  /** The columns that have a value, in the order of the table. */
  getPivotFields: () => PivotField[]
  /** Pivot state from JSON, without the columns that the table doesn't have. */
  parsePivot: (json: unknown) => PivotState
  /** The result, from the rows that the filters keep. `usePivotTable` shows it. */
  getPivotModel: () => PivotModel
}

// TypeScript only merges interfaces with the same type parameters.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module '@tanstack/react-table' {
  interface Plugins {
    pivotFeature: TableFeature
  }
  interface TableState_FeatureMap {
    pivotFeature: PivotTableState
  }
  interface TableOptions_FeatureMap<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
  > {
    pivotFeature: PivotOptions
  }
  interface ColumnDef_FeatureMap<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    in out TValue extends CellData,
  > {
    pivotFeature: PivotColumnDef
  }
  interface Table_FeatureMap<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
  > {
    pivotFeature: PivotTable
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

/** Pick `pivot` for `dataTableFeatures`, and the table has these. */
export type PivotFeatures = { pivotFeature: TableFeature }

type SourceTable = DataTableInstance<PivotFeatures & BaseFeatures, RowData>

/** What to offer for a column, from the first value it has. */
function getFunctions(value: unknown): PivotFunction[] {
  if (typeof value === 'number') return ['sum', 'count', 'mean', 'min', 'max']
  return value instanceof Date ? ['count', 'min', 'max'] : ['count']
}

const pivotFeature: TableFeature = {
  getInitialState: (initialState) => ({
    pivot: { rows: [], columns: [], values: [] },
    ...initialState,
  }),
  getDefaultTableOptions: (table) => ({
    onPivotChange: makeStateUpdater('pivot', table),
  }),
  constructTableAPIs(instance) {
    const table = narrowFeatures<SourceTable>(instance)
    const parse = (json: unknown) =>
      parsePivot(
        json,
        table.getPivotFields().map(({ id }) => id),
      )
    assignTableAPIs('pivotFeature', instance, {
      table_setPivot: {
        fn: (pivot: Updater<PivotState>) => table.options.onPivotChange?.(pivot),
      },
      table_getPivotFields: {
        fn: (): PivotField[] =>
          table
            .getAllLeafColumns()
            .map((column) =>
              narrowFeatures<Column<PivotFeatures & BaseFeatures, RowData>>(column),
            )
            .filter(({ accessorFn, columnDef }) => {
              return !!accessorFn && columnDef.enablePivoting !== false
            })
            .map(({ id, columnDef: { header, meta } }) => ({
              id,
              title: meta?.label ?? (typeof header === 'string' ? header : id),
              functions: getFunctions(
                table
                  .getCoreRowModel()
                  .flatRows.find((row) => row.getValue(id) != null)
                  ?.getValue(id),
              ),
            })),
        memoDeps: () => [table.getAllLeafColumns(), table.getCoreRowModel()],
      },
      table_parsePivot: { fn: parse },
      table_getPivotModel: {
        fn: () =>
          createPivotModel(
            table.getFilteredRowModel().rows,
            parse(table.store.get().pivot),
            table.options.maxPivotColumns ?? 100,
          ),
        memoDeps: () => [
          table.getFilteredRowModel(),
          table.getPivotFields(),
          table.store.get().pivot,
          table.options.maxPivotColumns,
        ],
      },
    })
  },
}

/** Adds up the rows of a table by the values of its columns, for `usePivotTable`. */
export const pivot = { pivotFeature }

export const pivotLocale = createLocaleSection('pivot', {
  /** The columns that aren't used. */
  fields: 'Fields',
  rows: 'Rows',
  columns: 'Columns',
  values: 'Values',
  empty: 'Drag a field here',
  /** What a screen reader says about each field. */
  help: 'Press Space to pick up the field, the arrow keys to move it, and Space to drop it.',
  options: (field: string) => `Options for ${field}`,
  moveTo: (list: string) => `Move to ${list}`,
  remove: 'Remove',
  pickedUp: (field: string, list: string, position: number, count: number) =>
    `Picked up ${field}, ${list}, position ${position} of ${count}`,
  moved: (field: string, list: string, position: number, count: number) =>
    `${field}, ${list}, position ${position} of ${count}`,
  dropped: (field: string, list: string, position: number, count: number) =>
    `${field} dropped in ${list}, position ${position} of ${count}`,
  putBack: (field: string, list: string) => `${field} is back in ${list}`,
  /** Such as "Sum of Amount". */
  valueTitle: (fn: string, field: string) => `${fn} of ${field}`,
  total: 'Total',
  /** For rows where the field is empty. */
  noValue: 'No value',
  hiddenColumns: (hidden: number) =>
    `Columns that don’t fit: ${inEnglish(hidden)}. Filter the rows, or choose a field with fewer values.`,
})
