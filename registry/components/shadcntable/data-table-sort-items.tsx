'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ListPlus, X } from 'lucide-react'

import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

import { sortingLocale } from './features/sorting'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableColumn, WithFeatures } from './lib/types'

type SortingFeatures = WithFeatures<'rowSortingFeature'>

interface DataTableSortItemsProps<
  TFeatures extends SortingFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
}

/** Sort items for the menu of a `DataTableColumnHeader`. */
export function DataTableSortItems<
  TFeatures extends SortingFeatures,
  TData extends RowData,
  TValue extends CellData,
>(props: DataTableSortItemsProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<DataTableColumn<SortingFeatures, RowData>>(props.column)
  const locale = useLocale(sortingLocale)
  if (!column.getCanSort()) return null

  const sorted = column.getIsSorted()
  const sortCount = column.table.atoms.sorting.get().length
  // The other columns stay sorted when this one is among them.
  const isOneOfSeveral = !!sorted && sortCount > 1

  return (
    <>
      <DropdownMenuItem onSelect={() => column.toggleSorting(false, isOneOfSeveral)}>
        <ArrowUp />
        {locale.sortAscending}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => column.toggleSorting(true, isOneOfSeveral)}>
        <ArrowDown />
        {locale.sortDescending}
      </DropdownMenuItem>
      {!sorted && sortCount > 0 && column.getCanMultiSort() && (
        <DropdownMenuItem onSelect={() => column.toggleSorting(false, true)}>
          <ListPlus />
          {locale.addToSort}
        </DropdownMenuItem>
      )}
      {sorted && (
        <DropdownMenuItem onSelect={() => column.clearSorting()}>
          <X />
          {locale.clearSorting}
        </DropdownMenuItem>
      )}
    </>
  )
}
