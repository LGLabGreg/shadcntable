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
} from '../lib/filter'

export type SelectFilterValue = string | number

export interface SelectFilterOptions {
  options: FilterOption[]
  placeholder?: string
}

export function SelectFilter({
  value,
  onChange,
  options,
  placeholder,
}: FilterComponentProps<SelectFilterValue> & SelectFilterOptions) {
  return (
    <Select
      items={options.map((option) => ({
        label: option.label,
        value: String(option.value),
      }))}
      value={value === undefined ? null : String(value)}
      onValueChange={(next) =>
        onChange(options.find((option) => String(option.value) === next)?.value)
      }
    >
      <SelectTrigger size='sm' className='w-full'>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={String(option.value)}>
            {option.icon && <option.icon className='text-muted-foreground' />}
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Keeps rows whose value equals the chosen option. */
export function selectFilter(options: SelectFilterOptions & FilterText) {
  return defineFilter(
    { variant: 'select', component: SelectFilter, filterFn: filterFn_equals },
    options,
  )
}
