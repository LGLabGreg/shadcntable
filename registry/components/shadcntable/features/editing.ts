import {
  type Cell,
  type RowData,
  type TableFeature,
  type TableFeatures,
  assignPrototypeAPIs,
  metaHelper,
} from '@tanstack/react-table'
import { cell_getContext } from '@tanstack/react-table/static-functions'

import {
  type CellChanges,
  type CellsChangeHandler,
  createCellChanges,
} from '../lib/cell-changes'
import type { DataTableEditor } from '../lib/editor'
import { narrowFeatures } from '../lib/features'

export interface EditingColumnMeta {
  /** Lets people change the cells of the column, e.g. with `textEditor()`. */
  editor?: DataTableEditor
}

interface EditingOptions {
  /**
   * Saves changed cells in your data. It gets every cell of one step together.
   * Return a promise, and the cells get their old value back when it rejects.
   */
  onCellsChange?: CellsChangeHandler
  /**
   * Keeps changes in the table until `cellChanges.save()`, which hands all of them
   * to `onCellsChange` in one call.
   * @default false
   */
  collectCellChanges?: boolean
}

export interface EditingTable {
  /** Changes, undoes and redoes cells from code. */
  cellChanges: CellChanges
}

// TypeScript only merges interfaces with the same type parameters.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module '@tanstack/react-table' {
  interface Plugins {
    cellEditingFeature: TableFeature
  }
  interface TableOptions_FeatureMap<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
  > {
    cellEditingFeature: EditingOptions
  }
  interface Table_FeatureMap<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
  > {
    cellEditingFeature: EditingTable
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

/** Pick `editing` for `dataTableFeatures`, and the table has these. */
export type EditingFeatures = { cellEditingFeature: TableFeature }
type EditingCell = Cell<EditingFeatures, RowData> & { table: EditingTable }

interface CoreTable {
  options: EditingOptions & { autoResetAll?: boolean; autoResetPageIndex?: boolean }
  atoms: Record<string, { get: () => unknown } | undefined>
  getCoreRowModel: () => {
    rowsById: Record<string, { getValue: (columnId: string) => unknown } | undefined>
  }
  autoResetPageIndex?: () => void
  getPageCount?: () => number
}

type PageState = { pageIndex?: number }

const cellEditingFeature: TableFeature = {
  initTableInstanceData(instance) {
    const table = narrowFeatures<CoreTable & Partial<EditingTable>>(instance)
    table.cellChanges = createCellChanges({
      read(rowId, columnId) {
        const row = table.getCoreRowModel().rowsById[rowId]
        return row && { value: row.getValue(columnId) }
      },
      save: () => table.options.onCellsChange,
      isCollecting: () => !!table.options.collectCellChanges,
    })
  },
  constructTableAPIs(instance) {
    // Waits for the pagination feature, which can come after this one.
    queueMicrotask(() => keepPageOnNewData(narrowFeatures<CoreTable>(instance)))
  },
  // Everything that reads a cell gets the value that is still saving.
  assignCellPrototype(prototype, table) {
    const { getValue } = narrowFeatures<EditingCell>(prototype)
    const show = (cell: EditingCell) =>
      cell.table.cellChanges.show(cell.row.id, cell.column.id, getValue.call(cell))
    assignPrototypeAPIs('cellEditingFeature', prototype, table, {
      cell_getValue: { fn: show },
      // A `cell` renderer can compare its props, so another value needs a new object.
      cell_getContext: {
        fn: (cell: EditingCell) => cell_getContext(cell),
        memoDeps: (cell: EditingCell) => [show(cell)],
      },
    })
  },
}

/**
 * TanStack goes to the first page whenever the data changes, so saving a cell
 * would too. Here only a filter, a sort, a group or an empty page does that.
 */
function keepPageOnNewData(table: CoreTable) {
  const { autoResetPageIndex, getPageCount } = table
  if (!autoResetPageIndex) return
  const read = () =>
    ['columnFilters', 'globalFilter', 'sorting', 'grouping'].map((name) =>
      table.atoms[name]?.get(),
    )
  let before = read()
  table.autoResetPageIndex = () => {
    const after = read()
    const hasMoved = after.some((value, index) => value !== before[index])
    before = after
    const { autoResetPageIndex: isOn, autoResetAll = isOn } = table.options
    const { pageIndex = 0 } = (table.atoms.pagination?.get() ?? {}) as PageState
    const isEmpty = pageIndex >= (getPageCount?.() ?? Infinity)
    if (hasMoved || autoResetAll || isEmpty) autoResetPageIndex()
  }
}

/** Editing the cells of a `DataGrid`. Needs `cellEditingGrid` too. */
export const editing = {
  cellEditingFeature,
  columnMeta: metaHelper<EditingColumnMeta>(),
}
