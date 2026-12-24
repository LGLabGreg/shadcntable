'use client'

import type { CellData, RowData, TableFeatures } from '@tanstack/react-table'
import { Children, Fragment, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { cn } from '@/lib/utils'

import { getColumnTitle } from './lib/features'
import type { DataTableColumn } from './lib/types'

interface DataTableColumnHeaderProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
  /** Defaults to `meta.label`, then the column id. */
  title?: string
  /** Shown after the title, inside the menu button. */
  icon?: ReactNode
  /** Shown next to the menu button, e.g. a filter. */
  actions?: ReactNode
  /**
   * Menu items. A separator goes between each child. Leave out the ones the
   * column can't use: without children, the title is plain text.
   */
  children?: ReactNode
  className?: string
}

/** A column title with a menu. Features bring the menu items. */
export function DataTableColumnHeader<
  TFeatures extends TableFeatures,
  TData extends RowData,
  TValue extends CellData,
>({
  column,
  title = getColumnTitle(column),
  icon,
  actions,
  children,
  className,
}: DataTableColumnHeaderProps<TFeatures, TData, TValue>) {
  'use no memo'
  const groups = Children.toArray(children)

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {groups.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant='ghost' size='sm' className='-ml-2.5' />}
          >
            {title}
            {icon}
          </DropdownMenuTrigger>
          <DropdownMenuContent className='w-auto font-normal'>
            {groups.map((group, index) => (
              <Fragment key={index}>
                {index > 0 && <DropdownMenuSeparator />}
                {group}
              </Fragment>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span>{title}</span>
      )}
      {actions}
    </div>
  )
}
