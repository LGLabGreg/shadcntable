'use client'

import type { Cell, Header, RowData, TableFeatures } from '@tanstack/react-table'
import { usePart } from '@ui-sdk/react/primitive'
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { cn } from '@/lib/utils'

import { CellContent } from '../lib/cell-content'
import { type LayoutColumn, getPinnedProps } from '../lib/columns'
import { narrowFeatures } from '../lib/features'
import { isGroupRow, isRowOpen, isRowSelected } from '../lib/rows'
import type { DataTableInstance, DataTableRow, WithFeatures } from '../lib/types'
import { INTERACTIVE_SELECTOR } from './cell-controls'
import {
  getSelectionClassName,
  getSelectionMark,
  hasCellSelection,
  hasFillHandle,
  isSameList,
  isSelectedMark,
} from './cell-marks'
import {
  type CellRedraw,
  type RowSnapshot,
  getCellKind,
  getColumnRedraws,
  getDrawnOptions,
  getDrawnState,
  isSameOptions,
  isSameRow,
  isSameState,
} from './cell-redraws'
import type { GridItem, TreePlace } from './items'
import { type GridModel, placeKey } from './model'
import type { GridPrimitive } from './primitive'
import { CELL_FOCUS, HEADER_ROW_HEIGHT, PINNED_ROWS, ROW_LAYOUT } from './styles'
import { type VirtualRow, type VirtualRows, createVirtualRows } from './virtual-rows'

type OptionalRow = Partial<DataTableRow<WithFeatures<'rowExpandingFeature'>, RowData>>

type GridApi = ReturnType<GridPrimitive>['api']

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
  /** Everything below the header: pinned to the top, not pinned, pinned to the bottom. */
  items: GridItem<TFeatures, TData>[]
  footers: Header<TFeatures, TData>[]
  topCount: number
  bottomCount: number
  columns: LayoutColumn[]
  isVirtual: boolean
  onRowClick: ((row: DataTableRow<TFeatures, TData>) => void) | undefined
  renderDetail: ((row: DataTableRow<TFeatures, TData>) => ReactNode) | undefined
}

export function GridBody<TFeatures extends TableFeatures, TData extends RowData>({
  isVirtual,
  onRowClick,
  renderDetail,
  ...props
}: GridBodyProps<TFeatures, TData>) {
  'use no memo'
  const {
    primitive,
    api,
    table,
    model,
    items,
    footers,
    topCount,
    columns,
    rowHeight,
    measureRows,
  } = props
  const bottomStart = items.length - props.bottomCount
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

  // Selecting cells changes the state of the table, but no other cell.
  const nextState = getDrawnState(table.store.get())
  const [drawnState, setDrawnState] = useState(nextState)
  const state = isSameState(drawnState, nextState) ? drawnState : nextState
  if (state !== drawnState) setDrawnState(state)
  const selectsCells = hasCellSelection(table)
  const canFill = hasFillHandle(table)

  const getRedraw = getColumnRedraws(table)
  const redraws = columns.map(({ id }) => getRedraw(table.getColumn(id)?.columnDef))
  const shared = {
    primitive,
    table,
    columns,
    state,
    options,
    // A new object redraws the cells that read other rows.
    data: redraws.includes('table') ? table.getCoreRowModel() : undefined,
    getRedraw,
    renderCell: api.renderCell,
    rowHeight,
    measureRows,
    onClick: onRowClick && clickRow,
  }
  const renderRow = (index: number, start?: number, measure?: VirtualRows['measure']) => {
    const { id, kind, row, tree } = items[index]
    const line = { index, rowIndex: model.headers.length + index + 1, start }
    if (kind === 'footer' || !row) {
      return (
        <FooterRow
          key={id}
          {...line}
          primitive={primitive}
          table={table}
          rowId={id}
          footers={footers}
          columns={columns}
          rowHeight={rowHeight}
        />
      )
    }
    if (kind === 'detail') {
      return (
        <DetailRow
          key={id}
          {...line}
          primitive={primitive}
          rowId={id}
          columns={columns}
          tree={tree}
          measure={measure}
        >
          {renderDetail?.(row)}
        </DetailRow>
      )
    }
    const cellsById = row.getAllCellsByColumnId()
    const marks = selectsCells
      ? columns.map((column) => getSelectionMark(cellsById[column.id], canFill))
      : undefined
    return (
      <GridRow
        key={id}
        marks={marks}
        spans={getRowSpans(model, index)}
        {...shared}
        {...line}
        // A group has the data of its first row, which isn't the one clicked.
        onClick={isGroupRow(row) ? undefined : shared.onClick}
        row={row}
        tree={tree}
        measure={measureRows ? measure : undefined}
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
          {renderRows(bottomStart, items.length)}
        </div>
      )}
    </>
  )
}

