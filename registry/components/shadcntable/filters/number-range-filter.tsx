'use client'

import { filterFn_inNumberRange } from '@tanstack/react-table'
import { type ComponentProps, useId, useState } from 'react'

import { Input } from '@/components/ui/input'

import { type FilterComponentProps, type FilterText, defineFilter } from '../lib/filter'
import { createLocaleSection, useLocale, usePageLocale } from '../lib/locale'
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

function useFormatNumber() {
  const pageLocale = usePageLocale()
  return (value = 0) => value.toLocaleString(pageLocale)
}

const parse = (text: string) => (text === '' ? undefined : Number(text))

interface NumberInputProps extends Omit<
  ComponentProps<typeof Input>,
  'value' | 'onChange'
> {
  value: number | undefined
  onChange: (value: number | undefined) => void
}

function NumberInput({ value, onChange, ...props }: NumberInputProps) {
  // "1.0" is the number 1, but has to stay as it is on the way to "1.05".
  const [text, setText] = useState('')
  return (
    <Input
      type='number'
      inputMode='decimal'
      className='h-8'
      value={parse(text) === value ? text : String(value ?? '')}
      onChange={(event) => {
        setText(event.target.value)
        onChange(parse(event.target.value))
      }}
      {...props}
    />
  )
}

export function NumberRangeFilter({
  value,
  onChange,
  columnTitle,
  facets,
}: FilterComponentProps<NumberRangeFilterValue>) {
  const locale = useLocale(numberRangeFilterLocale)
  const formatNumber = useFormatNumber()
  const { draft, change, apply } = useDraft(value, onChange)
  const [min, max] = draft ?? []
  const rangeId = useId()
  const hasRange = facets?.min !== undefined && facets.max !== undefined

  const update = (next: NumberRangeFilterValue) =>
    change(next[0] === undefined && next[1] === undefined ? undefined : next)

  return (
    <div className='space-y-2'>
      <div className='flex items-center gap-2'>
        <NumberInput
          placeholder={locale.min}
          aria-label={locale.minOf(columnTitle)}
          aria-describedby={hasRange ? rangeId : undefined}
          value={min}
          onChange={(next) => update([next, max])}
          onBlur={apply}
        />
        <span className='text-muted-foreground'>–</span>
        <NumberInput
          placeholder={locale.max}
          aria-label={locale.maxOf(columnTitle)}
          aria-describedby={hasRange ? rangeId : undefined}
          value={max}
          onChange={(next) => update([min, next])}
          onBlur={apply}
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
  const formatNumber = useFormatNumber()
  if (min === undefined) return locale.atMost(formatNumber(max))
  if (max === undefined) return locale.atLeast(formatNumber(min))
  return `${formatNumber(min)} – ${formatNumber(max)}`
}

// The table swaps a reversed range itself. A server would find nothing.
const sortRange = ([min, max]: NumberRangeFilterValue): NumberRangeFilterValue =>
  min != null && max != null && min > max ? [max, min] : [min, max]

function parseRange(json: unknown): NumberRangeFilterValue | undefined {
  if (!Array.isArray(json)) return undefined
  const [min, max] = json.map((end) => (Number.isFinite(end) ? Number(end) : undefined))
  return min === undefined && max === undefined ? undefined : [min, max]
}

/** Keeps rows between two numbers, both included. Either one can be left out. */
export function numberRangeFilter(options?: FilterText) {
  return defineFilter(
    {
      variant: 'numberRange',
      component: NumberRangeFilter,
      summary: NumberRangeFilterSummary,
      rules: { between: filterFn_inNumberRange },
      toRequest: sortRange,
      parse: parseRange,
      jsonHint: '[lowest, highest], with null for an open end, e.g. [10, null]',
    },
    options,
  )
}
