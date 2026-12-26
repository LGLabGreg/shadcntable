'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { Fragment, type ReactNode } from 'react'

import { narrowFeatures } from './lib/features'
import { createLocaleSection, useLocale, usePageLocale } from './lib/locale'
import type {
  DataTableColumn,
  DataTableInstance,
  DataTableRow,
  WithFeatures,
} from './lib/types'

type AggregationFeatures = WithFeatures<'rowAggregationFeature'>

export const totalsLocale = createLocaleSection('totals', {
  /** Shown before each total when a column has several. */
  sum: 'Sum',
  mean: 'Average',
  min: 'Min',
  max: 'Max',
  count: 'Count',
})

/** A total in the way the language of the page writes it. */
export function formatTotal(value: unknown, locale: string | undefined) {
  // Enough for an average. Rounding also hides errors such as 0.1 + 0.2.
  if (typeof value === 'number') {
    return value.toLocaleString(locale, { maximumFractionDigits: 2 })
  }
  // The first or last of a column of dates.
  if (value instanceof Date) {
    return value.toLocaleDateString(locale, { dateStyle: 'medium' })
  }
  return String(value)
}

interface DataTableTotalsProps<
  TFeatures extends AggregationFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
  /** A group, to show its totals. Without it, they are of the whole table. */
  row?: object
  /** The rows to add up in a footer: those that match the filters, or all of them. */
  rows?: 'filtered' | 'all'
  /** `id` is the name of the total, such as `sum`. */
  format?: (value: number, id: string) => ReactNode
}

/** The totals of a column, from its `aggregationFn`. */
export function DataTableTotals<
  TFeatures extends AggregationFeatures,
  TData extends RowData,
  TValue extends CellData,
>({
  column: columnProp,
  row,
  rows = 'filtered',
  format: formatProp,
}: DataTableTotalsProps<TFeatures, TData, TValue>) {
  'use no memo'
  const labels: Record<string, string> = useLocale(totalsLocale)
  const pageLocale = usePageLocale()
  const format = formatProp ?? ((total: unknown) => formatTotal(total, pageLocale))
  const column = narrowFeatures<DataTableColumn<AggregationFeatures, RowData>>(columnProp)
  const table = narrowFeatures<DataTableInstance<AggregationFeatures, RowData>>(
    column.table,
  )
  const { aggregationFn } = column.columnDef
  const value: unknown = row
    ? narrowFeatures<DataTableRow<AggregationFeatures, RowData>>(row).getValue(column.id)
    : column.getAggregationValue(
        rows === 'all' ? { rows: table.getCoreRowModel().rows } : undefined,
      )

  if (Array.isArray(aggregationFn)) {
    return Object.entries(value ?? {}).map(([id, part], index) => (
      <Fragment key={id}>
        {index > 0 && ', '}
        <span className='text-muted-foreground'>{labels[id] ?? id}</span>{' '}
        {part == null ? '–' : format(part, id)}
      </Fragment>
    ))
  }
  if (value == null) return null
  const id = typeof aggregationFn === 'string' ? aggregationFn : ''
  return format(value as number, id)
}
