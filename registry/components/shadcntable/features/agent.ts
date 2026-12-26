import { createLocaleSection, inEnglish } from '../lib/locale'

export const agentLocale = createLocaleSection('agent', {
  /** The bar with what the agent changed, for a screen reader too. */
  changedByAgent: 'Changed by the agent',
  /** The names of what changed. `columns` has the titles of their columns. */
  filters: (columns: string[]) => `Filters: ${columns.join(', ')}`,
  search: 'Search',
  sorting: (columns: string[]) => `Sorting: ${columns.join(', ')}`,
  groups: (columns: string[]) => `Groups: ${columns.join(', ')}`,
  columns: 'Columns',
  selectedRows: 'Selected rows',
  cells: (count: number) => (count === 1 ? '1 cell' : `${inEnglish(count)} cells`),
  undo: 'Undo',
  keep: 'Keep',
  undone: 'The changes by the agent are undone',
  kept: 'The changes by the agent stay',
})
