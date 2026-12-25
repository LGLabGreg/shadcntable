'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { cn } from '@/lib/utils'

import { sortingLocale } from './features/sorting'
import { getColumnTitle, narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableColumn, WithFeatures } from './lib/types'

type SortingFeatures = WithFeatures<'rowSortingFeature'>
type SortableColumn = DataTableColumn<SortingFeatures, RowData>

interface DataTableSortIconProps<
  TFeatures extends SortingFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
}

/** Shows which way a column is sorted, and its place when several are. */
export function DataTableSortIcon<
  TFeatures extends SortingFeatures,
  TData extends RowData,
  TValue extends CellData,
>(props: DataTableSortIconProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<SortableColumn>(props.column)
  const locale = useLocale(sortingLocale)
  const sorted = column.getIsSorted()
  const place = column.getSortIndex() + 1
  const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown

  return (
    <>
      <Icon className='text-muted-foreground' />
      {sorted && column.table.atoms.sorting.get().length > 1 && (
        <span className='text-xs text-muted-foreground tabular-nums'>
          <span aria-hidden>{place}</span>
          <span className='sr-only'>{locale.sortPlace(place)}</span>
        </span>
      )}
    </>
  )
}

interface DataTableSortHeaderProps<
  TFeatures extends SortingFeatures,
  TData extends RowData,
  TValue extends CellData,
> extends DataTableSortIconProps<TFeatures, TData, TValue> {
  /** Defaults to `meta.label`, then the column id. */
  title?: string
  className?: string
}

/** A column title that sorts when clicked. It needs no menu. */
export function DataTableSortHeader<
  TFeatures extends SortingFeatures,
  TData extends RowData,
  TValue extends CellData,
>({ title, className, ...props }: DataTableSortHeaderProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<SortableColumn>(props.column)
  const text = title ?? getColumnTitle(column)
  if (!column.getCanSort()) return <span className={className}>{text}</span>

  return (
    <Button
      variant='ghost'
      size='sm'
      className={cn('-ms-2.5', className)}
      onClick={column.getToggleSortingHandler()}
    >
      {text}
      <DataTableSortIcon column={column} />
    </Button>
  )
}
