import type { Header, RowData, TableFeatures } from '@tanstack/react-table'
import type { CSSProperties } from 'react'

import { narrowFeatures } from '../lib/features'
import type { DataTableColumn, DataTableInstance, WithFeatures } from '../lib/types'
import { type GridModelSource, headerRowId } from './model'

// Stock TanStack methods that exist only when their feature is turned on.
type OptionalColumn = Partial<
  DataTableColumn<WithFeatures<'columnPinningFeature' | 'columnSizingFeature'>, RowData>
>

const DEFAULT_WIDTH = 150

export interface GridColumn {
  id: string
  pinned: 'start' | 'end' | false
  /** The last column pinned to the start, or the first pinned to the end. */
  isPinnedEdge: boolean
  style: CSSProperties | undefined
}

export interface GridColumns {
  columns: GridColumn[]
  /** Variables for the root. Rows read them, so a new width redraws nothing. */
  variables: Record<`--${string}`, string>
  pinnedStart: number
  pinnedEnd: number
}

interface ColumnSize {
  size?: number
  maxSize?: number
}

export function getGridColumns<TFeatures extends TableFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
): GridColumns {
  // The last header row has the columns in the order of the cells: pinned to the
  // start, not pinned, pinned to the end.
  const headers = table.getHeaderGroups().at(-1)?.headers ?? []
  const measured = headers.map(({ column }) => {
    const { getSize, getIsPinned } = narrowFeatures<OptionalColumn>(column)
    const { size, maxSize } = narrowFeatures<ColumnSize>(column.columnDef)
    const pinned = getIsPinned?.call(column) ?? false
    const width = getSize?.call(column) ?? size ?? DEFAULT_WIDTH
    // Extra room goes to the columns in the middle. Pinned ones keep their width,
    // because the others are offset by it.
    const grows = !pinned && !(maxSize !== undefined && width >= maxSize)
    return { id: column.id, pinned, width, grows }
  })

  const variables: GridColumns['variables'] = {
    '--grid-columns': measured
      .map(({ width, grows }) =>
        grows ? `minmax(${width}px, ${width}fr)` : `${width}px`,
      )
      .join(' '),
    '--grid-width': `${measured.reduce((sum, { width }) => sum + width, 0)}px`,
  }

  let pinnedStart = 0
  let pinnedEnd = measured.reduce(
    (sum, { pinned, width }) => (pinned === 'end' ? sum + width : sum),
    0,
  )
  const totalEnd = pinnedEnd
  const columns = measured.map(({ id, pinned, width }, index): GridColumn => {
    const isPinnedEdge =
      (pinned === 'start' && measured[index + 1]?.pinned !== 'start') ||
      (pinned === 'end' && measured[index - 1]?.pinned !== 'end')
    if (pinned === 'start') {
      variables[`--grid-offset-${index}`] = `${pinnedStart}px`
      pinnedStart += width
    } else if (pinned === 'end') {
      pinnedEnd -= width
      variables[`--grid-offset-${index}`] = `${pinnedEnd}px`
    }
    const offset = `var(--grid-offset-${index})`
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
  variables['--grid-pinned-start'] = `${pinnedStart}px`
  variables['--grid-pinned-end'] = `${totalEnd}px`

  return {
    columns,
    variables,
    pinnedStart,
    pinnedEnd: totalEnd,
  }
}

/** Changes when a column is added, removed, moved or pinned. */
export const getColumnsKey = (columns: GridColumn[]) =>
  columns.map(({ id, pinned }) => `${id}:${pinned}`).join('|')

export function getGridHeaders<TFeatures extends TableFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
) {
  return table.getHeaderGroups().map((group) => {
    let start = 0
    return {
      rowId: headerRowId(group.id),
      cells: group.headers.map((header: Header<TFeatures, TData>) => {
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
  }) satisfies GridModelSource['headers']
}
