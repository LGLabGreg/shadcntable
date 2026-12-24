import type { Cell, RowData, TableFeatures } from '@tanstack/react-table'

import { narrowFeatures } from '../lib/features'
import type { WithFeatures } from '../lib/types'

type OptionalCell = Partial<Cell<WithFeatures<'cellSelectionFeature'>, RowData>>

export const hasCellSelection = (table: { options: { features: object } }) =>
  'cellSelectionFeature' in table.options.features

/**
 * How the selection shows on a cell, as text that is quick to compare: the sides
 * with a line, `none` when it isn't selected, or nothing when it can't be.
 */
export function getSelectionMark<TFeatures extends TableFeatures, TData extends RowData>(
  cell: Cell<TFeatures, TData>,
) {
  const { getCanSelect, getIsSelected, getSelectionEdges } =
    narrowFeatures<OptionalCell>(cell)
  if (!getCanSelect?.call(cell)) return undefined
  if (!getIsSelected?.call(cell)) return 'none'
  const edges = Object.entries(getSelectionEdges?.call(cell) ?? {})
  return edges.flatMap(([side, isEdge]) => (isEdge ? side : [])).join(' ')
}

// Drawn over the cell, so nothing moves and a pinned cell keeps its background.
const SELECTED =
  'after:pointer-events-none after:absolute after:inset-0 after:border-primary after:bg-primary/10'
// TanStack counts columns, so its left is where the row starts.
const SIDES: Record<string, string> = {
  top: 'after:border-t',
  right: 'after:border-e',
  bottom: 'after:border-b',
  left: 'after:border-s',
}

export function getSelectionClassName(mark: string | undefined) {
  if (mark === undefined) return undefined
  // A drag selects cells, not their text.
  if (mark === 'none') return 'select-none'
  return ['relative select-none', SELECTED, ...mark.split(' ').map((side) => SIDES[side])]
}

/** Compares lists such as the marks of a row. */
export const isSameList = (a: readonly unknown[] = [], b: readonly unknown[] = []) =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
