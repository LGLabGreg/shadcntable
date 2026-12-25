'use client'

import type { RowData } from '@tanstack/react-table'
import {
  type ComponentProps,
  useDeferredValue,
  useMemo,
  useSyncExternalStore,
} from 'react'

import { cn } from '@/lib/utils'

import { narrowFeatures } from './lib/features'
import { createLocaleSection, inEnglish, useLocale, usePageLocale } from './lib/locale'
import { getSpans } from './lib/spans'
import type { DataTableInstance, WithFeatures } from './lib/types'

export const statusBarLocale = createLocaleSection('statusBar', {
  /** What a screen reader calls the bar. */
  selectedCells: 'Selected cells',
  count: (count: number) => (count === 1 ? '1 cell' : `${inEnglish(count)} cells`),
  /** The numbers are in the language of the page. */
  sum: (sum: string) => `Sum: ${sum}`,
  average: (average: string) => `Average: ${average}`,
})

type SelectionFeatures = WithFeatures<'cellSelectionFeature'>
type SelectionTable = DataTableInstance<SelectionFeatures, RowData>

/** There in a table with the `editing` feature. */
interface OptionalChanges {
  cellChanges?: { subscribe: (listener: () => void) => () => void; version: () => number }
}

const DIGITS = 15

function summarize(
  rows: ReturnType<SelectionTable['getRowsInDisplayOrder']>,
  columnIndexes: Record<string, number>,
  blocks: ReturnType<SelectionTable['getCellSelectionBounds']>,
) {
  const columnIds: string[] = []
  for (const [id, index] of Object.entries(columnIndexes)) columnIds[index] = id
  let count = 0
  let numbers = 0
  let sum = 0
  for (const block of blocks) {
    const ids = columnIds.slice(block.minColumnIndex, block.maxColumnIndex + 1)
    for (const row of rows.slice(block.minRowIndex, block.maxRowIndex + 1)) {
      const cells = row.getAllCellsByColumnId()
      for (const id of ids) {
        const cell = cells[id]
        if (!cell?.getCanSelect()) continue
        const { rowSpan, colSpan } = getSpans(cell)
        // Another cell covers it, and has counted.
        if (rowSpan === 0 || colSpan === 0) continue
        count++
        const value = cell.getValue()
        if (typeof value !== 'number' || !Number.isFinite(value)) continue
        numbers++
        sum += value
      }
    }
  }
  // Leaves out what binary numbers add, such as in 0.30000000000000004.
  return { count, numbers, sum: Number(sum.toPrecision(DIGITS)) }
}

const noSubscription = () => () => {}

interface DataTableStatusBarProps<
  TFeatures extends SelectionFeatures,
  TData extends RowData,
> extends ComponentProps<'div'> {
  table: DataTableInstance<TFeatures, TData>
}

/** The number of selected cells of a `DataGrid`, and the sum and average of the numbers in them. */
export function DataTableStatusBar<
  TFeatures extends SelectionFeatures,
  TData extends RowData,
>({ table: anyTable, className, ...props }: DataTableStatusBarProps<TFeatures, TData>) {
  'use no memo'
  const table = narrowFeatures<SelectionTable & OptionalChanges>(anyTable)
  const locale = useLocale(statusBarLocale)
  const pageLocale = usePageLocale()
  const { cellChanges } = table
  const getVersion = cellChanges?.version ?? (() => 0)
  const version = useSyncExternalStore(
    cellChanges?.subscribe ?? noSubscription,
    getVersion,
    getVersion,
  )
  // A drag draws the grid first.
  const blocks = useDeferredValue(table.getCellSelectionBounds())
  const rows = table.getRowsInDisplayOrder()
  const columnIndexes = table.getCellSelectionColumnIndexes()
  const { count, numbers, sum } = useMemo(
    () => summarize(rows, columnIndexes, blocks),
    // A value that is saving isn't in the rows yet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, columnIndexes, blocks, version], // oxlint-disable-line react/memo-dependencies
  )
  const format = new Intl.NumberFormat(pageLocale)

  return (
    <div
      role='group'
      aria-label={locale.selectedCells}
      data-slot='data-table-status-bar'
      className={cn(
        'flex min-h-8 flex-wrap items-center justify-end gap-x-4 gap-y-1 px-2 py-1 text-sm text-muted-foreground tabular-nums',
        className,
      )}
      {...props}
    >
      {count > 0 && <span>{locale.count(count)}</span>}
      {numbers > 0 && (
        <>
          <span>{locale.average(format.format(sum / numbers))}</span>
          <span>{locale.sum(format.format(sum))}</span>
        </>
      )}
    </div>
  )
}
