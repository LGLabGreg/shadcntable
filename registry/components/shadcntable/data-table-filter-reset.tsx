'use client'

import type { RowData } from '@tanstack/react-table'
import { X } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { filteringLocale } from './features/filtering'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableInstance, WithFeatures } from './lib/types'

type FilteringFeatures = WithFeatures<'columnFilteringFeature'>
type SearchFeatures = WithFeatures<'globalFilteringFeature'>

interface DataTableFilterResetProps<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
> {
  table: DataTableInstance<TFeatures, TData>
}

/**
 * Clears every column filter, and the search if the table has one. Shown only
 * while something is filtered.
 */
export function DataTableFilterReset<
  TFeatures extends FilteringFeatures,
  TData extends RowData,
>(props: DataTableFilterResetProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(filteringLocale)
  const table = narrowFeatures<DataTableInstance<FilteringFeatures, TData>>(props.table)
  const search = narrowFeatures<Partial<DataTableInstance<SearchFeatures, TData>>>(table)
  if (!search.state?.globalFilter && table.state.columnFilters.length === 0) return null

  return (
    <Button
      variant='ghost'
      size='sm'
      className='h-8'
      onClick={(event) => {
        // The button goes away, so focus moves to the control next to it.
        const button = (event.target as HTMLElement).closest('button')
        const controls = [
          ...(button?.parentElement?.querySelectorAll<HTMLElement>(
            'input:enabled, button:enabled',
          ) ?? []),
        ]
        const index = controls.findIndex((control) => control === button)
        const neighbour = controls[index + 1] ?? controls[index - 1]
        neighbour?.focus()
        search.resetGlobalFilter?.(true)
        table.resetColumnFilters(true)
      }}
    >
      {locale.reset}
      <X />
    </Button>
  )
}
