import { columnVisibilityFeature } from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/** Showing and hiding columns. */
export const visibility = { columnVisibilityFeature }

export const visibilityLocale = createLocaleSection('visibility', {
  view: 'View',
  toggleColumns: 'Toggle columns',
  hideColumn: 'Hide column',
})
