'use client'

import type { RowData } from '@tanstack/react-table'
import type { ComponentProps } from 'react'

import { Input } from '@/components/ui/input'

import { cn } from '@/lib/utils'

import { searchLocale } from './features/search'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableInstance, WithFeatures } from './lib/types'

type SearchFeatures = WithFeatures<'columnFilteringFeature' | 'globalFilteringFeature'>

interface DataTableSearchProps<
  TFeatures extends SearchFeatures,
  TData extends RowData,
> extends Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> {
  table: DataTableInstance<TFeatures, TData>
}

/** Searches every column of the table. */
export function DataTableSearch<TFeatures extends SearchFeatures, TData extends RowData>({
  table,
  className,
  ...props
}: DataTableSearchProps<TFeatures, TData>) {
  'use no memo'
  const { state, setGlobalFilter } =
    narrowFeatures<DataTableInstance<SearchFeatures, TData>>(table)
  const locale = useLocale(searchLocale)

  return (
    <Input
      type='search'
      value={(state.globalFilter as string | undefined) ?? ''}
      placeholder={locale.placeholder}
      aria-label={locale.placeholder}
      onChange={(event) => setGlobalFilter(event.target.value)}
      className={cn('h-8 w-40 lg:w-64', className)}
      {...props}
    />
  )
}
