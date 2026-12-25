'use client'

import type { RowData } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { type FormEvent, useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { cn } from '@/lib/utils'

import type { RangeEditingFeatures } from './features/range-editing'
import type { SelectionTable } from './grid/copy-cells'
import { changeByPercent, setCells } from './grid/edit-cells'
import { gridLocale } from './grid/locale'
import { narrowFeatures } from './lib/features'
import { createLocaleSection, useLocale } from './lib/locale'
import type { DataTableInstance } from './lib/types'

export const bulkEditLocale = createLocaleSection('bulkEdit', {
  editCells: 'Edit cells',
  /** What a screen reader calls the choice between `setTo` and `changeBy`. */
  change: 'Change',
  setTo: 'Set to',
  changeBy: 'Change numbers by %',
  value: 'Value',
  percentage: 'Percentage',
  apply: 'Apply',
  notAPercentage: 'Enter a number such as 10 or -5.',
})

function parsePercentage(text: string) {
  const plain = text.replace('%', '').replace(',', '.').replace('\u2212', '-').trim()
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : undefined
}

interface DataTableBulkEditProps<
  TFeatures extends RangeEditingFeatures,
  TData extends RowData,
> {
  table: DataTableInstance<TFeatures, TData>
  className?: string
}

/** A button that gives every selected cell one value, or changes numbers by a percentage. */
export function DataTableBulkEdit<
  TFeatures extends RangeEditingFeatures,
  TData extends RowData,
>({ table: anyTable, className }: DataTableBulkEditProps<TFeatures, TData>) {
  'use no memo'
  const table = narrowFeatures<SelectionTable>(anyTable)
  const locale = useLocale(bulkEditLocale)
  const { cellsChanged } = useLocale(gridLocale)
  const errorId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [mode, setMode] = useState<'set' | 'percent'>('set')
  const [text, setText] = useState('')
  const [isWrong, setIsWrong] = useState(false)
  const modes = [
    { value: 'set', label: locale.setTo },
    { value: 'percent', label: locale.changeBy },
  ]

  const apply = async (event: FormEvent) => {
    event.preventDefault()
    const percentage = mode === 'percent' ? parsePercentage(text) : 0
    if (percentage === undefined) {
      setIsWrong(true)
      return
    }
    setIsOpen(false)
    const { done, not } = await (mode === 'set'
      ? setCells(table, text)
      : changeByPercent(table, percentage))
    announce(cellsChanged(done, not))
  }

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open)
        setText('')
        setIsWrong(false)
      }}
    >
      <PopoverTrigger
        render={
          <Button
            variant='outline'
            size='sm'
            disabled={table.getCellSelectionBounds().length === 0}
            className={cn('pointer-coarse:h-10', className)}
          />
        }
      >
        {locale.editCells}
      </PopoverTrigger>
      <PopoverContent align='start' aria-label={locale.editCells} className='w-64 p-3'>
        <form onSubmit={(event) => void apply(event)} className='grid gap-2'>
          <Select
            items={modes}
            value={mode}
            onValueChange={(next) => {
              setMode(next === 'percent' ? 'percent' : 'set')
              setIsWrong(false)
            }}
          >
            <SelectTrigger
              aria-label={locale.change}
              className='w-full pointer-coarse:h-10'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {modes.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setIsWrong(false)
            }}
            autoComplete='off'
            aria-label={mode === 'set' ? locale.value : locale.percentage}
            aria-invalid={isWrong || undefined}
            aria-describedby={isWrong ? errorId : undefined}
            className='pointer-coarse:h-10'
          />
          {isWrong && (
            <p id={errorId} role='alert' className='text-sm text-destructive'>
              {locale.notAPercentage}
            </p>
          )}
          <Button type='submit' size='sm' className='pointer-coarse:h-10'>
            {locale.apply}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}
