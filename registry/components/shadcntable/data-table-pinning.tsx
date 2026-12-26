'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { ArrowLeftToLine, ArrowRightToLine, PinOff } from 'lucide-react'

import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

import { pinningLocale } from './features/pinning'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableColumn, WithFeatures } from './lib/types'

type PinningFeatures = WithFeatures<'columnPinningFeature' | 'columnSizingFeature'>

interface DataTablePinItemsProps<
  TFeatures extends PinningFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
}

/** Pin items for the menu of a `DataTableColumnHeader`. */
export function DataTablePinItems<
  TFeatures extends PinningFeatures,
  TData extends RowData,
  TValue extends CellData,
>(props: DataTablePinItemsProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<DataTableColumn<PinningFeatures, RowData>>(props.column)
  const locale = useLocale(pinningLocale)
  if (!column.getCanPin()) return null
  const pinned = column.getIsPinned()

  return (
    <>
      {pinned !== 'start' && (
        <DropdownMenuItem onSelect={() => column.pin('start')}>
          <ArrowLeftToLine className='rtl:-scale-x-100' />
          {locale.pinStart}
        </DropdownMenuItem>
      )}
      {pinned !== 'end' && (
        <DropdownMenuItem onSelect={() => column.pin('end')}>
          <ArrowRightToLine className='rtl:-scale-x-100' />
          {locale.pinEnd}
        </DropdownMenuItem>
      )}
      {pinned && (
        <DropdownMenuItem onSelect={() => column.pin(false)}>
          <PinOff />
          {locale.unpin}
        </DropdownMenuItem>
      )}
    </>
  )
}
