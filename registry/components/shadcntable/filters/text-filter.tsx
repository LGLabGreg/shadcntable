'use client'

import { filterFn_equalsString, filterFn_includesString } from '@tanstack/react-table'

import { Input } from '@/components/ui/input'

import {
  type FilterComponentProps,
  type FilterText,
  defineFilter,
  not,
} from '../lib/filter'
import { useDraft } from './use-draft'

export type TextFilterValue = string

export interface TextFilterOptions {
  placeholder?: string
  /** Delay before the typed value is applied. Defaults to 300ms. */
  debounceMs?: number
}

export function TextFilter({
  value,
  onChange,
  columnTitle,
  placeholder,
  debounceMs = 300,
}: FilterComponentProps<TextFilterValue> & TextFilterOptions) {
  const { draft, change, apply } = useDraft(value, onChange, debounceMs)

  return (
    <Input
      value={draft ?? ''}
      placeholder={placeholder}
      aria-label={columnTitle}
      onChange={(event) => change(event.target.value || undefined)}
      onBlur={apply}
      className='h-8'
    />
  )
}

/** Keeps rows whose value contains, doesn't contain or is the typed text, ignoring case. */
export function textFilter(options?: TextFilterOptions & FilterText) {
  return defineFilter(
    {
      variant: 'text',
      component: TextFilter,
      rules: {
        contains: filterFn_includesString,
        notContains: not(filterFn_includesString),
        is: filterFn_equalsString,
      },
      parse: (json) => (typeof json === 'string' && json !== '' ? json : undefined),
      jsonHint: '"text"',
    },
    options,
  )
}
