'use client'

import { constructFilterFn } from '@tanstack/react-table'
import { endOfDay, format, parseISO, startOfDay } from 'date-fns'
import { useState } from 'react'

import { Calendar } from '@/components/ui/calendar'

import { type FilterComponentProps, type FilterText, defineFilter } from '../lib/filter'

export type DateRangeFilterValue = { from?: Date; to?: Date }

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

function toTimestamp(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value !== '') return new Date(value).getTime()
  return Number.NaN
}

const filterFn = constructFilterFn({
  filter: (dataValue: number, [from, to]: [number, number]) =>
    !Number.isNaN(dataValue) && dataValue >= from && dataValue <= to,
  resolveFilterValue: (value: DateRangeFilterValue): [number, number] => [
    value.from ? startOfDay(value.from).getTime() : -Infinity,
    value.to ? endOfDay(value.to).getTime() : Infinity,
  ],
  resolveDataValue: toTimestamp,
  autoRemove: (value: DateRangeFilterValue | undefined) => !value?.from && !value?.to,
})

/**
 * Keeps rows whose date is in the range. Both days are included in full, and
 * either one can be left out.
 */
export function dateRangeFilter(options?: FilterText) {
  return defineFilter(
    { variant: 'dateRange', component: DateRangeFilter, filterFn },
    options,
  )
}
