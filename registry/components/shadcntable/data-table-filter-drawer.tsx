'use client'

import type { RowData } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { ListFilter, X } from 'lucide-react'
import type { MouseEvent } from 'react'

import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer'

import { cn } from '@/lib/utils'

import {
  FilterInput,
  type FilterableColumn,
  type FilteringFeatures,
  getFilterRules,
} from './data-table-column-filter'
import { filterBarLocale, filterDrawerLocale } from './features/filtering'
import { getColumnTitle, narrowFeatures } from './lib/features'
import { type DataTableFilter, filterRulesLocale, readFilterValue } from './lib/filter'
import { useLocale, usePageLocale } from './lib/locale'
import type { DataTableInstance } from './lib/types'

interface DrawerFilterProps {
  column: FilterableColumn
  filter: DataTableFilter
}

function DrawerFilter({ column, filter }: DrawerFilterProps) {
  'use no memo'
  const locale = useLocale(filterBarLocale)
  const ruleNames: Record<string, string> = useLocale(filterRulesLocale)
  const title = getColumnTitle(column)
  const rules = getFilterRules(column)
  const { rule } = readFilterValue(column.getFilterValue(), rules)

  const clear = (event: MouseEvent) => {
    // The button goes away, so focus moves to the filter first.
    ;(event.target as HTMLElement)
      .closest('[role=group]')
      ?.querySelector<HTMLElement>(
        '[data-filter-input] :is(input, button, [tabindex="0"])',
      )
      ?.focus()
    column.setFilterValue(undefined)
    announce(locale.filterRemoved(title))
  }

  return (
    <div role='group' aria-label={title} className='space-y-2'>
      <div className='flex min-h-8 items-center gap-2 pointer-coarse:min-h-10'>
        <span className='font-medium'>{title}</span>
        {/* The filter bar can choose another rule. Without a word, "is not" looks like "is". */}
        {rule && rule !== rules[0] && (
          <span className='text-muted-foreground'>{ruleNames[rule] ?? rule}</span>
        )}
        {column.getIsFiltered() && (
          <Button
            variant='ghost'
            size='icon-sm'
            aria-label={locale.removeFilter(title)}
            className='ms-auto pointer-coarse:size-10'
            onClick={clear}
          >
            <X />
          </Button>
        )}
      </div>
      <div data-filter-input=''>
        <FilterInput column={column} filter={filter} title={title} />
      </div>
    </div>
  )
}

interface DataTableFilterDrawerProps<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
> {
  table: DataTableInstance<TFeatures, TData>
  /** Classes of the button, such as `md:hidden` to show it on phones only. */
  className?: string
}

/** A button that opens the filters of all columns with a `meta.filter` in a drawer. */
export function DataTableFilterDrawer<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
>({ table: anyTable, className }: DataTableFilterDrawerProps<TFeatures, TData>) {
  'use no memo'
  const table = narrowFeatures<DataTableInstance<FilteringFeatures, RowData>>(anyTable)
  const locale = useLocale(filterBarLocale)
  const { showRows } = useLocale(filterDrawerLocale)
  const pageLocale = usePageLocale()
  const activeCount = table.state.columnFilters.length
  const { manualFiltering, rowCount } = narrowFeatures<{
    manualFiltering?: boolean
    rowCount?: number
  }>(table.options)
  const count = manualFiltering ? rowCount : table.getFilteredRowModel().rows.length

  return (
    <Drawer>
      <DrawerTrigger
        render={
          <Button
            variant='outline'
            size='sm'
            className={cn('pointer-coarse:h-10', className)}
          />
        }
      >
        <ListFilter />
        {locale.filters}
        {activeCount > 0 && (
          <span className='rounded-sm bg-primary px-1.5 text-xs text-primary-foreground tabular-nums'>
            {activeCount.toLocaleString(pageLocale)}
          </span>
        )}
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{locale.filters}</DrawerTitle>
        </DrawerHeader>
        <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 pointer-coarse:[&_[data-slot=select-trigger]]:h-10 pointer-coarse:[&_input]:h-10'>
          {table.getAllLeafColumns().map((column) => {
            const filter = column.columnDef.meta?.filter
            return filter && column.getCanFilter() ? (
              <DrawerFilter key={column.id} column={column} filter={filter} />
            ) : null
          })}
        </div>
        <DrawerFooter className='flex-row border-t pt-4 *:flex-1'>
          <Button
            variant='outline'
            className='pointer-coarse:h-10'
            disabled={activeCount === 0}
            focusableWhenDisabled
            onClick={() => {
              table.resetColumnFilters(true)
              announce(locale.allCleared)
            }}
          >
            {locale.clearAll}
          </Button>
          <DrawerClose render={<Button className='pointer-coarse:h-10' />}>
            {showRows(count)}
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
