'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { ListFilter } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { cn } from '@/lib/utils'

import { type filtering, filteringLocale } from './features/filtering'
import { getColumnTitle, narrowFeatures } from './lib/features'
import type { DataTableFilter } from './lib/filter'
import { useLocale } from './lib/locale'
import type { DataTableColumn } from './lib/types'

type FilteringFeatures = Pick<typeof filtering, 'columnFilteringFeature' | 'columnMeta'>
type FilterableColumn = DataTableColumn<FilteringFeatures, RowData>

// UI SDK popups render inside the header cell, so without this the table's text,
// caption and row border styles also apply to a filter and to the calendar in it.
const RESET_TABLE_STYLES =
  'caption-top font-normal whitespace-normal [&_th]:text-center [&_tr]:border-b-0'

interface ColumnFilterProps<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
}

function FilterInput({
  column,
  filter: { component: Component, ...options },
}: {
  column: FilterableColumn
  filter: DataTableFilter
}) {
  'use no memo'
  return (
    <Component
      {...options}
      value={column.getFilterValue()}
      onChange={(value) => column.setFilterValue(value)}
    />
  )
}

/** The input of a column's `meta.filter`, for use outside a header. */
export function DataTableFilterInput<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
  TValue extends CellData,
>(props: ColumnFilterProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<FilterableColumn>(props.column)
  const filter = column.columnDef.meta?.filter

  return filter ? <FilterInput column={column} filter={filter} /> : null
}

interface DataTableColumnFilterProps<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
  TValue extends CellData,
> extends ColumnFilterProps<TFeatures, TData, TValue> {
  /** Names the button. Defaults to `meta.label`, then the column id. */
  title?: string
}

/** A button that opens the column's `meta.filter`. Renders nothing without one. */
export function DataTableColumnFilter<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
  TValue extends CellData,
>({ title, ...props }: DataTableColumnFilterProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<FilterableColumn>(props.column)
  const locale = useLocale(filteringLocale)
  const filter = column.columnDef.meta?.filter
  if (!filter || !column.getCanFilter()) return null

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant='ghost'
            size='icon-sm'
            aria-label={locale.filterColumn(title ?? getColumnTitle(column))}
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
            {filter.title && <h4 className='font-medium leading-none'>{filter.title}</h4>}
            {filter.description && (
              <p className='text-sm text-muted-foreground'>{filter.description}</p>
            )}
          </div>
        )}
        <FilterInput column={column} filter={filter} />
        {column.getIsFiltered() && (
          <Button
            variant='outline'
            size='sm'
            className='w-full'
            onClick={() => column.setFilterValue(undefined)}
          >
            {locale.clearFilter}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
