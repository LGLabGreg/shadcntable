import { createLocaleSection, inEnglish } from '../lib/locale'

/** Says how many cells changed, and how many stayed as they were. */
const outcome = (action: string) => (done: number, not: number) =>
  [
    done === 1 ? `1 cell ${action}` : `${inEnglish(done)} cells ${action}`,
    ...(not > 0 ? [`${inEnglish(not)} not`] : []),
  ].join(', ')

export const gridLocale = createLocaleSection('grid', {
  /** Heard after a sort. `columns` is a list such as "Price, descending". */
  sorted: (columns: string[]) => `Sorted by ${columns.join(', then ')}`,
  sortedAscending: (column: string) => `${column}, ascending`,
  sortedDescending: (column: string) => `${column}, descending`,
  sortingCleared: 'Sorting cleared',
  /** Heard when filtering or loading changes the number of rows. */
  rowCount: (count: number) => (count === 1 ? '1 row' : `${inEnglish(count)} rows`),
  /** Heard after a key changes which cells are selected. */
  cellsSelected: (count: number) =>
    count === 0
      ? 'No cells selected'
      : count === 1
        ? '1 cell selected'
        : `${inEnglish(count)} cells selected`,
  cellsCopied: (count: number) =>
    count === 1 ? '1 cell copied' : `${inEnglish(count)} cells copied`,
  /** `not` counts read-only cells, wrong values, and values beyond the last column or row. */
  cellsPasted: outcome('pasted'),
  cellsCut: outcome('cut'),
  cellsCleared: outcome('cleared'),
  cellsFilled: outcome('filled'),
  cellsChanged: outcome('changed'),
  /** For a cell whose change waits for "Save". */
  notSaved: 'Not saved yet',
  /** For a cell that an agent changed. */
  changedByAgent: 'Changed by the agent',
  /** Heard when saving all changes together fails. */
  changesKept: 'Could not save. Your changes are still here.',
  /** Shows at a cell that has its old value back, and is heard. */
  saveFailed: 'Could not save. The old value is back.',
  cellsUndone: (count: number) =>
    count === 1 ? 'Change undone' : `${inEnglish(count)} changes undone`,
  cellsRedone: (count: number) =>
    count === 1 ? 'Change made again' : `${inEnglish(count)} changes made again`,
})
