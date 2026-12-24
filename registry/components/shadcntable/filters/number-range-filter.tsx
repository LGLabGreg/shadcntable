'use client'

import { filterFn_inNumberRange } from '@tanstack/react-table'

import { Input } from '@/components/ui/input'

import { type FilterComponentProps, type FilterText, defineFilter } from '../lib/filter'
import { createLocaleSection, useLocale } from '../lib/locale'

export type NumberRangeFilterValue = [min?: number, max?: number]

export const numberRangeFilterLocale = createLocaleSection('numberRangeFilter', {
  min: 'Min',
  max: 'Max',
})

export function NumberRangeFilter({
  value = [],
  onChange,
}: FilterComponentProps<NumberRangeFilterValue>) {
  const locale = useLocale(numberRangeFilterLocale)
  const [min, max] = value

  const update = (next: NumberRangeFilterValue) =>
    onChange(next[0] === undefined && next[1] === undefined ? undefined : next)

  const parse = (input: string) => (input === '' ? undefined : Number(input))

  return (
    <div className='flex items-center gap-2'>
      <Input
        type='number'
        inputMode='decimal'
        placeholder={locale.min}
        aria-label={locale.min}
        value={min === undefined ? '' : String(min)}
        onChange={(event) => update([parse(event.target.value), max])}
        className='h-8'
      />
      <span className='text-muted-foreground'>–</span>
      <Input
        type='number'
        inputMode='decimal'
        placeholder={locale.max}
        aria-label={locale.max}
        value={max === undefined ? '' : String(max)}
        onChange={(event) => update([min, parse(event.target.value)])}
        className='h-8'
      />
    </div>
  )
}

/** Keeps rows between two numbers, both included. Either one can be left out. */
export function numberRangeFilter(options?: FilterText) {
  return defineFilter(
    {
      variant: 'numberRange',
      component: NumberRangeFilter,
      filterFn: filterFn_inNumberRange,
    },
    options,
  )
}
