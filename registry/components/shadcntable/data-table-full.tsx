'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import type { ComponentProps } from 'react'

import { DataTableColumnFilter } from './data-table-column-filter'
import { DataTableColumnHeader } from './data-table-column-header'
import { DataTableColumnMoveHandle, DataTableMoveItems } from './data-table-column-order'
import { DataTableDensityItems } from './data-table-density'
import { DataTableFilterReset } from './data-table-filter-reset'
import { DataTableGroupItems } from './data-table-grouping'
import { DataTablePinItems } from './data-table-pinning'
import { DataTableSearch } from './data-table-search'
import { DataTableResizeHandle } from './data-table-sizing'
import { DataTableSortIcon } from './data-table-sort-header'
import { DataTableSortItems } from './data-table-sort-items'
import { DataTableToolbar } from './data-table-toolbar'
import { DataTableHideItem, DataTableViewOptions } from './data-table-visibility'
import type { FullFeatures } from './features/full'
import { getColumnTitle, narrowFeatures } from './lib/features'
import type { DataTableColumn, DataTableInstance } from './lib/types'

interface DataTableFullHeaderProps<
  TFeatures extends FullFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
  /** Defaults to `meta.label`, then the column id. */
  title?: string
  className?: string
}

function getControls(instance: object) {
  const column = narrowFeatures<DataTableColumn<FullFeatures, RowData>>(instance)
  return {
    canSort: column.getCanSort(),
    canGroup: column.getCanGroup(),
    canPin: column.getCanPin(),
    canHide: column.getCanHide(),
    // Grouped columns come first, in the order they were grouped in.
    canMove: !column.getIsGrouped(),
  }
}

/** A column header with sorting, grouping, pinning, moving, hiding, resizing and the column's filter. */
export function DataTableFullHeader<
  TFeatures extends FullFeatures,
  TData extends RowData,
  TValue extends CellData,
>({
  column,
  title = getColumnTitle(column),
  className,
}: DataTableFullHeaderProps<TFeatures, TData, TValue>) {
  'use no memo'
  const { canSort, canGroup, canPin, canHide, canMove } = getControls(column)

  return (
    <DataTableColumnHeader
      column={column}
      title={title}
      icon={canSort && <DataTableSortIcon column={column} />}
      actions={
        <>
          <DataTableColumnFilter column={column} title={title} />
          <DataTableResizeHandle column={column} />
          <DataTableColumnMoveHandle column={column} />
        </>
      }
      className={className}
    >
      {canSort && <DataTableSortItems column={column} />}
      {canGroup && <DataTableGroupItems column={column} />}
      {canPin && <DataTablePinItems column={column} />}
      {canMove && (canSort || canPin || canHide) && (
        <DataTableMoveItems column={column} />
      )}
      {canHide && <DataTableHideItem column={column} />}
    </DataTableColumnHeader>
  )
}

interface DataTableFullToolbarProps<
  TFeatures extends FullFeatures,
  TData extends RowData,
> extends ComponentProps<'div'> {
  table: DataTableInstance<TFeatures, TData>
  /** Shows the search input. Defaults to `true`. */
  showSearch?: boolean
  /** Shows the menu with the columns and the row height. Defaults to `true`. */
  showViewOptions?: boolean
}

/** Search, filter reset and view options. `children` go after the search input. */
export function DataTableFullToolbar<
  TFeatures extends FullFeatures,
  TData extends RowData,
>({
  table,
  showSearch = true,
  showViewOptions = true,
  children,
  ...props
}: DataTableFullToolbarProps<TFeatures, TData>) {
  'use no memo'
  return (
    <DataTableToolbar {...props}>
      {showSearch && <DataTableSearch table={table} />}
      {children}
      <DataTableFilterReset table={table} />
      {showViewOptions && (
        <DataTableViewOptions table={table} className='ms-auto'>
          <DataTableDensityItems table={table} />
        </DataTableViewOptions>
      )}
    </DataTableToolbar>
  )
}
