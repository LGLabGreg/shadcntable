'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { EyeOff, Settings2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'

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
  /** More items for the menu, after the columns. */
  children?: ReactNode
}

/** A menu to show and hide columns. Lists every column that can hide. */
export function DataTableViewOptions<
  TFeatures extends VisibilityFeatures,
  TData extends RowData,
>({ table, className, children }: DataTableViewOptionsProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(visibilityLocale)
  const columns = narrowFeatures<DataTableInstance<VisibilityFeatures, TData>>(table)
    .getAllLeafColumns()
    .filter((column) => column.getCanHide())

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
        {children && <DropdownMenuSeparator />}
        {children}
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

  const hide = (event: Event) => {
    const item = event.target instanceof Element ? event.target : null
    const header = item?.closest('th, [role=columnheader]')
    const root = item?.closest<HTMLElement>(
      '[data-slot=data-table], [data-slot=data-grid-container]',
    )
    const headers = [...(header?.parentElement?.children ?? [])]
    const index = headers.findIndex((element) => element === header)
    const closest = [...headers.slice(index + 1), ...headers.slice(0, index).reverse()]

    flushSync(() => column.toggleVisibility(false))
    // The menu went away with its header, so focus moves to the closest other one.
    const button = closest.map((element) => element.querySelector('button')).find(Boolean)
    if (button) button.focus()
    else if (root) {
      root.tabIndex = -1
      root.focus({ preventScroll: true })
    }
  }

  return (
    <DropdownMenuItem onSelect={hide}>
      <EyeOff />
      {locale.hideColumn}
    </DropdownMenuItem>
  )
}
