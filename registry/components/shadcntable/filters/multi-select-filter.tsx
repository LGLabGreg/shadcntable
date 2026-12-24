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
} from '../lib/filter'
import { createLocaleSection, useLocale } from '../lib/locale'

export type MultiSelectFilterValue = Array<string | number>

export interface MultiSelectFilterOptions {
  options: FilterOption[]
}

export const multiSelectFilterLocale = createLocaleSection('multiSelectFilter', {
  search: 'Search...',
  noResults: 'No results found.',
})

export function MultiSelectFilter({
  value = [],
  onChange,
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
      <CommandInput placeholder={locale.search} />
      <CommandList>
        <CommandEmpty>{locale.noResults}</CommandEmpty>
        <CommandGroup>
          {options.map((option) => {
            const isSelected = value.includes(option.value)
            return (
              <CommandItem
                key={option.value}
                value={String(option.value)}
                onSelect={() => toggle(option.value)}
                data-checked={isSelected}
                aria-checked={isSelected}
              >
                {option.icon && <option.icon className='text-muted-foreground' />}
                {option.label}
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

/**
 * Keeps rows whose value is one of the chosen options. Array values, such as
 * tags, match when they contain at least one of them.
 */
export function multiSelectFilter(options: MultiSelectFilterOptions & FilterText) {
  return defineFilter(
    { variant: 'multiSelect', component: MultiSelectFilter, filterFn },
    options,
  )
}
