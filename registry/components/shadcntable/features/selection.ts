import { rowSelectionFeature } from '@tanstack/react-table'

import { createLocaleSection, inEnglish } from '../lib/locale'

/** Selecting rows. */
export const selection = { rowSelectionFeature }

export const selectionLocale = createLocaleSection('selection', {
  selectAll: 'Select all',
  selectRow: 'Select row',
})

export const bulkActionsLocale = createLocaleSection('bulkActions', {
  /** What a screen reader calls the bar. */
  selectedRows: 'Selected rows',
  rowsSelected: (count: number) =>
    count === 1 ? '1 row selected' : `${inEnglish(count)} rows selected`,
  clear: 'Clear selection',
  cleared: 'Selection cleared',
})
