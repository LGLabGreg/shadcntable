'use client'

import type { Cell, RowData, TableFeatures } from '@tanstack/react-table'
import { usePart } from '@ui-sdk/react/primitive'
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  memo,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { cn } from '@/lib/utils'

import { type LayoutColumn, getPinnedProps } from '../lib/columns'
import { narrowFeatures } from '../lib/features'
import type { DataTableInstance, DataTableRow, WithFeatures } from '../lib/types'
import {
  type CellRedraw,
  type RowSnapshot,
  getCellKind,
  getColumnRedraws,
  getDrawnOptions,
  isSameOptions,
  isSameRow,
} from './cell-redraws'
import { type GridModel, placeKey } from './model'
import type { GridPrimitive } from './primitive'
import { CELL_FOCUS, HEADER_ROW_HEIGHT, PINNED_ROWS, ROW_LAYOUT } from './styles'
import { type VirtualRows, createVirtualRows } from './virtual-rows'

type OptionalRow<TData extends RowData> = Partial<
  DataTableRow<WithFeatures<'rowSelectionFeature'>, TData>
>

type GridApi = ReturnType<GridPrimitive>['api']

// Clicks on these elements inside a row never trigger `onRowClick`. Popups render
// inside the row they belong to, so a click anywhere in an open menu lands here too.
const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, dialog, [popover], [role="checkbox"], [role="menuitem"], [role="option"]'

const OVERSCAN = 4
// The default height of the grid, for the rows to render before it is measured.
const INITIAL_HEIGHT = 640

export interface RowOptions {
  rowHeight: number
  measureRows: boolean
}

interface GridBodyProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> extends RowOptions {
  primitive: GridPrimitive
  api: GridApi
  table: DataTableInstance<TFeatures, TData>
  model: GridModel
  /** All rows: pinned to the top, not pinned, pinned to the bottom. */
  rows: DataTableRow<TFeatures, TData>[]
  topCount: number
  bottomCount: number
  columns: LayoutColumn[]
  isVirtual: boolean
  onRowClick: ((row: DataTableRow<TFeatures, TData>) => void) | undefined
}

export function GridBody<TFeatures extends TableFeatures, TData extends RowData>({
  isVirtual,
  onRowClick,
  ...props
}: GridBodyProps<TFeatures, TData>) {
  'use no memo'
  const { primitive, table, model, rows, topCount, columns, rowHeight, measureRows } =
    props
  const bottomStart = rows.length - props.bottomCount
  const latestOnRowClick = useRef(onRowClick)
  useLayoutEffect(() => {
    latestOnRowClick.current = onRowClick
  })
  const [clickRow] = useState(
    () => (row: DataTableRow<TFeatures, TData>) => latestOnRowClick.current?.(row),
  )

  const drawn = getDrawnOptions(table.options)
  const [drawnOptions, setDrawnOptions] = useState(drawn)
  const options = isSameOptions(drawnOptions, drawn) ? drawnOptions : drawn
  if (options !== drawnOptions) setDrawnOptions(options)

  const getRedraw = getColumnRedraws(table)
  const redraws = columns.map(({ id }) => getRedraw(table.getColumn(id)?.columnDef.cell))
  const shared = {
    primitive,
    table,
    columns,
    state: table.store.get(),
    options,
    // A new object redraws the cells that read other rows.
    data: redraws.includes('table') ? table.getCoreRowModel() : undefined,
    getRedraw,
    rowHeight,
    measureRows,
    onClick: onRowClick && clickRow,
  }
  const renderRow = (index: number, start?: number, measure?: VirtualRows['measure']) => {
    const row = rows[index]
    return (
      <GridRow
        key={row.id}
        {...shared}
        row={row}
        index={index}
        rowIndex={model.headers.length + index + 1}
        start={start}
        measure={measure}
      />
    )
  }

  const renderRows = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, index) => renderRow(from + index))
  const Body = isVirtual ? VirtualBody : StaticBody

  return (
    <>
      {topCount > 0 && (
        <div
          role='rowgroup'
          className={PINNED_ROWS}
          style={{ top: model.headers.length * HEADER_ROW_HEIGHT }}
        >
          {renderRows(0, topCount)}
        </div>
      )}
      <Body
        {...props}
        count={bottomStart - topCount}
        renderRow={(index, start, measure) => renderRow(topCount + index, start, measure)}
      />
      {props.bottomCount > 0 && (
        <div
          role='rowgroup'
          // Its border covers the one of the last row above it.
          className={cn(PINNED_ROWS, 'bottom-0 -mt-px border-t [&>:last-child]:border-0')}
        >
          {renderRows(bottomStart, rows.length)}
        </div>
      )}
    </>
  )
}

interface BodyProps extends RowOptions {
  primitive: GridPrimitive
  api: GridApi
  model: GridModel
  topCount: number
  /** How many rows aren't pinned. `renderRow` counts from the first of them. */
  count: number
  renderRow: (
    index: number,
    start?: number,
    measure?: VirtualRows['measure'],
  ) => ReactNode
}

