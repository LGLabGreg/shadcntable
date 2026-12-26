import { createPaginatedRowModel, rowPaginationFeature } from '@tanstack/react-table'

import { createLocaleSection, inEnglish } from '../lib/locale'

/** Splitting rows into pages. */
export const pagination = {
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
}

export const paginationLocale = createLocaleSection('pagination', {
  rowsSelected: (selected: number, total: number) =>
    `${inEnglish(selected)} of ${inEnglish(total)} row(s) selected.`,
  rowsPerPage: 'Rows per page',
  pageOf: (page: number, pageCount: number) =>
    `Page ${inEnglish(page)} of ${inEnglish(pageCount)}`,
  /** When nobody knows how many pages there are. */
  page: (page: number) => `Page ${inEnglish(page)}`,
  goToFirstPage: 'Go to first page',
  goToPreviousPage: 'Go to previous page',
  goToNextPage: 'Go to next page',
  goToLastPage: 'Go to last page',
})
