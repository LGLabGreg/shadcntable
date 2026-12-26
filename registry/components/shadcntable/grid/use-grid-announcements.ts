'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { useEffect, useRef } from 'react'

import { getColumnTitle, narrowFeatures } from '../lib/features'
import { useLocale } from '../lib/locale'
import type { DataTableInstance, WithFeatures } from '../lib/types'
import { gridLocale } from './locale'

type OptionalFeatures = WithFeatures<'rowPaginationFeature' | 'rowSortingFeature'>
type OptionalTable<TData extends RowData> = Partial<
  DataTableInstance<OptionalFeatures, TData>
>

// Long enough that typing in a filter is announced once, at the end.
const DELAY = 500

/** Tells screen readers about a new sort order and a new number of rows. */
export function useGridAnnouncements<
  TFeatures extends TableFeatures,
  TData extends RowData,
>(table: DataTableInstance<TFeatures, TData>, isLoading: boolean) {
  'use no memo'
  const locale = useLocale(gridLocale)
  const { getAllLeafColumns, atoms } = narrowFeatures<OptionalTable<TData>>(table)
  // Not the rows on the page: opening one says so itself.
  const rowCount =
    narrowFeatures<{ rowCount?: number }>(table.options).rowCount ??
    table.getFilteredRowModel().rows.length
  const sorting = (atoms?.sorting?.get() ?? []).map(({ id, desc }) => {
    const column = getAllLeafColumns?.().find((column) => column.id === id)
    const title = column ? getColumnTitle(column) : id
    return desc ? locale.sortedDescending(title) : locale.sortedAscending(title)
  })
  const sortMessage = sorting.length > 0 ? locale.sorted(sorting) : locale.sortingCleared
  const countMessage = isLoading ? undefined : locale.rowCount(rowCount)

  const said = useRef({ sortMessage, countMessage })
  useEffect(() => {
    const timer = setTimeout(() => {
      const messages = [
        sortMessage !== said.current.sortMessage && sortMessage,
        countMessage !== undefined &&
          countMessage !== said.current.countMessage &&
          countMessage,
      ].filter((message) => message !== false)
      said.current = {
        sortMessage,
        countMessage: countMessage ?? said.current.countMessage,
      }
      if (messages.length > 0) announce(messages.join('. '))
    }, DELAY)
    return () => clearTimeout(timer)
  }, [sortMessage, countMessage])
}