/**
 * How many rows and columns each cell of a row covers, one after the other. A
 * covered cell has 0. Nothing when no cell is merged.
 */
function getRowSpans({ findSpan, columnIds }: GridModel, index: number) {
  if (!findSpan) return undefined
  const spans = columnIds.flatMap((_, column) => {
    const span = findSpan(index, column)
    if (!span) return [1, 1]
    const isFirst = span.row === index && span.column === column
    return isFirst ? [span.rowSpan, span.colSpan] : [0, 0]
  })
  return spans.some((span) => span !== 1) ? spans : undefined
}

/** Adds the first row of each merged cell that reaches into view from above. */
function withMergedRows(
  visible: readonly VirtualRow[],
  { findSpan, columnIds }: GridModel,
  topCount: number,
  rowHeight: number,
) {
  if (!findSpan) return visible
  const rows = new Map(visible.map((row) => [row.index, row]))
  for (const { index, start } of visible) {
    // The row above is there, and has looked for the same cells.
    if (rows.has(index - 1)) continue
    columnIds.forEach((_, column) => {
      const span = findSpan(topCount + index, column)
      if (!span) return
      const first = span.row - topCount
      if (rows.has(first)) return
      // No panel is open inside a merged cell, so all of its rows are as high.
      rows.set(first, { index: first, start: start - (index - first) * rowHeight })
    })
  }
  if (rows.size === visible.length) return visible
  return [...rows.values()].sort((a, b) => a.index - b.index)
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
  // Closed panels leave every row as high as the next, so nothing is measured.
  const hasDetails = useMemo(
    () => Array.from({ length: count }, (_, i) => topCount + i).some(model.isDetail),
    [model, topCount, count],
  )
  const getRowId = useCallback(
    (index: number) => model.getRowId(topCount + index),
    [model, topCount],
  )
  const options = {
    count,
    getRowId,
    rowHeight,
    measured: measureRows || hasDetails,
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

  // Runs after the effect above, so the row is where it is now.
  useLayoutEffect(() => virtual.keepPlace())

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
      children: withMergedRows(visible, model, topCount, rowHeight).map(
        ({ index, start }) => renderRow(index, start, measure),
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

/** Where a line of the grid is. */
interface LineProps {
  index: number
  /** Counts from 1, with the header rows. */
  rowIndex: number
  /** Unset when every row is rendered. */
  start: number | undefined
}

const treeAttributes = (tree: TreePlace | undefined) => ({
  'aria-level': tree?.level,
  'aria-setsize': tree?.setSize,
  'aria-posinset': tree?.posInSet,
})

function useMeasure(measure: VirtualRows['measure'] | undefined, index: number) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    return measure && ref.current ? measure(index, ref.current) : undefined
  }, [measure, index])
  return ref
}

