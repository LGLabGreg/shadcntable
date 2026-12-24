'use client'

import { filterFn_inNumberRange } from '@tanstack/react-table'
import { pageLocale } from '@ui-sdk/core'
import { useId } from 'react'

import { Input } from '@/components/ui/input'

import { type FilterComponentProps, type FilterText, defineFilter } from '../lib/filter'
import { createLocaleSection, useLocale } from '../lib/locale'
import { useDraft } from './use-draft'

export type NumberRangeFilterValue = [min?: number, max?: number]

export const numberRangeFilterLocale = createLocaleSection('numberRangeFilter', {
  min: 'Min',
  max: 'Max',
  minOf: (title: string) => `Min ${title}`,
  maxOf: (title: string) => `Max ${title}`,
  range: (min: string, max: string) => `From ${min} to ${max}`,
  atLeast: (min: string) => `at least ${min}`,
  atMost: (max: string) => `at most ${max}`,
})

const formatNumber = (value = 0) => value.toLocaleString(pageLocale())

export function NumberRangeFilter({
  value,
  onChange,
  columnTitle,
  facets,
}: FilterComponentProps<NumberRangeFilterValue>) {
  const locale = useLocale(numberRangeFilterLocale)
  const { draft, change, apply } = useDraft(value, onChange)
  const [min, max] = draft ?? []
  const rangeId = useId()
  const hasRange = facets?.min !== undefined && facets.max !== undefined

  const update = (next: NumberRangeFilterValue) =>
    change(next[0] === undefined && next[1] === undefined ? undefined : next)

  const parse = (input: string) => (input === '' ? undefined : Number(input))

  return (
    <div className='space-y-2'>
      <div className='flex items-center gap-2'>
        <Input
          type='number'
          inputMode='decimal'
          placeholder={locale.min}
          aria-label={locale.minOf(columnTitle)}
          aria-describedby={hasRange ? rangeId : undefined}
          value={min === undefined ? '' : String(min)}
          onChange={(event) => update([parse(event.target.value), max])}
          onBlur={apply}
          className='h-8'
        />
        <span className='text-muted-foreground'>–</span>
        <Input
          type='number'
          inputMode='decimal'
          placeholder={locale.max}
          aria-label={locale.maxOf(columnTitle)}
          aria-describedby={hasRange ? rangeId : undefined}
          value={max === undefined ? '' : String(max)}
          onChange={(event) => update([min, parse(event.target.value)])}
          onBlur={apply}
          className='h-8'
        />
      </div>
      {hasRange && (
        <p id={rangeId} className='text-xs text-muted-foreground'>
          {locale.range(formatNumber(facets.min), formatNumber(facets.max))}
        </p>
      )}
    </div>
  )
}

function NumberRangeFilterSummary({
  value = [],
}: {
  value: NumberRangeFilterValue | undefined
}) {
  const [min, max] = value
  const locale = useLocale(numberRangeFilterLocale)
  if (min === undefined) return locale.atMost(formatNumber(max))
  if (max === undefined) return locale.atLeast(formatNumber(min))
  return `${formatNumber(min)} – ${formatNumber(max)}`
}

/** Keeps rows between two numbers, both included. Either one can be left out. */
export function numberRangeFilter(options?: FilterText) {
  return defineFilter(
    {
      variant: 'numberRange',
      component: NumberRangeFilter,
      summary: NumberRangeFilterSummary,
      rules: { between: filterFn_inNumberRange },
    },
    options,
  )
}
