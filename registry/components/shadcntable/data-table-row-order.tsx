'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { ArrowDown, ArrowUp } from 'lucide-react'

import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

import { rowOrderLocale } from './features/row-order'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import { ReorderHandle } from './lib/reorder'
import { getRowSections } from './lib/rows'
import type {
  DataTableColumnDef,
  DataTableInstance,
  DataTableRow,
  WithFeatures,
} from './lib/types'

// The options the column sets. TanStack ignores those of features that are off.
type ColumnFeatures = WithFeatures<
  | 'columnFilteringFeature'
  | 'columnResizingFeature'
  | 'columnSizingFeature'
  | 'columnVisibilityFeature'
  | 'globalFilteringFeature'
  | 'rowSortingFeature'
>
type OptionalState = Partial<
  DataTableInstance<
    WithFeatures<
      'columnGroupingFeature' | 'globalFilteringFeature' | 'rowSortingFeature'
    >,
    RowData
  >['state']
>

interface RowOrderOptions<TData extends RowData> {
  /** Gets all of the table's `data` in the new order. */
  onOrderChange: (data: TData[]) => void
}

interface RowOrderProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> extends RowOrderOptions<TData> {
  row: DataTableRow<TFeatures, TData>
}

function useRowOrder<TFeatures extends TableFeatures, TData extends RowData>({
  row,
  onOrderChange,
}: RowOrderProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(rowOrderLocale)
  const table = narrowFeatures<DataTableInstance<TFeatures, TData>>(row.table)

  // Rows inside another row stay there, and pinned rows have an order of their own.
  const getRows = () => getRowSections(table).center.filter(({ depth }) => depth === 0)
  const getIndex = () => getRows().findIndex(({ id }) => id === row.id)
  const { globalFilter, grouping, sorting } = narrowFeatures<OptionalState>(
    table.store.get(),
  )
  // `fuzzySearch` puts the best match first.
  const isRanked = !!globalFilter && 'fuzzySearchFeature' in table.options.features
  // None of these show the rows in the order of `data`.
  const isSorted = !!sorting?.length || !!grouping?.length || isRanked

  return {
    locale,
    getRows,
    getIndex,
    isSorted,
    move: (to: number) => {
      const rows = getRows()
      // Other rows can be hidden by a filter, so this uses the places in `data`.
      const data = [...table.options.data]
      const [moved] = data.splice(rows[getIndex()].index, 1)
      data.splice(rows[to].index, 0, moved)
      onOrderChange(data)
      announce(locale.moved(to + 1, rows.length))
    },
  }
}

function RowMoveHandle<TFeatures extends TableFeatures, TData extends RowData>(
  props: RowOrderProps<TFeatures, TData>,
) {
  'use no memo'
  const { locale, getRows, getIndex, isSorted, move } = useRowOrder(props)

  return (
    <ReorderHandle
      axis='y'
      label={locale.moveRow}
      getPlaces={() => ({ places: getRows().map(({ id }) => [id]), index: getIndex() })}
      onMove={move}
      disabled={isSorted || getIndex() === -1}
    />
  )
}

// A screen reader needs a name for the column.
function RowMoveTitle() {
  return <span className='sr-only'>{useLocale(rowOrderLocale).moveRow}</span>
}

/**
 * A column with a handle that moves the row by drag or with the arrow keys. Save
 * what `onOrderChange` gets as the table's `data`, and set `getRowId`.
 */
export function createRowOrderColumn<
  TFeatures extends TableFeatures,
  TData extends RowData,
>({ onOrderChange }: RowOrderOptions<TData>): DataTableColumnDef<TFeatures, TData> {
  const column: DataTableColumnDef<ColumnFeatures, TData> = {
    id: 'move',
    header: () => <RowMoveTitle />,
    cell: ({ row }) => <RowMoveHandle row={row} onOrderChange={onOrderChange} />,
    size: 40,
    minSize: 40,
    maxSize: 40,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    enableGlobalFilter: false,
    enableColumnFilter: false,
  }
  return narrowFeatures<DataTableColumnDef<TFeatures, TData>>(column)
}

/** Move items for a menu in the row, which every screen reader can use. */
export function DataTableRowMoveItems<
  TFeatures extends TableFeatures,
  TData extends RowData,
>(props: RowOrderProps<TFeatures, TData>) {
  'use no memo'
  const { locale, getRows, getIndex, isSorted, move } = useRowOrder(props)
  const index = getIndex()
  const isFixed = isSorted || index === -1

  return (
    <>
      <DropdownMenuItem
        disabled={isFixed || index === 0}
        onSelect={() => move(index - 1)}
      >
        <ArrowUp />
        {locale.moveUp}
      </DropdownMenuItem>
      <DropdownMenuItem
        disabled={isFixed || index === getRows().length - 1}
        onSelect={() => move(index + 1)}
      >
        <ArrowDown />
        {locale.moveDown}
      </DropdownMenuItem>
    </>
  )
}
