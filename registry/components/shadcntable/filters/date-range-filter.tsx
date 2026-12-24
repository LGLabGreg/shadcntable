'use client'

import { format, parseISO } from 'date-fns'
import { useState } from 'react'

import { Calendar } from '@/components/ui/calendar'

import type { DateRangeFilterValue, FilterComponentProps } from '../lib/types'

const YEARS_BACK = 100
const YEARS_AHEAD = 10

const toISODate = (date: Date) => format(date, 'yyyy-MM-dd')

function getSelectableDates() {
  const year = new Date().getFullYear()
  return { min: `${year - YEARS_BACK}-01-01`, max: `${year + YEARS_AHEAD}-12-31` }
}

export function DateRangeFilter({
  value,
  onChange,
}: FilterComponentProps<DateRangeFilterValue>) {
  const start = value?.from ?? value?.to
  const end = value?.to ?? value?.from
  const [bounds] = useState(getSelectableDates)
  const isOpenEnded = start !== undefined && !(value?.from && value.to)

  const applyRange = (dates: string[]) => {
    const [from, to] = dates.toSorted()
    onChange({ from: parseISO(from), to: parseISO(to) })
  }

  return (
    <Calendar
      mode='range'
      value={start && end ? [toISODate(start), toISODate(end)] : null}
      onValueChange={(range) => {
        if (Array.isArray(range)) applyRange(range)
      }}
      onAnchorChange={(anchor, details) => {
        if (!anchor || !isOpenEnded) return
        // The first day picked closes an open-ended range instead of starting a new one.
        details.cancel()
        applyRange([toISODate(start), anchor])
      }}
      min={bounds.min}
      max={bounds.max}
      captionLayout='dropdown'
      className='mx-auto p-0'
    />
  )
}
