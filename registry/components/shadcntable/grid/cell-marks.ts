import type { Cell, RowData, TableFeatures } from '@tanstack/react-table'

import { narrowFeatures } from '../lib/features'
import type { DataTableInstance, WithFeatures } from '../lib/types'

type OptionalCell = Partial<Cell<WithFeatures<'cellSelectionFeature'>, RowData>>
type SelectionTable = DataTableInstance<WithFeatures<'cellSelectionFeature'>, RowData>

export const hasCellSelection = (table: { options: { features: object } }) =>
  'cellSelectionFeature' in table.options.features

export const hasFillHandle = (table: { options: { features: object } }) =>
  'cellRangeEditingFeature' in table.options.features

/** Whether a selected cell is the last one of the only range, where the fill handle is. */
export function isFillCorner(cell: object) {
  const { getIsSelected, getSelectionEdges, table } = narrowFeatures<
    OptionalCell & { table: Partial<SelectionTable> }
  >(cell)
  if (!getIsSelected?.call(cell) || table.getCellSelectionBounds?.().length !== 1) {
    return false
  }
  const edges = getSelectionEdges?.call(cell)
  return !!edges?.bottom && edges.right
}

/**
 * How the selection shows on a cell, as text that is quick to compare: the sides
 * with a line, `none` when it isn't selected, or nothing when it can't be. `handle`
 * is for the fill handle, which `active` shows while the cell has focus.
 */
export function getSelectionMark<TFeatures extends TableFeatures, TData extends RowData>(
  cell: Cell<TFeatures, TData>,
  canFill = false,
) {
  const { getCanSelect, getIsSelected, getSelectionEdges } =
    narrowFeatures<OptionalCell>(cell)
  if (!getCanSelect?.call(cell)) return undefined
  if (!getIsSelected?.call(cell)) return canFill ? 'active' : 'none'
  const edges = Object.entries(getSelectionEdges?.call(cell) ?? {})
  const sides = edges.flatMap(([side, isEdge]) => (isEdge ? side : []))
  return [...sides, ...(canFill && isFillCorner(cell) ? ['handle'] : [])].join(' ')
}

export const isSelectedMark = (mark: string) => mark !== 'none' && mark !== 'active'

/** How close to the corner a press takes the handle, in pixels. */
export const FILL_HANDLE_SIZE = 10

// Drawn over the cell, so nothing moves and a pinned cell keeps its background.
const SELECTED =
  'after:pointer-events-none after:absolute after:inset-0 after:border-primary after:bg-primary/10'
// TanStack counts columns, so its left is where the row starts.
const SIDES: Record<string, string> = {
  top: 'after:border-t',
  right: 'after:border-e',
  bottom: 'after:border-b',
  left: 'after:border-s',
  handle:
    'before:absolute before:end-0 before:bottom-0 before:z-1 before:size-2 before:cursor-crosshair before:bg-primary forced-colors:before:bg-[Highlight] pointer-coarse:before:hidden',
}
const ACTIVE_HANDLE =
  'select-none focus:before:absolute focus:before:end-0 focus:before:bottom-0 focus:before:size-2 focus:before:cursor-crosshair focus:before:bg-primary forced-colors:focus:before:bg-[Highlight] pointer-coarse:before:hidden'

export function getSelectionClassName(mark: string | undefined) {
  if (mark === undefined) return undefined
  // A drag selects cells, not their text.
  if (mark === 'none') return 'select-none'
  if (mark === 'active') return ACTIVE_HANDLE
  return ['select-none', SELECTED, ...mark.split(' ').map((side) => SIDES[side])]
}

/** Compares lists such as the marks of a row. */
export const isSameList = (a: readonly unknown[] = [], b: readonly unknown[] = []) =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
