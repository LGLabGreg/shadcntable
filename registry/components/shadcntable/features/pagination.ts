import { createPaginatedRowModel, rowPaginationFeature } from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/** Splitting rows into pages. */
export const pagination = {
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
}

export const paginationLocale = createLocaleSection('pagination', {
  rowsSelected: (selected: number, total: number) =>
    `${selected} of ${total} row(s) selected.`,
  rowsPerPage: 'Rows per page',
  pageOf: (page: number, pageCount: number) => `Page ${page} of ${pageCount}`,
  goToFirstPage: 'Go to first page',
  goToPreviousPage: 'Go to previous page',
  goToNextPage: 'Go to next page',
  goToLastPage: 'Go to last page',
})
