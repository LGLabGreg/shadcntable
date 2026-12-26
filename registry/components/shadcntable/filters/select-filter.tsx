'use client'

import { filterFn_equals } from '@tanstack/react-table'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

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

export type SelectFilterValue = string | number

export interface SelectFilterOptions {
  /** With the `faceting` feature, defaults to the values in the rows. */
  options?: FilterOption[]
  placeholder?: string
}

export function SelectFilter({
  value,
  onChange,
  columnTitle,
  facets,
  options,
  placeholder,
}: FilterComponentProps<SelectFilterValue> & SelectFilterOptions) {
  const items = getFilterOptions(options, facets, value === undefined ? [] : [value])

  return (
    <Select
      items={items.map((option) => ({
        label: option.label,
        value: String(option.value),
      }))}
      value={value === undefined ? null : String(value)}
      onValueChange={(next) =>
        onChange(items.find((option) => String(option.value) === next)?.value)
      }
    >
      <SelectTrigger size='sm' className='w-full' aria-label={columnTitle}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {items.map((option) => (
          <SelectItem key={option.value} value={String(option.value)}>
            {option.icon && <option.icon className='text-muted-foreground' />}
            {option.label}
            <FilterCount count={option.count} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function SelectFilterSummary({
  value,
  options = [],
}: SelectFilterOptions & { value: SelectFilterValue | undefined }) {
  return options.find((option) => option.value === value)?.label ?? value
}

/** Keeps rows whose value is, or is not, the chosen option. */
export function selectFilter(options?: SelectFilterOptions & FilterText) {
  return defineFilter(
    {
      variant: 'select',
      component: SelectFilter,
      summary: SelectFilterSummary,
      rules: { is: filterFn_equals, isNot: not(filterFn_equals) },
      parse: (json) => (isOptionValue(json) ? json : undefined),
      jsonHint: 'one value, e.g. "a"',
    },
    options,
  )
}
