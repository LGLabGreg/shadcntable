'use client'

import type { RowData } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { ListFilterPlus, X } from 'lucide-react'
import { type ComponentProps, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { cn } from '@/lib/utils'

import {
  FilterInput,
  type FilterableColumn,
  type FilteringFeatures,
  getFilterRules,
} from './data-table-column-filter'
import { filterBarLocale, filteringLocale } from './features/filtering'
import { getColumnTitle, narrowFeatures } from './lib/features'
import {
  type DataTableFilter,
  createFilterValue,
  filterRulesLocale,
  readFilterValue,
} from './lib/filter'
import { useLocale } from './lib/locale'
import type { DataTableInstance } from './lib/types'

/** A filter without a value. It isn't in the table's state, because it filters nothing yet. */
interface Draft {
  id: string
  rule?: string
}

const PART =
  'h-8 rounded-none px-2 font-normal focus-visible:z-10 pointer-coarse:h-10 pointer-coarse:px-3'

interface FilterChipProps {
  column: FilterableColumn
  filter: DataTableFilter
  draft: Draft | undefined
  onDraftChange: (draft: Draft | undefined) => void
  onRemove: () => void
}

function FilterChip({ column, filter, draft, onDraftChange, onRemove }: FilterChipProps) {
  'use no memo'
  const locale = useLocale(filterBarLocale)
  const { filterColumn } = useLocale(filteringLocale)
  const ruleNames: Record<string, string> = useLocale(filterRulesLocale)
  // A new chip opens itself. It can't start open: UI SDK would leave focus where it is.
  const [open, setOpen] = useState(false)
  const isNew = useRef(!!draft)
  const valueButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (isNew.current) setOpen(true)
    isNew.current = false
  }, [])

  const title = getColumnTitle(column)
  const rules = getFilterRules(column)
  const stored = readFilterValue(column.getFilterValue(), rules)
  const rule = draft?.rule ?? stored.rule
  const Summary = filter.summary

  const setRule = (next: string) => {
    if (stored.value === undefined) onDraftChange({ id: column.id, rule: next })
    else column.setFilterValue(createFilterValue(stored.value, next, rules))
  }

  return (
    <div
      role='group'
      aria-label={title}
      data-slot='data-table-filter-chip'
      className='flex max-w-full items-center rounded-md border shadow-xs'
    >
      <span className='shrink-0 px-2 text-sm font-medium'>{title}</span>
      {rule && rules.length > 1 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant='ghost'
                size='sm'
                className={cn(PART, 'text-muted-foreground')}
              />
            }
          >
            <span className='sr-only'>{title} </span>
            <span>{ruleNames[rule] ?? rule}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent className='w-auto'>
            <DropdownMenuRadioGroup value={rule} onValueChange={setRule}>
              {rules.map((name) => (
                <DropdownMenuRadioItem key={name} value={name} closeOnSelect>
                  {ruleNames[name] ?? name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          ref={valueButton}
          render={
            <Button
              variant='ghost'
              size='sm'
              className={cn(
                PART,
                'min-w-0 shrink',
                stored.value === undefined && 'text-muted-foreground',
              )}
            />
          }
        >
          <span className='sr-only'>{title} </span>
          <span className='max-w-60 truncate'>
            {stored.value === undefined ? (
              locale.chooseValue
            ) : Summary ? (
              <Summary {...filter} value={stored.value} rule={rule} />
            ) : typeof stored.value === 'string' ? (
              stored.value
            ) : (
              JSON.stringify(stored.value)
            )}
          </span>
        </PopoverTrigger>
        <PopoverContent
          align='start'
          // A chip that opened itself has no trigger to go back to.
          finalFocus={() => valueButton.current}
          aria-label={filterColumn(title)}
          className='w-auto min-w-64'
        >
          <FilterInput
            column={column}
            filter={filter}
            title={title}
            rule={rule}
            onChange={(value) =>
              // The chip stays while its popover is open and the last value goes.
              onDraftChange(value === undefined ? { id: column.id, rule } : undefined)
            }
          />
        </PopoverContent>
      </Popover>
      <Button
        variant='ghost'
        size='icon-sm'
        aria-label={locale.removeFilter(title)}
        data-remove-filter
        onClick={onRemove}
        className='rounded-s-none focus-visible:z-10 pointer-coarse:size-10'
      >
        <X />
      </Button>
    </div>
  )
}

interface DataTableFilterBarProps<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
> extends Omit<ComponentProps<'div'>, 'children'> {
  table: DataTableInstance<TFeatures, TData>
}

/**
 * Shows each active filter with its rule and value, in the order of the columns,
 * and adds filters for the columns with a `meta.filter`.
 */
export function DataTableFilterBar<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
>({ table: anyTable, className, ...props }: DataTableFilterBarProps<TFeatures, TData>) {
  'use no memo'
  const table = narrowFeatures<DataTableInstance<FilteringFeatures, RowData>>(anyTable)
  const locale = useLocale(filterBarLocale)
  const [draft, setDraft] = useState<Draft>()
  const bar = useRef<HTMLDivElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)

  const filterable = table
    .getAllLeafColumns()
    .flatMap((column) =>
      column.columnDef.meta?.filter && column.getCanFilter()
        ? [{ column, filter: column.columnDef.meta.filter }]
        : [],
    )
  const isShown = ({ column }: (typeof filterable)[number]) =>
    column.getIsFiltered() || column.id === draft?.id
  const shown = filterable.filter(isShown)
  const addable = filterable.filter((entry) => !isShown(entry))

  const remove = (column: FilterableColumn, index: number) => {
    flushSync(() => {
      column.setFilterValue(undefined)
      if (draft?.id === column.id) setDraft(undefined)
    })
    announce(locale.filterRemoved(getColumnTitle(column)))
    const left = [
      ...(bar.current?.querySelectorAll<HTMLElement>('[data-remove-filter]') ?? []),
    ]
    const neighbour = left[Math.min(index, left.length - 1)] ?? addButton.current
    neighbour?.focus()
  }

  return (
    <div
      ref={bar}
      role='group'
      aria-label={locale.filters}
      data-slot='data-table-filter-bar'
      className={cn('flex flex-wrap items-center gap-2', className)}
      {...props}
    >
      {shown.map(({ column, filter }, index) => (
        <FilterChip
          key={column.id}
          column={column}
          filter={filter}
          draft={draft?.id === column.id ? draft : undefined}
          onDraftChange={(next) =>
            // The draft can be the chip of another column.
            setDraft((last) => next ?? (last?.id === column.id ? undefined : last))
          }
          onRemove={() => remove(column, index)}
        />
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={addButton}
          disabled={addable.length === 0}
          render={
            <Button
              variant='outline'
              size='sm'
              className='border-dashed pointer-coarse:h-10'
            />
          }
        >
          <ListFilterPlus />
          {locale.addFilter}
        </DropdownMenuTrigger>
        <DropdownMenuContent className='w-auto'>
          {addable.map(({ column }) => (
            <DropdownMenuItem
              key={column.id}
              onSelect={() => setDraft({ id: column.id })}
              className='pointer-coarse:py-2.5'
            >
              {getColumnTitle(column)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {shown.length > 0 && (
        <Button
          variant='ghost'
          size='sm'
          className='pointer-coarse:h-10'
          onClick={() => {
            flushSync(() => {
              table.resetColumnFilters(true)
              setDraft(undefined)
            })
            announce(locale.allCleared)
            addButton.current?.focus()
          }}
        >
          {locale.clearAll}
        </Button>
      )}
    </div>
  )
}
