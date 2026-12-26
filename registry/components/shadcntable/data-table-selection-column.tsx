'use client'

import type { CellContext, RowData, Table } from '@tanstack/react-table'
import { useRef } from 'react'

import { Checkbox } from '@/components/ui/checkbox'

import { selectionLocale } from './features/selection'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import { isRowSelected } from './lib/rows'
import type { DataTableColumnDef, DataTableRow, WithFeatures } from './lib/types'

type SelectionFeatures = WithFeatures<'rowSelectionFeature'>
type SelectionTable = Table<SelectionFeatures, RowData>
type SelectionRow = DataTableRow<SelectionFeatures, RowData>

// The options the column sets. TanStack ignores those of features that are off.
type ColumnFeatures = WithFeatures<
  | 'columnFilteringFeature'
  | 'columnSizingFeature'
  | 'columnVisibilityFeature'
  | 'globalFilteringFeature'
  | 'rowAggregationFeature'
  | 'rowSelectionFeature'
  | 'rowSortingFeature'
>

export const SELECTION_COLUMN_ID = 'select'

function SelectAllCheckbox({ table }: { table: SelectionTable }) {
  'use no memo'
  const locale = useLocale(selectionLocale)
  const allSelected = table.getIsAllPageRowsSelected()
  const someSelected = table.getIsSomePageRowsSelected()

  return (
    <Checkbox
      checked={allSelected || (someSelected && 'indeterminate')}
      onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked === true)}
      aria-label={locale.selectAll}
    />
  )
}

function SelectRowCheckbox({ row }: { row: SelectionRow }) {
  'use no memo'
  const locale = useLocale(selectionLocale)
  const shiftKey = useRef(false)
  const hasSelected = row.getIsSomeSelected() || row.getIsAllSubRowsSelected()

  return (
    <Checkbox
      checked={isRowSelected(row) || (hasSelected && 'indeterminate')}
      disabled={!row.getCanSelect()}
      // A row with rows inside takes those along, and is only selected with all of
      // them. With Shift, so do the rows since the last one that changed.
      onClick={(event) => {
        shiftKey.current = event.shiftKey
      }}
      onCheckedChange={(checked) =>
        row.getToggleSelectedHandler({ deselectParents: true })({
          target: { checked: checked === true },
          shiftKey: shiftKey.current,
        })
      }
      aria-label={locale.selectRow}
    />
  )
}

/**
 * A checkbox column for row selection. Put it first in your column list.
 * Which rows can be selected is controlled by the `enableRowSelection` option.
 */
export function createSelectionColumn<
  TFeatures extends SelectionFeatures,
  TData extends RowData,
>(): DataTableColumnDef<TFeatures, TData> {
  const cell = ({ row }: CellContext<ColumnFeatures, TData>) => (
    <SelectRowCheckbox row={narrowFeatures<SelectionRow>(row)} />
  )
  const column: DataTableColumnDef<ColumnFeatures, TData> = {
    id: SELECTION_COLUMN_ID,
    header: ({ table }) => (
      <SelectAllCheckbox table={narrowFeatures<SelectionTable>(table)} />
    ),
    cell,
    // Selects the rows of a group.
    aggregatedCell: cell,
    size: 40,
    minSize: 40,
    maxSize: 40,
    enableSorting: false,
    enableHiding: false,
    enableGlobalFilter: false,
    enableColumnFilter: false,
  }
  return narrowFeatures<DataTableColumnDef<TFeatures, TData>>(column)
}
