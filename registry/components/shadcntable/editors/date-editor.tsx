'use client'

import { pageLocale } from '@ui-sdk/core'
import { format, parseISO } from 'date-fns'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { cn } from '@/lib/utils'

import {
  type CellEditorOptions,
  type CellEditorProps,
  defineEditor,
  editorField,
} from '../lib/editor'

export interface DateEditorOptions {
  /**
   * What an empty cell gets: a `Date`, or text such as `2026-03-14`. Other cells
   * keep the kind they have.
   * @default 'date'
   */
  emptyAs?: 'date' | 'text'
}

type DateValue = Date | string | null | undefined

const YEARS_BACK = 100
const YEARS_AHEAD = 10

const toDay = (date: Date) => format(date, 'yyyy-MM-dd')

function getSelectableDates(day: string | null) {
  const now = new Date().getFullYear()
  const year = day ? parseISO(day).getFullYear() : now
  return {
    min: toDay(new Date(Math.min(now - YEARS_BACK, year), 0, 1)),
    max: toDay(new Date(Math.max(now + YEARS_AHEAD, year), 11, 31)),
  }
}

/** The draft is a day, such as `2026-03-14`. */
export function DateEditor({
  draft,
  onSave,
  onClose,
  field,
}: CellEditorProps<string | null>) {
  const text =
    draft && parseISO(draft).toLocaleDateString(pageLocale(), { dateStyle: 'medium' })
  const [bounds] = useState(() => getSelectableDates(draft))

  return (
    <Popover
      // The grid presses the button, so it starts closed.
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <PopoverTrigger
        render={
          <Button
            {...field}
            aria-label={text ? `${field['aria-label']}, ${text}` : field['aria-label']}
            variant='ghost'
            className={cn(editorField, 'justify-start font-normal hover:bg-background')}
          />
        }
      >
        {text}
      </PopoverTrigger>
      <PopoverContent
        align='start'
        // The day comes first, not the buttons above it.
        initialFocus='[role=gridcell][tabindex="0"]'
        className='w-auto p-3'
        aria-label={field['aria-label']}
      >
        <Calendar
          mode='single'
          captionLayout='dropdown'
          className='p-0'
          min={bounds.min}
          max={bounds.max}
          value={draft}
          onValueChange={(day) => {
            if (typeof day === 'string') onSave(day)
            // The day that was chosen already.
            else onClose()
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** Picks a day in a calendar. A `Date` keeps its time of the day. */
export function dateEditor<TData>({
  emptyAs = 'date',
  ...options
}: DateEditorOptions & CellEditorOptions<TData> = {}) {
  return defineEditor(
    {
      variant: 'date',
      component: DateEditor,
      // As methods, TypeScript 5 can't tell their types.
      toDraft: (value: DateValue) => {
        const date = typeof value === 'string' ? parseISO(value) : value
        return date && !Number.isNaN(date.getTime()) ? toDay(date) : null
      },
      parse: (day: string | null, previousValue: DateValue) => {
        if (!day) return { value: null }
        const isText = previousValue
          ? typeof previousValue === 'string'
          : emptyAs === 'text'
        if (isText) return { value: day }
        const date = parseISO(day)
        if (previousValue instanceof Date && !Number.isNaN(previousValue.getTime())) {
          date.setHours(
            previousValue.getHours(),
            previousValue.getMinutes(),
            previousValue.getSeconds(),
            previousValue.getMilliseconds(),
          )
        }
        return { value: date }
      },
    },
    options,
  )
}
