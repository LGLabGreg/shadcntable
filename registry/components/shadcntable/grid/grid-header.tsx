'use client'

import type { Header, RowData, TableFeatures } from '@tanstack/react-table'
import { usePart } from '@ui-sdk/react/primitive'
import type { ComponentProps, ReactNode, Ref } from 'react'

import { cn } from '@/lib/utils'

import { narrowFeatures } from '../lib/features'
import type { DataTableColumn, DataTableInstance, WithFeatures } from '../lib/types'
import type { GridColumn, getGridHeaders } from './columns'
import { type GridPlace, type GridHeader as HeaderPosition, placeKey } from './model'
import type { GridPrimitive } from './primitive'
import { CELL_FOCUS, PINNED_EDGE, ROW_LAYOUT } from './styles'

type SortableColumn = Partial<DataTableColumn<WithFeatures<'rowSortingFeature'>, RowData>>

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

function getAriaSort(column: object) {
  const sorted = narrowFeatures<SortableColumn>(column).getIsSorted?.()
  return sorted ? ARIA_SORT[sorted] : undefined
}

interface GridHeaderProps<TFeatures extends TableFeatures, TData extends RowData> {
  primitive: GridPrimitive
  table: DataTableInstance<TFeatures, TData>
  headers: ReturnType<typeof getGridHeaders<TFeatures, TData>>
  columns: GridColumn[]
  ref: Ref<HTMLDivElement>
}

export function GridHeader<TFeatures extends TableFeatures, TData extends RowData>({
  primitive,
  table,
  headers,
  columns,
  ref,
}: GridHeaderProps<TFeatures, TData>) {
  'use no memo'
  return usePart(
    primitive,
    'header',
    {},
    {
      ref,
      className: 'sticky top-0 z-20 min-w-(--grid-width) bg-background',
      children: headers.map(({ rowId, cells }, index) => (
        <HeaderRow key={rowId} primitive={primitive} rowId={rowId} index={index}>
          {cells.map(({ header, ...position }) => (
            <HeaderCell
              key={header.id}
              primitive={primitive}
              table={table}
              header={header}
              rowId={rowId}
              position={position}
              columns={columns}
            />
          ))}
        </HeaderRow>
      )),
    },
  )
}

interface HeaderRowProps {
  primitive: GridPrimitive
  rowId: string
  index: number
  children: ReactNode
}

function HeaderRow({ primitive, rowId, index, children }: HeaderRowProps) {
  return usePart(
    primitive,
    'row',
    { id: rowId },
    { 'aria-rowindex': index + 1, className: cn(ROW_LAYOUT, 'border-b'), children },
  )
}

interface HeaderCellProps<TFeatures extends TableFeatures, TData extends RowData> {
  primitive: GridPrimitive
  table: DataTableInstance<TFeatures, TData>
  header: Header<TFeatures, TData>
  rowId: string
  position: HeaderPosition
  columns: GridColumn[]
}

function HeaderCell<TFeatures extends TableFeatures, TData extends RowData>({
  primitive,
  table,
  header,
  rowId,
  position: { start, span, isPlaceholder },
  columns,
}: HeaderCellProps<TFeatures, TData>) {
  'use no memo'
  const first = columns[start]
  const last = columns[start + span - 1]
  // A header above several columns sticks by the edge its columns stick by.
  const pinnedStyle = first.pinned === 'end' ? last.style : first.style
  const props = {
    'aria-colindex': start + 1,
    style: { gridColumn: `span ${span}`, ...pinnedStyle },
    className: cn(
      'h-10 min-w-0 content-center px-2 text-start font-medium whitespace-nowrap text-foreground',
      first.pinned && 'sticky z-1 bg-background',
      last.pinned === 'start' && last.isPinnedEdge && PINNED_EDGE.start,
      first.pinned === 'end' && first.isPinnedEdge && PINNED_EDGE.end,
      CELL_FOCUS,
    ),
  }

  // There is nothing to read or press above a header without a group.
  if (isPlaceholder) return <div role='gridcell' {...props} />
  return (
    <HeaderCellPart
      primitive={primitive}
      place={{ rowId, columnId: first.id }}
      props={{
        ...props,
        'aria-colspan': span > 1 ? span : undefined,
        'aria-sort': getAriaSort(header.column),
        children: <table.FlexRender header={header} />,
      }}
    />
  )
}

interface HeaderCellPartProps {
  primitive: GridPrimitive
  place: GridPlace
  props: ComponentProps<'div'>
}

function HeaderCellPart({ primitive, place, props }: HeaderCellPartProps) {
  const { rowId, columnId } = place
  return usePart(
    primitive,
    'cell',
    { id: placeKey(rowId, columnId), rowId, columnId, header: true },
    props,
  )
}