interface GridRowProps<TFeatures extends TableFeatures, TData extends RowData>
  extends RowSnapshot<TFeatures, TData>, RowOptions, LineProps {
  primitive: GridPrimitive
  table: DataTableInstance<TFeatures, TData>
  columns: LayoutColumn[]
  data: object | undefined
  getRedraw: (columnDef: object | undefined) => CellRedraw
  /** From an extension of the grid. The same for its whole life. */
  renderCell: GridApi['renderCell']
  tree: TreePlace | undefined
  measure: VirtualRows['measure'] | undefined
  marks: (string | undefined)[] | undefined
  spans: number[] | undefined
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
  renderCell,
  index,
  rowIndex,
  start,
  tree,
  rowHeight,
  measureRows,
  measure,
  marks,
  spans,
  onClick,
}: GridRowProps<TFeatures, TData>) {
  'use no memo'
  const ref = useMeasure(measure, index)
  const cellsById = row.getAllCellsByColumnId()
  const cells = columns.map(({ id }) => cellsById[id])
  const isSelected = isRowSelected(row)
  const canExpand = tree && narrowFeatures<OptionalRow>(row).getCanExpand?.()

  const handleClick = (event: MouseEvent<HTMLElement>) => {
    const interactive = (event.target as HTMLElement).closest(INTERACTIVE_SELECTOR)
    if (interactive && event.currentTarget.contains(interactive)) return
    // These clicks add to the selected cells.
    if (marks && (event.shiftKey || event.ctrlKey || event.metaKey)) return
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
      'aria-expanded': canExpand ? isRowOpen(row) : undefined,
      ...treeAttributes(tree),
      ...{ 'data-row-id': row.id, 'data-state': isSelected ? 'selected' : undefined },
      className: cn(
        ROW_LAYOUT,
        'group/row border-b hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted',
        start !== undefined && 'absolute inset-x-0',
        // Keeps a cell that covers several rows from making this one higher.
        spans && !measureRows && 'grid-rows-[100%]',
        onClick && 'cursor-pointer',
      ),
      style: { top: start, [measureRows ? 'minHeight' : 'height']: rowHeight },
      onClick: onClick && handleClick,
      onKeyDown: onClick && handleKeyDown,
      children: cells.map((cell, column) => {
        const rowSpan = spans?.[column * 2] ?? 1
        const colSpan = spans?.[column * 2 + 1] ?? 1
        if (rowSpan === 0) return null
        return (
          <GridCell
            key={cell.column.id}
            primitive={primitive}
            table={table}
            cell={cell}
            column={columns[column]}
            columnIndex={column}
            redraw={getRedraw(cell.column.columnDef)}
            renderCell={renderCell}
            renderer={cell.column.columnDef.cell}
            value={cell.getValue()}
            kind={getCellKind(cell)}
            row={row}
            state={state}
            options={options}
            data={data}
            wraps={measureRows}
            mark={marks?.[column]}
            rowSpan={rowSpan}
            colSpan={colSpan}
            lastColumn={columns[column + colSpan - 1]}
            isPlaced={!!spans}
            height={rowSpan > 1 ? rowSpan * rowHeight - 1 : undefined}
          />
        )
      }),
    },
  )
}

const GridRow = memo(GridRowInner, (before, after) => {
  return (
    before.columns === after.columns &&
    before.index === after.index &&
    before.rowIndex === after.rowIndex &&
    before.start === after.start &&
    before.tree?.setSize === after.tree?.setSize &&
    before.tree?.posInSet === after.tree?.posInSet &&
    before.tree?.level === after.tree?.level &&
    before.data === after.data &&
    before.rowHeight === after.rowHeight &&
    before.measureRows === after.measureRows &&
    before.measure === after.measure &&
    before.onClick === after.onClick &&
    isSameList(before.marks, after.marks) &&
    isSameList(before.spans, after.spans) &&
    isSameRow(before, after)
  )
}) as typeof GridRowInner

/** What a cell covers, and how the selection shows on it. */
interface CellShape {
  mark?: string
  rowSpan?: number
  colSpan?: number
  /** The last column it covers. */
  lastColumn?: LayoutColumn
  /** Whether a cell of the row is merged, so the others can't rely on their order. */
  isPlaced?: boolean
  /** Of a cell that covers several rows. */
  height?: number
}

interface GridCellProps<TFeatures extends TableFeatures, TData extends RowData>
  extends RowSnapshot<TFeatures, TData>, CellShape {
  primitive: GridPrimitive
  table: DataTableInstance<TFeatures, TData>
  cell: Cell<TFeatures, TData>
  column: LayoutColumn
  columnIndex: number
  redraw: CellRedraw
  renderCell: GridApi['renderCell']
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
  renderCell,
  column,
  columnIndex,
  wraps,
  mark,
  rowSpan,
  colSpan,
  lastColumn,
  isPlaced,
  height,
}: GridCellProps<TFeatures, TData>) {
  'use no memo'
  return (
    <CellElement
      primitive={primitive}
      rowId={cell.row.id}
      column={column}
      columnIndex={columnIndex}
      wraps={wraps}
      mark={mark}
      rowSpan={rowSpan}
      colSpan={colSpan}
      lastColumn={lastColumn}
      isPlaced={isPlaced}
      height={height}
    >
      {renderCell?.(cell) ?? <CellContent table={table} cell={cell} />}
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
    before.mark !== after.mark ||
    before.rowSpan !== after.rowSpan ||
    before.colSpan !== after.colSpan ||
    before.lastColumn !== after.lastColumn ||
    before.isPlaced !== after.isPlaced ||
    before.height !== after.height ||
    !Object.is(before.value, after.value)
  ) {
    return false
  }
  if (after.redraw === 'value' && after.kind !== 'group') return true
  if (after.redraw === 'table' && before.data !== after.data) return false
  return isSameRow(before, after)
}) as typeof GridCellInner

