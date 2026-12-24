'use client'

import { filterFn_equalsString, filterFn_includesString } from '@tanstack/react-table'
import { useEffect, useRef, useState } from 'react'

import { Input } from '@/components/ui/input'

import {
  type FilterComponentProps,
  type FilterText,
  defineFilter,
  not,
} from '../lib/filter'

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
  const [draft, setDraft] = useState(value ?? '')
  const [committed, setCommitted] = useState(value)

  // Reset the draft when the value changes from outside, e.g. "Clear filter".
  if (value !== committed) {
    setCommitted(value)
    setDraft(value ?? '')
  }
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timeout.current), [])

  return (
    <Input
      value={draft}
      placeholder={placeholder}
      aria-label={columnTitle}
      onChange={(event) => {
        const next = event.target.value
        setDraft(next)
        clearTimeout(timeout.current)
        timeout.current = setTimeout(() => onChange(next || undefined), debounceMs)
      }}
      // Closing the popover removes this input, so what was typed last is applied now.
      onBlur={() => {
        clearTimeout(timeout.current)
        if (draft !== (value ?? '')) onChange(draft || undefined)
      }}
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
    },
    options,
  )
}
