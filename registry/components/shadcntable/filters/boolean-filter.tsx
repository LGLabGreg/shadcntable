'use client'

import { filterFn_equals } from '@tanstack/react-table'

import { Button } from '@/components/ui/button'

import { type FilterComponentProps, type FilterText, defineFilter } from '../lib/filter'
import { FilterCount } from '../lib/filter-count'
import { createLocaleSection, useLocale } from '../lib/locale'

export const booleanFilterLocale = createLocaleSection('booleanFilter', {
  yes: 'Yes',
  no: 'No',
})

export function BooleanFilter({
  value,
  onChange,
  columnTitle,
  facets,
}: FilterComponentProps<boolean>) {
  const locale = useLocale(booleanFilterLocale)

  return (
    <div role='group' aria-label={columnTitle} className='flex gap-2'>
      {[true, false].map((choice) => (
        <Button
          key={String(choice)}
          variant={value === choice ? 'secondary' : 'outline'}
          size='sm'
          aria-pressed={value === choice}
          onClick={() => onChange(value === choice ? undefined : choice)}
          className='flex-1 pointer-coarse:h-10'
        >
          {choice ? locale.yes : locale.no}
          <FilterCount
            count={
              facets?.counts &&
              (facets.counts.find((entry) => entry.value === choice)?.count ?? 0)
            }
          />
        </Button>
      ))}
    </div>
  )
}

function BooleanFilterSummary({ value }: { value: boolean | undefined }) {
  const locale = useLocale(booleanFilterLocale)
  return value ? locale.yes : locale.no
}

/** Keeps rows whose value is `true`, or those whose value is `false`. */
export function booleanFilter(options?: FilterText) {
  return defineFilter(
    {
      variant: 'boolean',
      component: BooleanFilter,
      summary: BooleanFilterSummary,
      rules: { is: filterFn_equals },
      parse: (json) => (typeof json === 'boolean' ? json : undefined),
      jsonHint: 'true or false',
    },
    options,
  )
}
