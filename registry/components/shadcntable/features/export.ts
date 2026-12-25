import { createLocaleSection, inEnglish } from '../lib/locale'

export const exportLocale = createLocaleSection('export', {
  export: 'Export',
  selectedRows: (count?: number) => withCount('Selected rows', count),
  filteredRows: (count?: number) => withCount('Filtered rows', count),
  allRows: (count?: number) => withCount('All rows', count),
  /** For a server's page, without `fetchRows`. */
  loadedRows: (count?: number) => withCount('Rows on this page', count),
  exported: (count: number) => `${inEnglish(count)} row(s) exported`,
  failed: 'The export failed. Try again.',
})

/** The count is missing when only the server knows it. */
const withCount = (label: string, count: number | undefined) =>
  count === undefined ? label : `${label} (${inEnglish(count)})`
