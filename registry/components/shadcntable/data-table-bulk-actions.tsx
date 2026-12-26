'use client'

import type { RowData } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { X } from 'lucide-react'
import {
  type ComponentProps,
  type FocusEvent,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react'

import { Button } from '@/components/ui/button'

import { cn } from '@/lib/utils'

import { bulkActionsLocale } from './features/selection'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableInstance, WithFeatures } from './lib/types'

type SelectionFeatures = WithFeatures<'rowSelectionFeature'>

/**
 * How many rows are selected. A server's other pages aren't in the table, but the
 * state has the ids of their rows.
 */
function getSelectedCount(table: DataTableInstance<SelectionFeatures, RowData>) {
  const { manualFiltering, manualPagination } = narrowFeatures<{
    manualFiltering?: boolean
    manualPagination?: boolean
  }>(table.options)
  return manualFiltering || manualPagination
    ? Object.values(table.state.rowSelection).filter(Boolean).length
    : table.getFilteredSelectedRowModel().flatRows.length
}

/**
 * Remembers where focus was, and gives it back when the bar goes away with focus
 * in it, such as after its own button.
 */
function useFocusBack(isShown: boolean) {
  const last = useRef<{ from: HTMLElement | null; around: HTMLElement | null }>(undefined)

  useLayoutEffect(() => {
    if (isShown || !last.current) return
    const { from, around } = last.current
    last.current = undefined
    if (document.activeElement !== document.body) return
    if (from?.isConnected) {
      from.focus({ preventScroll: true })
      return
    }
    // The row is gone too, for example because the action deleted it.
    const table = around?.querySelector<HTMLElement>(
      '[data-slot=data-table], [data-slot=data-grid-container], [data-slot=data-table-cards]',
    )
    if (!table) return
    table.tabIndex = -1
    table.focus({ preventScroll: true })
  }, [isShown])

  return {
    onFocus: ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
      if (last.current && !relatedTarget) return
      if (currentTarget.contains(relatedTarget)) return
      last.current = {
        from: relatedTarget instanceof HTMLElement ? relatedTarget : null,
        around: currentTarget.parentElement,
      }
    },
    onBlur: ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
      if (relatedTarget && !currentTarget.contains(relatedTarget)) {
        last.current = undefined
      }
    },
  }
}

interface DataTableBulkActionsProps<
  TFeatures extends SelectionFeatures,
  TData extends RowData,
> extends ComponentProps<'div'> {
  table: DataTableInstance<TFeatures, TData>
}

/**
 * A bar that shows while rows are selected, with their number, your actions as
 * `children`, and a button that clears the selection.
 */
export function DataTableBulkActions<
  TFeatures extends SelectionFeatures,
  TData extends RowData,
>({
  table: anyTable,
  children,
  className,
  ...props
}: DataTableBulkActionsProps<TFeatures, TData>) {
  'use no memo'
  const table = narrowFeatures<DataTableInstance<SelectionFeatures, RowData>>(anyTable)
  const locale = useLocale(bulkActionsLocale)
  const count = getSelectedCount(table)
  const focusBack = useFocusBack(count > 0)

  const message = count > 0 ? locale.rowsSelected(count) : locale.cleared
  const lastCount = useRef(count)
  useEffect(() => {
    if (lastCount.current === count) return
    lastCount.current = count
    announce(message)
  }, [count, message])

  if (count === 0) return null
  return (
    <div
      role='group'
      aria-label={locale.selectedRows}
      data-slot='data-table-bulk-actions'
      className={cn(
        'sticky bottom-4 z-30 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-lg border bg-popover p-2 text-popover-foreground shadow-md pointer-coarse:[&_button]:min-h-10',
        className,
      )}
      {...props}
      {...focusBack}
    >
      <span className='px-2 text-sm font-medium tabular-nums'>{message}</span>
      {children}
      <Button
        variant='ghost'
        size='icon-sm'
        aria-label={locale.clear}
        className='pointer-coarse:min-w-10'
        onClick={() => table.resetRowSelection(true)}
      >
        <X />
      </Button>
    </div>
  )
}
