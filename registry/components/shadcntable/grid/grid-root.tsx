'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { usePart, usePrimitive } from '@ui-sdk/react/primitive'
import { type ReactNode, useLayoutEffect, useMemo, useState } from 'react'

import { cn } from '@/lib/utils'

import { COLUMN_LAYOUT, getColumnLayout, getFooters } from '../lib/columns'
import { getRowRoom } from '../lib/density'
import { narrowFeatures } from '../lib/features'
import { useLocale } from '../lib/locale'
import { getRowSections } from '../lib/rows'
import { getFindSpan, hasRowSpans } from '../lib/spans'
import type { DataTableInstance, DataTableRow, WithFeatures } from '../lib/types'
import { hasCellSelection } from './cell-marks'
import { getColumnsKey, getGridHeaders } from './columns'
import { GridBody, type RowOptions } from './grid-body'
import { GridHeader } from './grid-header'
import { FOOTER_ID, type GridItem, getGridItems } from './items'
import { gridLocale } from './locale'
import { type GridModelSource, createGridModel, headerRowId, placeKey } from './model'
import type { GridPrimitive } from './primitive'
import { HEADER_ROW_HEIGHT, ROW_LAYOUT } from './styles'
import { useGridAnnouncements } from './use-grid-announcements'

type OptionalOptions = Partial<
  DataTableInstance<
    WithFeatures<'rowSelectionFeature' | 'rowExpandingFeature'>,
    RowData
  >['options']
>
type OptionalState = Partial<
  DataTableInstance<WithFeatures<'rowExpandingFeature'>, RowData>['state']
>

export interface GridRootProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> extends RowOptions {
  primitive: GridPrimitive
  table: DataTableInstance<TFeatures, TData>
  isLoading: boolean
  isBusy: boolean
  skeletonRowCount: number
  skeleton: ReactNode
  emptyState: ReactNode
  /** The rows on the server, or `-1` when nobody knows, while some aren't loaded. */
  rowTotal: number | undefined
  /** Goes below the last row, for a grid that loads more rows. */
  loadMore: ReactNode
  onRowClick?: (row: DataTableRow<TFeatures, TData>) => void
  renderDetail?: (row: DataTableRow<TFeatures, TData>) => ReactNode
  isVirtual: boolean
  'aria-label'?: string
  'aria-labelledby'?: string
}