function VirtualBody({
  primitive,
  api,
  model,
  topCount,
  count,
  renderRow,
  rowHeight,
  measureRows,
}: BodyProps) {
  'use no memo'
  const ref = useRef<HTMLDivElement>(null)
  const firstRow = model.headers.length + topCount
  const getRowId = useCallback(
    (index: number) => model.getRowId(topCount + index),
    [model, topCount],
  )
  const options = {
    count,
    getRowId,
    rowHeight,
    measured: measureRows,
    overscan: OVERSCAN,
    keptRow() {
      const active = api.getActive()
      // The first cell has the Tab stop until the grid is entered.
      const index = active ? model.rowIndex(active.rowId) - firstRow : 0
      return index < count ? index : -1
    },
    initialCount: Math.ceil(INITIAL_HEIGHT / rowHeight) + OVERSCAN,
  }
  const [virtual] = useState(() =>
    createVirtualRows(
      options,
      model.headers.length * HEADER_ROW_HEIGHT + topCount * rowHeight,
    ),
  )
  virtual.update(options)
  // A row knows its place among all rows. The virtual list starts after the pinned ones.
  const measure = useCallback<VirtualRows['measure']>(
    (index, element) => virtual.measure(index - topCount, element),
    [virtual, topCount],
  )
  const hasTopRows = topCount > 0
  const visible = useSyncExternalStore(virtual.subscribe, virtual.rows, virtual.rows)

  useLayoutEffect(() => {
    const body = ref.current
    const scroller = body?.parentElement
    if (!scroller) return undefined
    // The header, and the rows pinned to the top.
    const measureAbove = () => virtual.setHeaderHeight(body.offsetTop)
    measureAbove()
    const observer = new ResizeObserver(measureAbove)
    const [header, topRows] = scroller.children
    observer.observe(header)
    if (hasTopRows) observer.observe(topRows)
    const disconnect = virtual.connect(scroller)
    return () => {
      observer.disconnect()
      disconnect()
    }
  }, [virtual, hasTopRows])

  useLayoutEffect(() => {
    api.setView({
      scroller: ref.current?.parentElement ?? undefined,
      scrollToRow(index) {
        const row = index - topCount
        // Pinned rows are always in view.
        if (row < 0 || row >= count) return
        virtual.scrollToRow(row)
        // Renders the row even if nothing scrolled, so it can take focus.
        virtual.refresh()
      },
      pageSize: () => pageSize(ref.current, rowHeight),
    })
  }, [api, virtual, topCount, count, rowHeight])

  return usePart(
    primitive,
    'body',
    {},
    {
      ref,
      className: 'relative min-w-(--columns-width)',
      style: { height: virtual.size() },
      children: visible.map(({ index, start }) =>
        renderRow(index, start, measureRows ? measure : undefined),
      ),
    },
  )
}

function StaticBody({ primitive, api, count, renderRow, rowHeight }: BodyProps) {
  'use no memo'
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    api.setView({
      scroller: ref.current?.parentElement ?? undefined,
      // The browser scrolls to a rendered row when it gets focus.
      scrollToRow: () => {},
      pageSize: () => pageSize(ref.current, rowHeight),
    })
  }, [api, rowHeight])

  return usePart(
    primitive,
    'body',
    {},
    {
      ref,
      className: 'min-w-(--columns-width) [&>:last-child]:border-0',
      children: Array.from({ length: count }, (_, index) => renderRow(index)),
    },
  )
}

function pageSize(body: HTMLElement | null, rowHeight: number) {
  const height = body?.parentElement?.clientHeight ?? 0
  const above = body?.offsetTop ?? 0
  const below = body?.nextElementSibling?.clientHeight ?? 0
  // One row stays in view, to keep the place.
  return Math.max(1, Math.floor((height - above - below) / rowHeight) - 1)
}

interface GridRowProps<TFeatures extends TableFeatures, TData extends RowData>
  extends RowSnapshot<TFeatures, TData>, RowOptions {
  primitive: GridPrimitive
  table: DataTableInstance<TFeatures, TData>
  columns: LayoutColumn[]
  data: object | undefined
  getRedraw: (render: unknown) => CellRedraw
  index: number
  /** Counts from 1, with the header rows. */
  rowIndex: number
  /** Unset when every row is rendered. */
  start: number | undefined
  measure: VirtualRows['measure'] | undefined
  onClick: ((row: DataTableRow<TFeatures, TData>) => void) | undefined
}

