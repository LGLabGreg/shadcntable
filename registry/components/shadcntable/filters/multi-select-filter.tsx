'use client'

import { constructFilterFn } from '@tanstack/react-table'

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'

import {
  type FilterComponentProps,
  type FilterOption,
  type FilterText,
  defineFilter,
  getFilterOptions,
  isOptionValue,
  not,
} from '../lib/filter'
import { FilterCount } from '../lib/filter-count'
import { createLocaleSection, useLocale } from '../lib/locale'

export type MultiSelectFilterValue = Array<string | number>

export interface MultiSelectFilterOptions {
  /** With the `faceting` feature, defaults to the values in the rows. */
  options?: FilterOption[]
}

export const multiSelectFilterLocale = createLocaleSection('multiSelectFilter', {
  search: 'Search...',
  searchColumn: (title: string) => `Search ${title}`,
  noResults: 'No results found.',
})

export function MultiSelectFilter({
  value = [],
  onChange,
  columnTitle,
  facets,
  options,
}: FilterComponentProps<MultiSelectFilterValue> & MultiSelectFilterOptions) {
  const locale = useLocale(multiSelectFilterLocale)

  const toggle = (optionValue: string | number) => {
    const next = value.includes(optionValue)
      ? value.filter((selected) => selected !== optionValue)
      : [...value, optionValue]
    onChange(next.length > 0 ? next : undefined)
  }

  return (
    <Command className='rounded-md border'>
      <CommandInput
        placeholder={locale.search}
        aria-label={locale.searchColumn(columnTitle)}
      />
      {/* A listbox can't have the status message in it. */}
      <CommandEmpty>{locale.noResults}</CommandEmpty>
      <CommandList aria-label={columnTitle}>
        <CommandGroup>
          {getFilterOptions(options, facets, value).map((option) => {
            const isSelected = value.includes(option.value)
            return (
              <CommandItem
                key={option.value}
                value={String(option.value)}
                label={option.label}
                onSelect={() => toggle(option.value)}
                data-checked={isSelected}
                aria-checked={isSelected}
              >
                {option.icon && <option.icon className='text-muted-foreground' />}
                {option.label}
                <FilterCount count={option.count} />
              </CommandItem>
            )
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  )
}

const filterFn = constructFilterFn({
  filter: (dataValue: unknown, filterValue: MultiSelectFilterValue) =>
    Array.isArray(dataValue)
      ? dataValue.some((value) => filterValue.includes(value))
      : filterValue.includes(dataValue as string | number),
  autoRemove: (value: MultiSelectFilterValue | undefined) => !value?.length,
})

function MultiSelectFilterSummary({
  value = [],
  options = [],
}: MultiSelectFilterOptions & { value: MultiSelectFilterValue | undefined }) {
  return value
    .map((chosen) => options.find((option) => option.value === chosen)?.label ?? chosen)
    .join(', ')
}

/**
 * Keeps rows whose value is one of the chosen options, or none of them. Array
 * values, such as tags, match when they contain at least one of them.
 */
export function multiSelectFilter(options?: MultiSelectFilterOptions & FilterText) {
  return defineFilter(
    {
      variant: 'multiSelect',
      component: MultiSelectFilter,
      summary: MultiSelectFilterSummary,
      rules: { anyOf: filterFn, noneOf: not(filterFn) },
      parse: (json) =>
        Array.isArray(json) && json.length > 0 && json.every(isOptionValue)
          ? json
          : undefined,
      jsonHint: 'a list of values, e.g. ["a", "b"]',
    },
    options,
  )
}
