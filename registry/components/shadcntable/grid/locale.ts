import { createLocaleSection } from '../lib/locale'

export const gridLocale = createLocaleSection('grid', {
  /** Heard after a sort. `columns` is a list such as "Price, descending". */
  sorted: (columns: string[]) => `Sorted by ${columns.join(', then ')}`,
  sortedAscending: (column: string) => `${column}, ascending`,
  sortedDescending: (column: string) => `${column}, descending`,
  sortingCleared: 'Sorting cleared',
  /** Heard when filtering or loading changes the number of rows. */
  rowCount: (count: number) => (count === 1 ? '1 row' : `${count} rows`),
  /** Heard after a key changes which cells are selected. */
  cellsSelected: (count: number) =>
    count === 0
      ? 'No cells selected'
      : count === 1
        ? '1 cell selected'
        : `${count} cells selected`,
  cellsCopied: (count: number) =>
    count === 1 ? '1 cell copied' : `${count} cells copied`,
  /** Shows at a cell that has its old value back, and is heard. */
  saveFailed: 'Could not save. The old value is back.',
  cellsUndone: (count: number) =>
    count === 1 ? 'Change undone' : `${count} changes undone`,
  cellsRedone: (count: number) =>
    count === 1 ? 'Change made again' : `${count} changes made again`,
})
