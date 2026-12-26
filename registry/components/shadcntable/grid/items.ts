import type { RowData, TableFeatures } from '@tanstack/react-table'

import { isDetailOpen } from '../lib/rows'
import type { DataTableRow } from '../lib/types'

/** The place of a row in a tree. */
export interface TreePlace {
  level: number
  /** Unset when the parent is on another page. */
  setSize?: number
  posInSet?: number
}

/** A line of the grid: a row, the detail panel below it, or the footer. */
export interface GridItem<TFeatures extends TableFeatures, TData extends RowData> {
  id: string
  kind: 'row' | 'detail' | 'footer'
  /** For a panel, the row it belongs to. The footer has none. */
  row?: DataTableRow<TFeatures, TData>
  /** Set when the grid is a tree. */
  tree?: TreePlace
}

export const FOOTER_ID = 'footer:'

/** Adds the open panels below their rows. */
export function getGridItems<TFeatures extends TableFeatures, TData extends RowData>(
  rows: DataTableRow<TFeatures, TData>[],
  hasDetail: boolean,
) {
  const places = getTreePlaces(rows)
  return rows.flatMap((row): GridItem<TFeatures, TData>[] => {
    const tree = places?.get(row.id)
    const item = { id: row.id, kind: 'row', row, tree } as const
    if (!hasDetail || !isDetailOpen(row)) return [item]
    const level = tree && { level: tree.level + 1, setSize: 1, posInSet: 1 }
    return [item, { id: `detail:${row.id}`, kind: 'detail', row, tree: level }]
  })
}

/** Where each row is in the tree, or nothing when no row has rows inside. */
function getTreePlaces<TFeatures extends TableFeatures, TData extends RowData>(
  rows: DataTableRow<TFeatures, TData>[],
) {
  if (!rows.some(({ subRows }) => subRows.length > 0)) return undefined
  const places = new Map<string, TreePlace>()
  const place = (siblings: DataTableRow<TFeatures, TData>[]) =>
    siblings.forEach(({ id, depth }, index) =>
      places.set(id, {
        level: depth + 1,
        setSize: siblings.length,
        posInSet: index + 1,
      }),
    )
  place(rows.filter(({ depth }) => depth === 0))
  for (const { id, depth, subRows } of rows) {
    if (!places.has(id)) places.set(id, { level: depth + 1 })
    place(subRows)
  }
  return places
}
