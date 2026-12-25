'use client'

import {
  type Cell,
  type CellData,
  type RowData,
  type TableFeatures,
  flexRender,
} from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { Group, Ungroup } from 'lucide-react'

import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

import { DataTableExpandAllItem, DataTableExpandCell } from './data-table-expanding'
import { getColumnTitle, narrowFeatures } from './lib/features'
import { createLocaleSection, useLocale, usePageLocale } from './lib/locale'
import type { DataTableColumn, DataTableRow, WithFeatures } from './lib/types'

type GroupingFeatures = WithFeatures<'columnGroupingFeature' | 'rowExpandingFeature'>

export const groupingLocale = createLocaleSection('grouping', {
  group: 'Group by this column',
  ungroup: 'Ungroup',
  /** Heard after the number of rows next to a group. */
  rowCount: (count: number) => (count === 1 ? 'row' : 'rows'),
  /** Heard after a change. `columns` holds the titles of the grouped columns. */
  grouped: (columns: string[]) => `Grouped by ${columns.join(', then ')}`,
  ungrouped: 'Grouping cleared',
})

interface GroupCellProps {
  cell: Cell<TableFeatures, RowData>
}

/** The value and size of a group, with the button that opens it. */
export function GroupCell({ cell }: GroupCellProps) {
  'use no memo'
  const locale = useLocale(groupingLocale)
  const pageLocale = usePageLocale()
  const row = narrowFeatures<DataTableRow<GroupingFeatures, RowData>>(cell.row)
  const { length: count } = narrowFeatures<{ leafRows: unknown[] }>(row).leafRows

  return (
    // Each level has a column of its own, so it isn't indented.
    <DataTableExpandCell row={row} indent={0}>
      {flexRender(cell.column.columnDef.cell, cell.getContext())}{' '}
      <span className='text-muted-foreground tabular-nums'>
        {count.toLocaleString(pageLocale)}{' '}
        <span className='sr-only'>{locale.rowCount(count)}</span>
      </span>
    </DataTableExpandCell>
  )
}

interface DataTableGroupItemsProps<
  TFeatures extends GroupingFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
}

/** Group items for the menu of a `DataTableColumnHeader`. */
export function DataTableGroupItems<
  TFeatures extends GroupingFeatures,
  TData extends RowData,
  TValue extends CellData,
>(props: DataTableGroupItemsProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<DataTableColumn<GroupingFeatures, RowData>>(props.column)
  const locale = useLocale(groupingLocale)
  if (!column.getCanGroup()) return null
  const isGrouped = column.getIsGrouped()

  const toggle = () => {
    const { table } = column
    // When the app holds the grouping, the table has the new one only after a render.
    const last = table.atoms.grouping.get()
    const next = isGrouped ? last.filter((id) => id !== column.id) : [...last, column.id]
    column.toggleGrouping()
    const titles = next.map((id) => {
      const grouped = table.getColumn(id)
      return grouped ? getColumnTitle(grouped) : id
    })
    announce(titles.length > 0 ? locale.grouped(titles) : locale.ungrouped)
  }

  return (
    <>
      <DropdownMenuItem onSelect={toggle}>
        {isGrouped ? <Ungroup /> : <Group />}
        {isGrouped ? locale.ungroup : locale.group}
      </DropdownMenuItem>
      {isGrouped && <DataTableExpandAllItem table={column.table} />}
    </>
  )
}
