'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { EyeOff, Settings2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { visibilityLocale } from './features/visibility'
import { getColumnTitle, narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableColumn, DataTableInstance, WithFeatures } from './lib/types'

type VisibilityFeatures = WithFeatures<'columnVisibilityFeature'>

interface DataTableViewOptionsProps<
  TFeatures extends VisibilityFeatures,
  TData extends RowData,
> {
  table: DataTableInstance<TFeatures, TData>
  className?: string
}

/** A menu to show and hide columns. Lists every hideable data column. */
export function DataTableViewOptions<
  TFeatures extends VisibilityFeatures,
  TData extends RowData,
>({ table, className }: DataTableViewOptionsProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(visibilityLocale)
  const columns = narrowFeatures<DataTableInstance<VisibilityFeatures, TData>>(table)
    .getAllLeafColumns()
    .filter((column) => column.accessorFn !== undefined && column.getCanHide())

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant='outline' size='sm' className={className} />}
      >
        <Settings2 />
        {locale.view}
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-44'>
        <DropdownMenuGroup>
          <DropdownMenuLabel>{locale.toggleColumns}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {columns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={column.getIsVisible()}
              onCheckedChange={(checked) => column.toggleVisibility(checked)}
            >
              {getColumnTitle(column)}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface DataTableHideItemProps<
  TFeatures extends VisibilityFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
}

/** A "hide column" item for the menu of a `DataTableColumnHeader`. */
export function DataTableHideItem<
  TFeatures extends VisibilityFeatures,
  TData extends RowData,
  TValue extends CellData,
>(props: DataTableHideItemProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<DataTableColumn<VisibilityFeatures, RowData>>(
    props.column,
  )
  const locale = useLocale(visibilityLocale)
  if (!column.getCanHide()) return null

  return (
    <DropdownMenuItem onSelect={() => column.toggleVisibility(false)}>
      <EyeOff />
      {locale.hideColumn}
    </DropdownMenuItem>
  )
}
