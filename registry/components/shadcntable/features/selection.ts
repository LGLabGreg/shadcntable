import { rowSelectionFeature } from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/** Selecting rows. */
export const selection = { rowSelectionFeature }

export const selectionLocale = createLocaleSection('selection', {
  selectAll: 'Select all',
  selectRow: 'Select row',
})
