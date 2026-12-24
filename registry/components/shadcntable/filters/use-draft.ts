'use client'

import { useEffect, useRef, useState } from 'react'

/** Holds what is being typed in a filter, and applies it after a short pause. */
export function useDraft<TValue>(
  value: TValue | undefined,
  onChange: (value: TValue | undefined) => void,
  debounceMs = 300,
) {
  const [draft, setDraft] = useState(value)
  const [committed, setCommitted] = useState(value)

  // Reset the draft when the value changes from outside, e.g. "Clear filter".
  if (value !== committed) {
    setCommitted(value)
    setDraft(value)
  }
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timeout.current), [])

  return {
    draft,
    change: (next: TValue | undefined) => {
      setDraft(next)
      clearTimeout(timeout.current)
      timeout.current = setTimeout(() => onChange(next), debounceMs)
    },
    /** For `onBlur`: closing the popover removes the input, so it can't wait. */
    apply: () => {
      clearTimeout(timeout.current)
      if (draft !== value) onChange(draft)
    },
  }
}
