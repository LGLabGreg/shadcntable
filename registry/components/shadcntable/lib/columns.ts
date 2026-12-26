import type { Header, RowData, TableFeatures } from '@tanstack/react-table'
import type { CSSProperties } from 'react'

import { cn } from '@/lib/utils'

import { narrowFeatures } from './features'
import type { DataTableColumn, DataTableInstance, WithFeatures } from './types'

// Stock TanStack methods that exist only when their feature is turned on.
type LayoutFeatures = WithFeatures<'columnPinningFeature' | 'columnSizingFeature'>
type OptionalColumn = Partial<DataTableColumn<LayoutFeatures, RowData>>
type OptionalState = Partial<DataTableInstance<LayoutFeatures, RowData>['state']>

const DEFAULT_WIDTH = 150

/** On the element that holds the variables of `getColumnLayout`. */
export const COLUMN_LAYOUT = 'data-column-layout'

const PINNED_EDGE = { start: 'border-e', end: 'border-s' }

// Cuts a long title off, but not the edge of a button in the padding.
export const HEADER_CLIP = 'overflow-clip [overflow-clip-margin:4px]'

// Solid in every state of the row, because the other cells scroll below it.
const PINNED_CELL =
  'sticky z-2 bg-background group-hover/row:bg-[color-mix(in_oklab,var(--muted)_50%,var(--background))] group-has-aria-expanded/row:bg-[color-mix(in_oklab,var(--muted)_50%,var(--background))] group-data-[state=selected]/row:bg-muted'

export interface LayoutColumn {
  id: string
  pinned: 'start' | 'end' | false
  /** The last column pinned to the start, or the first pinned to the end. */
  isPinnedEdge: boolean
  style: CSSProperties | undefined
}

export interface ColumnLayout {
  columns: LayoutColumn[]
  /** Variables for the root. Rows read them, so a new width redraws nothing. */
  variables: Record<`--${string}`, string>
  pinnedStart: number
  pinnedEnd: number
}

interface ColumnSize {
  size?: number
  maxSize?: number
}

/**
 * The widths and pinned places of the columns. `resized` holds widths that
 * aren't in the table's state yet, during a drag.
 */
