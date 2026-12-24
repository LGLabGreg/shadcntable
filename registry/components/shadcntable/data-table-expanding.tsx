'use client'

import type { RowData, Table } from '@tanstack/react-table'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { type ReactNode, useId } from 'react'

import { Button } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

import { cn } from '@/lib/utils'

import { expandingLocale } from './features/expanding'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableColumnDef, DataTableRow, WithFeatures } from './lib/types'

type ExpandingFeatures = WithFeatures<'rowExpandingFeature'>
type ExpandingRow = DataTableRow<ExpandingFeatures, RowData>
type ExpandingTable = Table<ExpandingFeatures, RowData>

// The options the column sets. TanStack ignores those of features that are off.
type ColumnFeatures = WithFeatures<
  | 'columnFilteringFeature'
  | 'columnResizingFeature'
  | 'columnSizingFeature'
  | 'columnVisibilityFeature'
  | 'globalFilteringFeature'
  | 'rowSortingFeature'
>

// `after` is a larger place to tap, without a taller row.
const BUTTON =
  'relative shrink-0 text-muted-foreground after:absolute after:-inset-1 pointer-coarse:after:-inset-2'

interface ExpandButtonProps {
  row: object
  id?: string
  'aria-labelledby'?: string
}

function ExpandButton({ row: rowProp, ...props }: ExpandButtonProps) {
  'use no memo'
  const locale = useLocale(expandingLocale)
  const row = narrowFeatures<ExpandingRow>(rowProp)
  const isExpanded = row.getIsExpanded()

  return (
    <Button
      variant='ghost'
      size='icon-xs'
      aria-label={locale.expandRow}
      aria-expanded={isExpanded}
      className={cn(BUTTON, 'aria-expanded:bg-transparent')}
      onClick={() => row.toggleExpanded()}
      {...props}
      data-expand-row=''
    >
      <ChevronRight
        className={cn(
          'transition-transform',
          isExpanded ? 'rotate-90' : 'rtl:rotate-180',
        )}
      />
    </Button>
  )
}

interface DataTableExpandCellProps<
  TFeatures extends ExpandingFeatures,
  TData extends RowData,
> {
  row: DataTableRow<TFeatures, TData>
  /** Names the button, together with its own label. */
  children: ReactNode
  /** Pixels for each level. */
  indent?: number
}

/** The content of a cell after the button that opens the row, indented by its level. */
export function DataTableExpandCell<
  TFeatures extends ExpandingFeatures,
  TData extends RowData,
>({ row: rowProp, children, indent = 20 }: DataTableExpandCellProps<TFeatures, TData>) {
  'use no memo'
  const id = useId()
  const row = narrowFeatures<ExpandingRow>(rowProp)

  return (
    <div
      className='flex min-w-0 items-center gap-1'
      style={{ paddingInlineStart: row.depth * indent }}
    >
      {row.getCanExpand() ? (
        <ExpandButton
          row={row}
          id={`${id}button`}
          aria-labelledby={`${id}button ${id}text`}
        />
      ) : (
        <span className='size-6 shrink-0' />
      )}
      <span id={`${id}text`} className='truncate'>
        {children}
      </span>
    </div>
  )
}

interface DataTableExpandAllProps<
  TFeatures extends ExpandingFeatures,
  TData extends RowData,
> {
  table: Table<TFeatures, TData>
}

function useExpandAll(instance: object) {
  'use no memo'
  const locale = useLocale(expandingLocale)
  const table = narrowFeatures<ExpandingTable>(instance)
  const isExpanded = table.getIsAllRowsExpanded()
  return {
    label: isExpanded ? locale.collapseAll : locale.expandAll,
    Icon: isExpanded ? ChevronsDownUp : ChevronsUpDown,
    disabled: !table.getCanSomeRowsExpand(),
    toggle: () => table.toggleAllRowsExpanded(!isExpanded),
  }
}

/** Opens or closes every row, on all pages. */
export function DataTableExpandAllButton<
  TFeatures extends ExpandingFeatures,
  TData extends RowData,
>({ table }: DataTableExpandAllProps<TFeatures, TData>) {
  'use no memo'
  const { label, Icon, disabled, toggle } = useExpandAll(table)

  return (
    <Button
      variant='ghost'
      size='icon-xs'
      aria-label={label}
      disabled={disabled}
      className={BUTTON}
      onClick={toggle}
    >
      <Icon />
    </Button>
  )
}

/** The same as `DataTableExpandAllButton`, for a menu. */
export function DataTableExpandAllItem<
  TFeatures extends ExpandingFeatures,
  TData extends RowData,
>({ table }: DataTableExpandAllProps<TFeatures, TData>) {
  'use no memo'
  const { label, Icon, disabled, toggle } = useExpandAll(table)

  return (
    <DropdownMenuItem disabled={disabled} onSelect={toggle}>
      <Icon />
      {label}
    </DropdownMenuItem>
  )
}

/**
 * A column with the button that opens the detail panel of a row. Set the table's
 * `getRowCanExpand`, and `renderDetail` on `DataTable` or `DataGrid`.
 */
export function createExpandColumn<
  TFeatures extends ExpandingFeatures,
  TData extends RowData,
>(): DataTableColumnDef<TFeatures, TData> {
  const column: DataTableColumnDef<ColumnFeatures, TData> = {
    id: 'expand',
    header: ({ table }) => (
      <DataTableExpandAllButton table={narrowFeatures<ExpandingTable>(table)} />
    ),
    cell: ({ row }) =>
      narrowFeatures<ExpandingRow>(row).getCanExpand() && <ExpandButton row={row} />,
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
