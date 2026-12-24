'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { ListFilter } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { cn } from '@/lib/utils'

import { type filtering, filteringLocale } from './features/filtering'
import { getColumnTitle, narrowFeatures } from './lib/features'
import {
  type DataTableFilter,
  type FilterFacets,
  createFilterValue,
  filterRulesLocale,
  readFilterValue,
} from './lib/filter'
import { useLocale } from './lib/locale'
import type { DataTableColumn, WithFeatures } from './lib/types'

export type FilteringFeatures = Pick<
  typeof filtering,
  'columnFilteringFeature' | 'columnMeta'
>
export type FilterableColumn = DataTableColumn<FilteringFeatures, RowData>

// UI SDK popups render inside the header cell, so without this the table's text,
// caption and row border styles also apply to a filter and to the calendar in it.
export const RESET_TABLE_STYLES =
  'caption-top font-normal whitespace-normal [&_th]:text-center [&_tr]:border-b-0'

interface ColumnFilterProps<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
}

type OptionalColumn = Partial<
  DataTableColumn<WithFeatures<'columnFacetingFeature'>, RowData>
>

interface OptionalOptions {
  meta?: { facets?: Record<string, FilterFacets | undefined> }
  manualFiltering?: boolean
  manualPagination?: boolean
}

/** The counts of the `faceting` feature, or `undefined` without it. */
function getFacets(column: FilterableColumn): FilterFacets | undefined {
  const values = narrowFeatures<OptionalColumn>(column)
  if (!values.getFacetedUniqueValues) return undefined

  const options = narrowFeatures<OptionalOptions>(column.table.options)
  const fromServer = options.meta?.facets?.[column.id]
  // The table has only some of the server's rows, so its own counts would be wrong.
  if (fromServer || options.manualFiltering || options.manualPagination) return fromServer

  const counts = new Map<unknown, number>()
  let min = Infinity
  let max = -Infinity
  for (const [cellValue, count] of values.getFacetedUniqueValues()) {
    for (const value of Array.isArray(cellValue) ? new Set(cellValue) : [cellValue]) {
      counts.set(value, (counts.get(value) ?? 0) + count)
      if (typeof value !== 'number' || !Number.isFinite(value)) continue
      min = Math.min(min, value)
      max = Math.max(max, value)
    }
  }
  return {
    counts: Array.from(counts, ([value, count]) => ({ value, count })),
    ...(min <= max && { min, max }),
  }
}

/** The rules of the column's filter. A column with its own `filterFn` has none. */
export function getFilterRules(column: FilterableColumn): string[] {
  const { filterFn, meta } = column.columnDef
  const filter = meta?.filter
  return filter?.rules && filter.filterFn === filterFn ? filter.rules : []
}

interface FilterInputProps {
  column: FilterableColumn
  filter: DataTableFilter
  title: string
  /** The rule to store a value with. Defaults to the active one. */
  rule?: string
  onChange?: (value: unknown) => void
}

/** The component of a filter, connected to its column. */
export function FilterInput({
  column,
  filter: { component: Component, ...options },
  title,
  onChange,
  ...props
}: FilterInputProps) {
  'use no memo'
  const rules = getFilterRules(column)
  const stored = readFilterValue(column.getFilterValue(), rules)
  const rule = props.rule ?? stored.rule

  return (
    <Component
      {...options}
      value={stored.value}
      onChange={(value) => {
        column.setFilterValue(createFilterValue(value, rule, rules))
        onChange?.(value)
      }}
      columnTitle={title}
      rule={rule}
      facets={getFacets(column)}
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

  return filter ? (
    <FilterInput column={column} filter={filter} title={getColumnTitle(column)} />
  ) : null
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
>(props: DataTableColumnFilterProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<FilterableColumn>(props.column)
  const locale = useLocale(filteringLocale)
  const ruleNames: Record<string, string> = useLocale(filterRulesLocale)
  const filter = column.columnDef.meta?.filter
  if (!filter || !column.getCanFilter()) return null

  const { title = getColumnTitle(column) } = props
  const rules = getFilterRules(column)
  const { rule } = readFilterValue(column.getFilterValue(), rules)

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant='ghost'
            size='icon-sm'
            aria-label={locale.filterColumn(title)}
            data-active={column.getIsFiltered() || undefined}
            className='text-muted-foreground data-active:bg-accent data-active:text-accent-foreground'
          />
        }
      >
        <ListFilter />
      </PopoverTrigger>
      <PopoverContent
        align='start'
        aria-label={locale.filterColumn(title)}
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
        {/* The filter bar can choose another rule. Without a word, "is not" looks like "is". */}
        {rule !== rules[0] && rule && (
          <p className='text-muted-foreground'>{ruleNames[rule] ?? rule}</p>
        )}
        <FilterInput column={column} filter={filter} title={title} />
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
