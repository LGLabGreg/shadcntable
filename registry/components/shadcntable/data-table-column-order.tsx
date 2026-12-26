'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { ArrowLeft, ArrowRight } from 'lucide-react'

import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

import { columnOrderLocale } from './features/column-order'
import { getColumnTitle, narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import { type Places, ReorderHandle } from './lib/reorder'
import type { DataTableColumn, DataTableInstance, WithFeatures } from './lib/types'

type OrderFeatures = WithFeatures<'columnOrderingFeature'>
type OrderColumn = DataTableColumn<OrderFeatures, RowData>
type OrderTable = DataTableInstance<OrderFeatures, RowData>
type PinningFeatures = WithFeatures<'columnPinningFeature'>

const getPinned = (column: object) =>
  narrowFeatures<Partial<DataTableColumn<PinningFeatures, RowData>>>(
    column,
  ).getIsPinned?.() ?? false

type GroupingColumn = DataTableColumn<WithFeatures<'columnGroupingFeature'>, RowData>
// TanStack puts these first, in the order they were grouped in.
const isGrouped = (column: object) =>
  narrowFeatures<Partial<GroupingColumn>>(column).getIsGrouped?.() ?? false

/** The places a column can move to: in its own group, and on its own pinned side. */
function getPlaces(column: OrderColumn): Places {
  const table = narrowFeatures<OrderTable>(column.table)
  const pinned = getPinned(column)
  const siblings: { id: string; ids: string[] }[] = []
  for (const { column: leaf } of table.getHeaderGroups().at(-1)?.headers ?? []) {
    if (getPinned(leaf) !== pinned || isGrouped(leaf)) continue
    // The column or group next to this one that the leaf is part of.
    let sibling: OrderColumn | undefined = leaf
    while (sibling && sibling.parent?.id !== column.parent?.id) sibling = sibling.parent
    if (!sibling) continue
    const last = siblings.at(-1)
    if (last?.id === sibling.id) last.ids.push(leaf.id)
    else siblings.push({ id: sibling.id, ids: [leaf.id] })
  }
  return {
    places: siblings.map(({ ids }) => ids),
    index: siblings.findIndex(({ id }) => id === column.id),
  }
}

function moveColumn(column: OrderColumn, to: number) {
  const { places, index } = getPlaces(column)
  const target = places[to]
  const move = (ids: string[]) => {
    const others = ids.filter((id) => id !== column.id)
    const at =
      to < index
        ? others.indexOf(target[0])
        : others.indexOf(target[target.length - 1]) + 1
    return [...others.slice(0, at), column.id, ...others.slice(at)]
  }

  const table = narrowFeatures<OrderTable>(column.table)
  const pinned = getPinned(column)
  if (pinned) {
    // Pinned columns are in the order they were pinned in.
    narrowFeatures<DataTableInstance<PinningFeatures, RowData>>(table).setColumnPinning(
      (old) => ({ ...old, [pinned]: move(old[pinned]) }),
    )
  } else {
    // `getAllLeafColumns` has grouped columns first. Here they keep their own place.
    const ids = table
      .getAllFlatColumns()
      .filter(({ columns }) => columns.length === 0)
      .map(({ id }) => id)
    table.setColumnOrder(move([...new Set([...table.atoms.columnOrder.get(), ...ids])]))
  }
}

function useMove(column: OrderColumn) {
  const locale = useLocale(columnOrderLocale)
  return (to: number) => {
    moveColumn(column, to)
    const { places } = getPlaces(column)
    announce(locale.moved(getColumnTitle(column), to + 1, places.length))
  }
}

interface DataTableColumnOrderProps<
  TFeatures extends OrderFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
}

/**
 * Moves a column by drag or with the arrow keys. Put it in the column's `header`,
 * next to the title.
 */
export function DataTableColumnMoveHandle<
  TFeatures extends OrderFeatures,
  TData extends RowData,
  TValue extends CellData,
>(props: DataTableColumnOrderProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<OrderColumn>(props.column)
  const locale = useLocale(columnOrderLocale)
  const move = useMove(column)
  if (column.columns.length > 0 || isGrouped(column)) return null

  return (
    <ReorderHandle
      axis='x'
      label={locale.moveColumn(getColumnTitle(column))}
      getPlaces={() => getPlaces(column)}
      onMove={move}
      isPinned={getPinned(column) !== false}
    />
  )
}

/** Move items for the menu of a `DataTableColumnHeader`. */
export function DataTableMoveItems<
  TFeatures extends OrderFeatures,
  TData extends RowData,
  TValue extends CellData,
>(props: DataTableColumnOrderProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<OrderColumn>(props.column)
  const locale = useLocale(columnOrderLocale)
  const move = useMove(column)
  const { places, index } = getPlaces(column)
  if (index === -1) return null

  return (
    <>
      <DropdownMenuItem disabled={index === 0} onSelect={() => move(index - 1)}>
        <ArrowLeft className='rtl:-scale-x-100' />
        {locale.movePrevious}
      </DropdownMenuItem>
      <DropdownMenuItem
        disabled={index === places.length - 1}
        onSelect={() => move(index + 1)}
      >
        <ArrowRight className='rtl:-scale-x-100' />
        {locale.moveNext}
      </DropdownMenuItem>
    </>
  )
}
