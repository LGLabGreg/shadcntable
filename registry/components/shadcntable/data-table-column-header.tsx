'use client'

import type { RowData } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronsUpDown, EyeOff, ListFilter, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { cn } from '@/lib/utils'

import { DataTableColumnFilter } from './data-table-column-filter'
import { useDataTableLocale } from './lib/locale'
import type { DataTableColumn } from './lib/types'

// UI SDK popups render inside the header cell, so without this the table's text,
// caption and row border styles also apply to a filter and to the calendar in it.
const RESET_TABLE_STYLES =
  'caption-top font-normal whitespace-normal [&_th]:text-center [&_tr]:border-b-0'

interface DataTableColumnHeaderProps<TData extends RowData, TValue> {
  column: DataTableColumn<TData, TValue>
  /** Defaults to `meta.label`, then the column id. */
  title?: string
  className?: string
}

export function DataTableColumnHeader<TData extends RowData, TValue>({
  column,
  title = column.columnDef.meta?.label ?? column.id,
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  'use no memo'
  const locale = useDataTableLocale()
  const canSort = column.getCanSort()
  const canHide = column.getCanHide()
  const filter = column.columnDef.meta?.filter
  const canFilter = filter !== undefined && column.getCanFilter()

  if (!canSort && !canHide && !canFilter) {
    return <div className={className}>{title}</div>
  }

  const sorted = column.getIsSorted()
  const SortIcon =
    sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {canSort || canHide ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant='ghost' size='sm' className='-ml-2.5' />}
          >
            {title}
            {canSort && <SortIcon className='text-muted-foreground' />}
          </DropdownMenuTrigger>
          <DropdownMenuContent className='w-auto font-normal'>
            {canSort && (
              <>
                <DropdownMenuItem onSelect={() => column.toggleSorting(false)}>
                  <ArrowUp />
                  {locale.columnHeader.sortAscending}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => column.toggleSorting(true)}>
                  <ArrowDown />
                  {locale.columnHeader.sortDescending}
                </DropdownMenuItem>
                {sorted && (
                  <DropdownMenuItem onSelect={() => column.clearSorting()}>
                    <X />
                    {locale.columnHeader.clearSorting}
                  </DropdownMenuItem>
                )}
              </>
            )}
            {canSort && canHide && <DropdownMenuSeparator />}
            {canHide && (
              <DropdownMenuItem onSelect={() => column.toggleVisibility(false)}>
                <EyeOff />
                {locale.columnHeader.hideColumn}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span>{title}</span>
      )}

      {canFilter && (
        <Popover>
          <PopoverTrigger
            render={
              <Button
                variant='ghost'
                size='icon-sm'
                aria-label={locale.columnHeader.filterColumn(title)}
                data-active={column.getIsFiltered() || undefined}
                className='text-muted-foreground data-active:bg-accent data-active:text-accent-foreground'
              />
            }
          >
            <ListFilter />
          </PopoverTrigger>
          <PopoverContent
            align='start'
            className={cn('w-auto min-w-64 gap-3', RESET_TABLE_STYLES)}
          >
            {(filter.title || filter.description) && (
              <div className='space-y-1'>
                {filter.title && (
                  <h4 className='font-medium leading-none'>{filter.title}</h4>
                )}
                {filter.description && (
                  <p className='text-sm text-muted-foreground'>{filter.description}</p>
                )}
              </div>
            )}
            <DataTableColumnFilter column={column} />
            {column.getIsFiltered() && (
              <Button
                variant='outline'
                size='sm'
                className='w-full'
                onClick={() => column.setFilterValue(undefined)}
              >
                {locale.columnHeader.clearFilter}
              </Button>
            )}
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}