export function GridRoot<TFeatures extends TableFeatures, TData extends RowData>({
  primitive,
  table,
  isLoading,
  isBusy,
  skeletonRowCount,
  skeleton,
  emptyState,
  rowTotal,
  loadMore,
  onRowClick,
  renderDetail,
  isVirtual,
  rowHeight,
  measureRows: wantsMeasuredRows,
  ...label
}: GridRootProps<TFeatures, TData>) {
  'use no memo'
  // `loadMore` says how many rows there are.
  useGridAnnouncements(table, isLoading || !!loadMore)
  const locale = useLocale(gridLocale)
  // A merged cell is as high as its rows, so their height has to be known.
  const measureRows = wantsMeasuredRows && !hasRowSpans(table)

  const layout = getColumnLayout(table)
  const { variables, pinnedStart, pinnedEnd } = layout
  // Rows compare this, so it stays the same until a column moves.
  const columns = useStable(layout.columns, getColumnsKey)
  const headers = getGridHeaders(table)
  const { top, center, bottom } = getRowSections(table)
  const footers = getFooters(table)
  const hasDetail = !!renderDetail && columns.length > 0
  const hasFooter = footers.length > 0
  const { expanded } = narrowFeatures<OptionalState>(table.store.get())
  const options = narrowFeatures<OptionalOptions>(table.options)
  const canExpand = hasDetail && options.getRowCanExpand
  const { items, extraCount, topCount, bottomCount, isTree } = useMemo(() => {
    // Reads `expanded`, because panels open without a change of the rows.
    const all = getGridItems([...top, ...center, ...bottom], hasDetail && !!expanded)
    const isBefore = (rows: typeof top) => {
      const last = rows.at(-1)
      return last ? all.findLastIndex(({ row }) => row?.id === last.id) + 1 : 0
    }
    const topEnd = isBefore(top)
    const centerEnd = isBefore(center) || topEnd
    const footer: GridItem<TFeatures, TData> = { id: FOOTER_ID, kind: 'footer' }
    if (all.length > 0 && hasFooter) all.push(footer)
    return {
      items: all,
      /** Panels and the footer, which aren't rows of the data. */
      extraCount: all.filter(({ kind }) => kind !== 'row').length,
      topCount: topEnd,
      bottomCount: all.length - centerEnd,
      isTree: all[0]?.tree !== undefined,
    }
    // The rows ask `canExpand` themselves whether their panel can be open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [top, center, bottom, expanded, hasDetail, canExpand, hasFooter]) // oxlint-disable-line react/memo-dependencies
  const rowCount = isLoading ? 0 : items.length

  // Merges count rows without the open panels between them.
  const findRowSpan = getFindSpan(table)
  const findSpan = useMemo(() => {
    if (!findRowSpan) return undefined
    let panels = 0
    const offsets = items.map(({ kind }) => (kind === 'detail' ? panels++ : panels))
    return ((index, column) => {
      if (items[index].kind !== 'row') return undefined
      const span = findRowSpan(index - offsets[index], column)
      return span && { ...span, row: span.row + offsets[index] }
    }) satisfies GridModelSource['findSpan']
  }, [findRowSpan, items])

  const positions = useStable(
    headers.map(({ rowId, cells }) => ({
      rowId,
      cells: cells.map(({ start, span, isPlaceholder }) => ({
        start,
        span,
        isPlaceholder,
      })),
    })),
    JSON.stringify,
  )
  const model = useMemo(
    () =>
      createGridModel({
        headers: positions,
        rowCount,
        getRowId: (index) => items[index].id,
        isDetail: (index) => items[index].kind === 'detail',
        findSpan,
        columnIds: columns.map(({ id }) => id),
        pinnedStart,
        pinnedEnd,
        isPinned: (column) => !!columns[column]?.pinned,
      }),
    [positions, items, findSpan, rowCount, columns, pinnedStart, pinnedEnd],
  )

  const firstBodyRow = rowCount > 0 ? items[0].id : undefined
  const entryRow = firstBodyRow ?? headerRowId(table.getHeaderGroups().at(-1)?.id ?? '')
  const grid = usePrimitive(primitive, {
    entry: placeKey(entryRow, columns[0]?.id ?? ''),
  })

  useLayoutEffect(() => {
    grid.api.sync(model)
  }, [grid.api, model])
  // Cells read the table for their attributes while they render, so it is there
  // before the first effect.
  const source = useMemo(() => ({ table, locale }), [table, locale])
  if (!grid.api.hasSource()) grid.api.setSource(source)
  useLayoutEffect(() => {
    grid.api.setSource(source)
  }, [grid.api, source])

  const rowsTop = headers.length * HEADER_ROW_HEIGHT + topCount * rowHeight
  const isSelectable = 'rowSelectionFeature' in table.options.features

  return usePart(
    grid,
    'root',
    { tree: isTree },
    {
      ...label,
      'aria-rowcount':
        isLoading || rowTotal === -1
          ? -1
          : rowTotal === undefined
            ? model.totalRows
            : headers.length + rowTotal + extraCount,
      'aria-colcount': columns.length,
      'aria-busy': isBusy,
      'aria-multiselectable':
        hasCellSelection(table) ||
        (isSelectable ? options.enableMultiRowSelection !== false : undefined),
      className: cn(
        'relative isolate min-h-0 flex-1 overflow-auto [scroll-padding-inline:var(--columns-pinned-start)_var(--columns-pinned-end)]',
        // A panel or a message is as wide as the grid.
        (hasDetail || !!loadMore || rowCount === 0) && '@container',
      ),
      ...{ [COLUMN_LAYOUT]: '' },
      style: {
        ...variables,
        ...{ '--rows-top': `${rowsTop}px`, '--row-padding': getRowRoom(table).padding },
        scrollPaddingTop: rowsTop,
        scrollPaddingBottom: bottomCount * rowHeight,
      },
      children: (
        <>
          <GridHeader
            primitive={primitive}
            table={table}
            headers={headers}
            columns={columns}
          />
          {rowCount > 0 ? (
            <GridBody
              primitive={primitive}
              api={grid.api}
              table={table}
              model={model}
              items={items}
              footers={footers}
              topCount={topCount}
              bottomCount={bottomCount}
              columns={columns}
              isVirtual={isVirtual}
              rowHeight={rowHeight}
              measureRows={measureRows}
              onRowClick={onRowClick}
              renderDetail={renderDetail}
            />
          ) : (
            <PlainBody
              primitive={primitive}
              columnCount={columns.length}
              rowHeight={rowHeight}
              skeletonRowCount={isLoading ? skeletonRowCount : 0}
              skeleton={skeleton}
              emptyState={emptyState}
            />
          )}
          {!isLoading && loadMore && (
            <div role='row' className='min-w-(--columns-width)'>
              <div role='gridcell' aria-colspan={columns.length}>
                <div className='sticky start-0 w-[100cqi]'>{loadMore}</div>
              </div>
            </div>
          )}
        </>
      ),
    },
  )
}

/** Returns the earlier value for as long as its key is the same. */
function useStable<T>(value: T, getKey: (value: T) => string) {
  const [stable, setStable] = useState(value)
  if (getKey(stable) === getKey(value)) return stable
  setStable(value)
  return value
}

interface PlainBodyProps {
  primitive: GridPrimitive
  columnCount: number
  rowHeight: number
  skeletonRowCount: number
  skeleton: ReactNode
  emptyState: ReactNode
}

function PlainBody({
  primitive,
  columnCount,
  rowHeight,
  skeletonRowCount,
  skeleton,
  emptyState,
}: PlainBodyProps) {
  return usePart(
    primitive,
    'body',
    {},
    {
      className: 'min-w-(--columns-width)',
      children:
        skeletonRowCount > 0 ? (
          Array.from({ length: skeletonRowCount }, (_, row) => (
            <div
              key={row}
              data-slot='data-grid-skeleton-row'
              // The skeleton says nothing. `aria-busy` on the grid does.
              aria-hidden
              className={`${ROW_LAYOUT} border-b last:border-0`}
              style={{ height: rowHeight }}
            >
              {Array.from({ length: columnCount }, (_, column) => (
                <div key={column} className='content-center px-2'>
                  {skeleton}
                </div>
              ))}
            </div>
          ))
        ) : (
          <div role='row'>
            <div role='gridcell' aria-colspan={columnCount} className='min-h-24'>
              <div className='sticky start-0 w-[100cqi] p-2'>{emptyState}</div>
            </div>
          </div>
        ),
    },
  )
}