function GridRowInner<TFeatures extends TableFeatures, TData extends RowData>({
  primitive,
  table,
  columns,
  row,
  state,
  options,
  data,
  getRedraw,
  index,
  rowIndex,
  start,
  rowHeight,
  measureRows,
  measure,
  onClick,
}: GridRowProps<TFeatures, TData>) {
  'use no memo'
  const ref = useRef<HTMLDivElement>(null)
  const cellsById = row.getAllCellsByColumnId()
  const cells = columns.map(({ id }) => cellsById[id])
  const isSelected = narrowFeatures<OptionalRow<TData>>(row).getIsSelected?.()

  useLayoutEffect(() => {
    return measure && ref.current ? measure(index, ref.current) : undefined
  }, [measure, index])

  const handleClick = (event: MouseEvent<HTMLElement>) => {
    const interactive = (event.target as HTMLElement).closest(INTERACTIVE_SELECTOR)
    if (interactive && event.currentTarget.contains(interactive)) return
    onClick?.(row)
  }

  // Runs after the cell's own keys, so a cell with a control goes first.
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const isCell = (event.target as HTMLElement).parentElement === event.currentTarget
    if (!isCell || event.defaultPrevented) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onClick?.(row)
    }
  }

  return usePart(
    primitive,
    'row',
    { id: row.id },
    {
      ref,
      'aria-rowindex': rowIndex,
      'aria-selected': isSelected,
      ...{ 'data-row-id': row.id, 'data-state': isSelected ? 'selected' : undefined },
      className: cn(
        ROW_LAYOUT,
        'group/row border-b hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted',
        start !== undefined && 'absolute inset-x-0',
        onClick && 'cursor-pointer',
      ),
      style: { top: start, [measureRows ? 'minHeight' : 'height']: rowHeight },
      onClick: onClick && handleClick,
      onKeyDown: onClick && handleKeyDown,
      children: cells.map((cell, column) => (
        <GridCell
          key={cell.column.id}
          primitive={primitive}
          table={table}
          cell={cell}
          column={columns[column]}
          columnIndex={column}
          redraw={getRedraw(cell.column.columnDef.cell)}
          renderer={cell.column.columnDef.cell}
          value={cell.getValue()}
          kind={getCellKind(cell)}
          row={row}
          state={state}
          options={options}
          data={data}
          wraps={measureRows}
        />
      )),
    },
  )
}

const GridRow = memo(GridRowInner, (before, after) => {
  return (
    before.columns === after.columns &&
    before.index === after.index &&
    before.rowIndex === after.rowIndex &&
    before.start === after.start &&
    before.data === after.data &&
    before.rowHeight === after.rowHeight &&
    before.measureRows === after.measureRows &&
    before.measure === after.measure &&
    before.onClick === after.onClick &&
    isSameRow(before, after)
  )
}) as typeof GridRowInner

interface GridCellProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> extends RowSnapshot<TFeatures, TData> {
  primitive: GridPrimitive
  table: DataTableInstance<TFeatures, TData>
  cell: Cell<TFeatures, TData>
  column: LayoutColumn
  columnIndex: number
  redraw: CellRedraw
  renderer: unknown
  value: unknown
  kind: string
  data: object | undefined
  wraps: boolean
}

function GridCellInner<TFeatures extends TableFeatures, TData extends RowData>({
  primitive,
  table,
  cell,
  column,
  columnIndex,
  wraps,
}: GridCellProps<TFeatures, TData>) {
  'use no memo'
  return (
    <CellElement
      primitive={primitive}
      rowId={cell.row.id}
      column={column}
      columnIndex={columnIndex}
      wraps={wraps}
    >
      <table.FlexRender cell={cell} />
    </CellElement>
  )
}

const GridCell = memo(GridCellInner, (before, after) => {
  if (
    before.column !== after.column ||
    before.columnIndex !== after.columnIndex ||
    before.renderer !== after.renderer ||
    before.redraw !== after.redraw ||
    before.kind !== after.kind ||
    before.wraps !== after.wraps ||
    !Object.is(before.value, after.value)
  ) {
    return false
  }
  if (after.redraw === 'value') return true
  if (after.redraw === 'table' && before.data !== after.data) return false
  return isSameRow(before, after)
}) as typeof GridCellInner

interface CellElementProps {
  primitive: GridPrimitive
  rowId: string
  column: LayoutColumn
  columnIndex: number
  wraps: boolean
  children: ReactNode
}

// UI SDK redraws this part when the cell becomes active. Its content is a child,
// so React leaves that alone.
function CellElement({
  primitive,
  rowId,
  column,
  columnIndex,
  wraps,
  children,
}: CellElementProps) {
  'use no memo'
  const { id: columnId } = column
  const pinned = getPinnedProps([column], 0)
  return usePart(
    primitive,
    'cell',
    { id: placeKey(rowId, columnId), rowId, columnId },
    {
      'aria-colindex': columnIndex + 1,
      className: cn(
        'min-w-0 content-center overflow-hidden px-2',
        wraps ? 'py-2 wrap-break-word' : 'text-ellipsis whitespace-nowrap',
        pinned.className,
        CELL_FOCUS,
      ),
      style: pinned.style,
      children,
    },
  )
}
