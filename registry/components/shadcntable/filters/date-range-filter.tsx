'use client'

import { constructFilterFn } from '@tanstack/react-table'
import { endOfDay, format, isValid, parseISO, startOfDay } from 'date-fns'
import { useState } from 'react'

import { LocaleCalendar } from '../lib/calendar'
import { type FilterComponentProps, type FilterText, defineFilter } from '../lib/filter'
import { createLocaleSection, useLocale, usePageLocale } from '../lib/locale'

export type DateRangeFilterValue = { from?: Date; to?: Date }

export const dateRangeFilterLocale = createLocaleSection('dateRangeFilter', {
  from: (date: string) => `from ${date}`,
  until: (date: string) => `until ${date}`,
})

// "Before" and "after" use one end of the range, so a value stays when the rule changes.
const getLastDay = ({ from, to }: DateRangeFilterValue) => to ?? from
const getFirstDay = ({ from, to }: DateRangeFilterValue) => from ?? to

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
  columnTitle,
  rule,
}: FilterComponentProps<DateRangeFilterValue>) {
  const start = value?.from ?? value?.to
  const end = value?.to ?? value?.from
  const [bounds] = useState(getSelectableDates)
  const isOpenEnded = start !== undefined && !(value?.from && value.to)

  const applyRange = (dates: string[]) => {
    const [from, to] = dates.toSorted()
    onChange({ from: parseISO(from), to: parseISO(to) })
  }

  const calendarProps = {
    min: bounds.min,
    max: bounds.max,
    className: 'mx-auto',
  }

  if (rule === 'before' || rule === 'after') {
    const day = value && (rule === 'before' ? getLastDay(value) : getFirstDay(value))
    return (
      <div role='group' aria-label={columnTitle}>
        <LocaleCalendar
          key={rule}
          {...calendarProps}
          mode='single'
          value={day ? toISODate(day) : null}
          onValueChange={(next) => {
            const end = rule === 'before' ? 'to' : 'from'
            onChange(typeof next === 'string' ? { [end]: parseISO(next) } : undefined)
          }}
        />
      </div>
    )
  }

  return (
    <div role='group' aria-label={columnTitle}>
      <LocaleCalendar
        {...calendarProps}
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
      />
    </div>
  )
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

function toTimestamp(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'number') return value
  if (typeof value !== 'string' || value === '') return Number.NaN
  // `Date` reads a day without a time in UTC, which can be another day here.
  return (DAY.test(value) ? parseISO(value) : new Date(value)).getTime()
}

// Someone can write a link or call an agent with the days the wrong way around.
const sortRange = ({ from, to }: DateRangeFilterValue): DateRangeFilterValue =>
  from && to && from > to ? { from: to, to: from } : { from, to }

const isEmpty = (value: DateRangeFilterValue | undefined) => !value?.from && !value?.to

const between = constructFilterFn({
  filter: (dataValue: number, [from, to]: [number, number]) =>
    !Number.isNaN(dataValue) && dataValue >= from && dataValue <= to,
  resolveFilterValue: (value: DateRangeFilterValue): [number, number] => {
    const { from, to } = sortRange(value)
    return [
      from ? startOfDay(from).getTime() : -Infinity,
      to ? endOfDay(to).getTime() : Infinity,
    ]
  },
  resolveDataValue: toTimestamp,
  autoRemove: isEmpty,
})

const before = constructFilterFn({
  filter: (dataValue: number, day: number) => dataValue < day,
  resolveFilterValue: (value: DateRangeFilterValue) =>
    startOfDay(getLastDay(value) ?? Number.NaN).getTime(),
  resolveDataValue: toTimestamp,
  autoRemove: isEmpty,
})

const after = constructFilterFn({
  filter: (dataValue: number, day: number) => dataValue > day,
  resolveFilterValue: (value: DateRangeFilterValue) =>
    endOfDay(getFirstDay(value) ?? Number.NaN).getTime(),
  resolveDataValue: toTimestamp,
  autoRemove: isEmpty,
})

// A server doesn't know the person's time zone, so it gets the exact moments to
// compare with: from `from` up to `to`, before `to`, or after `from`.
function toInstants(value: DateRangeFilterValue, rule: string): DateRangeFilterValue {
  const [first, last] = [getFirstDay(value), getLastDay(value)]
  if (rule === 'before') return { to: last && startOfDay(last) }
  if (rule === 'after') return { from: first && endOfDay(first) }
  const { from, to } = sortRange(value)
  return { from: from && startOfDay(from), to: to && endOfDay(to) }
}

function parseRange(json: unknown): DateRangeFilterValue | undefined {
  if (typeof json !== 'object' || json === null) return undefined
  const [from, to] = ['from', 'to'].map((end) => {
    const date = new Date(toTimestamp(Reflect.get(json, end)))
    return isValid(date) ? date : undefined
  })
  return from || to ? sortRange({ from, to }) : undefined
}

function DateRangeFilterSummary({
  value = {},
  rule,
}: {
  value: DateRangeFilterValue | undefined
  rule?: string
}) {
  const locale = useLocale(dateRangeFilterLocale)
  const pageLocale = usePageLocale()
  const formatDay = (date: Date | undefined) =>
    date?.toLocaleDateString(pageLocale, { dateStyle: 'medium' }) ?? ''
  if (rule === 'before') return formatDay(getLastDay(value))
  if (rule === 'after') return formatDay(getFirstDay(value))
  if (!value.to) return locale.from(formatDay(value.from))
  if (!value.from) return locale.until(formatDay(value.to))
  return `${formatDay(value.from)} – ${formatDay(value.to)}`
}

/**
 * Keeps rows whose date is in the range, or before or after a day. Both days of
 * a range are included in full, and either one can be left out.
 */
export function dateRangeFilter(options?: FilterText) {
  return defineFilter(
    {
      variant: 'dateRange',
      component: DateRangeFilter,
      summary: DateRangeFilterSummary,
      rules: { between, before, after },
      toRequest: toInstants,
      parse: parseRange,
      jsonHint: '{"from": "2026-01-15", "to": "2026-01-31"}, and either can be missing',
    },
    options,
  )
}