export function getColumnLayout<TFeatures extends TableFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
  resized?: Record<string, number>,
): ColumnLayout {
  const { columnSizing } = narrowFeatures<OptionalState>(table.store.get())
  const sizes: Record<string, number> = { ...columnSizing, ...resized }
  // The last header row has the columns in the order of the cells: pinned to the
  // start, not pinned, pinned to the end.
  const headers = table.getHeaderGroups().at(-1)?.headers ?? []
  const measured = headers.map(({ column }) => {
    const { getSize, getIsPinned } = narrowFeatures<OptionalColumn>(column)
    const { size, maxSize } = narrowFeatures<ColumnSize>(column.columnDef)
    const pinned = getIsPinned?.call(column) ?? false
    const width = resized?.[column.id] ?? getSize?.call(column) ?? size ?? DEFAULT_WIDTH
    // Extra room goes to the columns in the middle that nobody resized. Pinned
    // ones keep their width, because the others are offset by it.
    const grows =
      !pinned &&
      sizes[column.id] === undefined &&
      !(maxSize !== undefined && width >= maxSize)
    // The most it can grow, if it has a limit.
    const room =
      maxSize !== undefined && maxSize < Number.MAX_SAFE_INTEGER
        ? maxSize - width
        : undefined
    return { id: column.id, pinned, width, grows, room }
  })
  const sum = (columns: typeof measured) =>
    columns.reduce((total, { width }) => total + width, 0)
  const total = sum(measured)
  // Columns with a limit grow first, as they do in a CSS grid. The others share the rest.
  const limited = measured
    .filter(({ grows }) => grows)
    .reduce((all, { room = 0 }) => all + room, 0)
  const growing = sum(measured.filter(({ grows, room }) => grows && room === undefined))

  const variables: ColumnLayout['variables'] = {
    '--columns': measured
      .map(({ width, grows, room }) =>
        grows
          ? `minmax(${width}px, ${room === undefined ? `${width}fr` : `${width + room}px`})`
          : `${width}px`,
      )
      .join(' '),
    '--columns-width': `${total}px`,
  }

  let pinnedStart = 0
  let pinnedEnd = sum(measured.filter(({ pinned }) => pinned === 'end'))
  const totalEnd = pinnedEnd
  const columns = measured.map((column, index): LayoutColumn => {
    const { id, pinned, width, grows, room } = column
    // An HTML table has no `fr`, so its columns work out their share.
    variables[`--column-${index}`] = !grows
      ? `${width}px`
      : room === undefined
        ? `calc(${width}px + max(0px, 100cqi - ${total + limited}px) * ${width / growing})`
        : `calc(${width}px + clamp(0px, 100cqi - ${total}px, ${limited}px) * ${room / limited})`
    const isPinnedEdge =
      (pinned === 'start' && measured[index + 1]?.pinned !== 'start') ||
      (pinned === 'end' && measured[index - 1]?.pinned !== 'end')
    if (pinned === 'start') {
      variables[`--column-offset-${index}`] = `${pinnedStart}px`
      pinnedStart += width
    } else if (pinned === 'end') {
      pinnedEnd -= width
      variables[`--column-offset-${index}`] = `${pinnedEnd}px`
    }
    const offset = `var(--column-offset-${index})`
    return {
      id,
      pinned,
      isPinnedEdge,
      style:
        pinned === 'start'
          ? { insetInlineStart: offset }
          : pinned === 'end'
            ? { insetInlineEnd: offset }
            : undefined,
    }
  })
  variables['--columns-pinned-start'] = `${pinnedStart}px`
  variables['--columns-pinned-end'] = `${totalEnd}px`

  return { columns, variables, pinnedStart, pinnedEnd: totalEnd }
}

/** The header rows, with the place of each header among the columns. */
export function getHeaderRows<TFeatures extends TableFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
) {
  const groups = table.getHeaderGroups()
  const pinnable =
    narrowFeatures<Partial<DataTableInstance<LayoutFeatures, TData>>>(table)
  // One by one, these give a group with a pinned column a header on each side.
  // `getHeaderGroups` joins the two when they are next to each other.
  const sides = [
    pinnable.getStartHeaderGroups?.(),
    pinnable.getCenterHeaderGroups?.(),
    pinnable.getEndHeaderGroups?.(),
  ].flatMap((side) => (side ? [narrowFeatures<typeof groups>(side)] : []))

  return groups.map(({ id, headers }, row) => {
    let start = 0
    const all = sides.length > 0 ? sides.flatMap((side) => side[row].headers) : headers
    return {
      id,
      cells: all.map((header: Header<TFeatures, TData>) => {
        const cell = {
          header,
          start,
          span: header.colSpan,
          isPlaceholder: header.isPlaceholder,
        }
        start += header.colSpan
        return cell
      }),
    }
  })
}

/** The columns' `footer`, in the order of the cells. Empty when no column has one. */
export function getFooters<TFeatures extends TableFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
) {
  const headers =
    getHeaderRows(table)
      .at(-1)
      ?.cells.map(({ header }) => header) ?? []
  return headers.some(({ column }) => column.columnDef.footer != null) ? headers : []
}

/** What keeps a cell in place. A header can cover several columns with `span`. */
export function getPinnedProps(columns: LayoutColumn[], start: number, span = 1) {
  const first = columns[start]
  const last = columns[start + span - 1]
  return {
    style: first.pinned === 'end' ? last.style : first.style,
    className: cn(
      first.pinned && PINNED_CELL,
      last.pinned === 'start' && last.isPinnedEdge && PINNED_EDGE.start,
      first.pinned === 'end' && first.isPinnedEdge && PINNED_EDGE.end,
    ),
  }
}
