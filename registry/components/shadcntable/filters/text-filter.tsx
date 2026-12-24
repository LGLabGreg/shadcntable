'use client'

import { filterFn_includesString } from '@tanstack/react-table'
import { useEffect, useRef, useState } from 'react'

import { Input } from '@/components/ui/input'

import { type FilterComponentProps, type FilterText, defineFilter } from '../lib/filter'

export type TextFilterValue = string

export interface TextFilterOptions {
  placeholder?: string
  /** Delay before the typed value is applied. Defaults to 300ms. */
  debounceMs?: number
}

export function TextFilter({
  value,
  onChange,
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
      onChange={(event) => {
        const next = event.target.value
        setDraft(next)
        clearTimeout(timeout.current)
        timeout.current = setTimeout(() => onChange(next || undefined), debounceMs)
      }}
      className='h-8'
    />
  )
}

/** Keeps rows whose value contains the typed text, ignoring case. */
export function textFilter(options?: TextFilterOptions & FilterText) {
  return defineFilter(
    { variant: 'text', component: TextFilter, filterFn: filterFn_includesString },
    options,
  )
}
