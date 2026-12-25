'use client'

import { type ComponentProps, useLayoutEffect, useRef } from 'react'

import { Calendar } from '@/components/ui/calendar'

import { cn } from '@/lib/utils'

import { createLocaleSection, useLocale } from './locale'

export const calendarLocale = createLocaleSection('calendar', {
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  month: 'Month',
  year: 'Year',
})

const CONTROLS = {
  previousMonth: 'calendar-previous',
  nextMonth: 'calendar-next',
  month: 'calendar-month-select',
  year: 'calendar-year-select',
} as const

/**
 * shadcn's calendar with translated controls. It takes no names for them, so they
 * are set on the page. The days and months are in the language of the page already.
 */
export function LocaleCalendar({ className, ...props }: ComponentProps<typeof Calendar>) {
  const ref = useRef<HTMLDivElement>(null)
  const locale = useLocale(calendarLocale)

  useLayoutEffect(() => {
    for (const name of Object.keys(CONTROLS) as Array<keyof typeof CONTROLS>) {
      const control = ref.current?.querySelector(`[data-slot=${CONTROLS[name]}]`)
      control?.setAttribute('aria-label', locale[name])
    }
  })

  return (
    <div ref={ref} className='contents'>
      <Calendar
        captionLayout='dropdown'
        className={cn(
          'bg-transparent p-0 pointer-coarse:[--cell-size:--spacing(10)] rtl:[&_[data-slot=calendar-next]_svg]:-scale-x-100 rtl:[&_[data-slot=calendar-previous]_svg]:-scale-x-100',
          className,
        )}
        {...props}
      />
    </div>
  )
}
