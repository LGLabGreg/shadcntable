'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { cn } from '@/lib/utils'

import { getColumnTitle, narrowFeatures } from './lib/features'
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

/** Shows which way a column is sorted. */
export function DataTableSortIcon<
  TFeatures extends SortingFeatures,
  TData extends RowData,
  TValue extends CellData,
>({ column }: DataTableSortIconProps<TFeatures, TData, TValue>) {
  'use no memo'
  const sorted = narrowFeatures<SortableColumn>(column).getIsSorted()
  const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown

  return <Icon className='text-muted-foreground' />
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
      className={cn('-ml-2.5', className)}
      onClick={column.getToggleSortingHandler()}
    >
      {text}
      <DataTableSortIcon column={column} />
    </Button>
  )
}
