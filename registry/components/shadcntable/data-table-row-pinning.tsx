'use client'

import type { RowData } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { ArrowDownToLine, ArrowUpToLine, PinOff } from 'lucide-react'
import { flushSync } from 'react-dom'

import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

import { rowPinningLocale } from './features/row-pinning'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableRow, WithFeatures } from './lib/types'

type RowPinningFeatures = WithFeatures<'rowPinningFeature'>

interface DataTableRowPinItemsProps<
  TFeatures extends RowPinningFeatures,
  TData extends RowData,
> {
  row: DataTableRow<TFeatures, TData>
}

/** Pin items for a menu in the row. */
export function DataTableRowPinItems<
  TFeatures extends RowPinningFeatures,
  TData extends RowData,
>(props: DataTableRowPinItemsProps<TFeatures, TData>) {
  'use no memo'
  const row = narrowFeatures<DataTableRow<RowPinningFeatures, RowData>>(props.row)
  const locale = useLocale(rowPinningLocale)
  if (!row.getCanPin()) return null
  const pinned = row.getIsPinned()

  const pin = (event: Event, position: 'top' | 'bottom' | false) => {
    const item = event.target instanceof Element ? event.target : null
    const cell = item?.closest('[data-row-id] > *')
    const index = cell ? [...(cell.parentElement?.children ?? [])].indexOf(cell) : -1
    const table = item?.closest('table, [role=grid], [role=treegrid]')

    flushSync(() => row.pin(position))
    announce(
      position === 'top'
        ? locale.pinnedTop
        : position === 'bottom'
          ? locale.pinnedBottom
          : locale.unpinned,
    )
    // The row is now a new element in another place, so the menu can't give focus back.
    table
      ?.querySelector(`[data-row-id="${CSS.escape(row.id)}"]`)
      ?.children[index]?.querySelector('button')
      ?.focus()
  }

  return (
    <>
      {pinned !== 'top' && (
        <DropdownMenuItem onSelect={(event) => pin(event, 'top')}>
          <ArrowUpToLine />
          {locale.pinTop}
        </DropdownMenuItem>
      )}
      {pinned !== 'bottom' && (
        <DropdownMenuItem onSelect={(event) => pin(event, 'bottom')}>
          <ArrowDownToLine />
          {locale.pinBottom}
        </DropdownMenuItem>
      )}
      {pinned && (
        <DropdownMenuItem onSelect={(event) => pin(event, false)}>
          <PinOff />
          {locale.unpin}
        </DropdownMenuItem>
      )}
    </>
  )
}