interface CellElementProps extends CellShape {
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
  mark,
  rowSpan = 1,
  colSpan = 1,
  lastColumn = column,
  isPlaced,
  height,
  children,
}: CellElementProps) {
  'use no memo'
  const { id: columnId } = column
  const pinned = getPinnedProps([column, lastColumn], 0, 2)
  return usePart(
    primitive,
    'cell',
    { id: placeKey(rowId, columnId), rowId, columnId },
    {
      'aria-colindex': columnIndex + 1,
      'aria-rowspan': rowSpan > 1 ? rowSpan : undefined,
      'aria-colspan': colSpan > 1 ? colSpan : undefined,
      'aria-selected': mark === undefined ? undefined : isSelectedMark(mark),
      className: cn(
        'relative min-w-0 px-2 data-invalid:bg-destructive/10 data-invalid:inset-ring data-invalid:inset-ring-destructive',
        height ? 'z-1 overflow-clip bg-background' : 'content-center overflow-hidden',
        wraps ? 'py-(--row-padding) wrap-break-word' : 'text-ellipsis whitespace-nowrap',
        getSelectionClassName(mark),
        pinned.className,
        CELL_FOCUS,
      ),
      style: {
        ...pinned.style,
        gridColumn: isPlaced ? `${columnIndex + 1} / span ${colSpan}` : undefined,
        height,
      },
      children: height ? (
        // In the first row of the merged cell, or the first one in view.
        <div
          className='sticky top-(--rows-top) content-center overflow-hidden text-ellipsis'
          style={{ height: (height + 1) / rowSpan - 1 }}
        >
          {children}
        </div>
      ) : (
        children
      ),
    },
  )
}

interface DetailRowProps extends LineProps {
  primitive: GridPrimitive
  rowId: string
  columns: LayoutColumn[]
  tree: TreePlace | undefined
  measure: VirtualRows['measure'] | undefined
  children: ReactNode
}

/** A panel is a row of one cell, so the arrow keys and screen readers find it. */
function DetailRow({
  primitive,
  rowId,
  index,
  rowIndex,
  start,
  columns,
  tree,
  measure,
  children,
}: DetailRowProps) {
  return usePart(
    primitive,
    'row',
    { id: rowId },
    {
      ref: useMeasure(measure, index),
      'aria-rowindex': rowIndex,
      ...treeAttributes(tree),
      ...{ 'data-detail': '' },
      className: cn(ROW_LAYOUT, 'border-b', start !== undefined && 'absolute inset-x-0'),
      style: { top: start },
      children: (
        // A cell keeps its name for life, so another first column makes a new one.
        <DetailCell
          key={columns[0].id}
          primitive={primitive}
          rowId={rowId}
          columnId={columns[0].id}
          columnCount={columns.length}
        >
          {children}
        </DetailCell>
      ),
    },
  )
}

interface DetailCellProps {
  primitive: GridPrimitive
  rowId: string
  columnId: string
  columnCount: number
  children: ReactNode
}

function DetailCell({
  primitive,
  rowId,
  columnId,
  columnCount,
  children,
}: DetailCellProps) {
  return usePart(
    primitive,
    'cell',
    { id: placeKey(rowId, columnId), rowId, columnId },
    {
      'aria-colindex': 1,
      'aria-colspan': columnCount,
      // Stays in view when the columns scroll sideways.
      className: cn('sticky start-0 col-span-full w-[100cqi] p-4', CELL_FOCUS),
      children,
    },
  )
}

interface FooterRowProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> extends LineProps {
  primitive: GridPrimitive
  table: DataTableInstance<TFeatures, TData>
  rowId: string
  footers: Header<TFeatures, TData>[]
  columns: LayoutColumn[]
  rowHeight: number
}

function FooterRow<TFeatures extends TableFeatures, TData extends RowData>({
  primitive,
  table,
  rowId,
  rowIndex,
  footers,
  columns,
  rowHeight,
}: FooterRowProps<TFeatures, TData>) {
  'use no memo'
  return usePart(
    primitive,
    'row',
    { id: rowId },
    {
      'aria-rowindex': rowIndex,
      ...{ 'data-footer': '' },
      className: cn(ROW_LAYOUT, 'font-medium'),
      style: { height: rowHeight },
      children: footers.map((footer, index) => (
        <CellElement
          key={footer.column.id}
          primitive={primitive}
          rowId={rowId}
          column={columns[index]}
          columnIndex={index}
          wraps={false}
        >
          <table.FlexRender footer={footer} />
        </CellElement>
      )),
    },
  )
}
