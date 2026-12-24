import { columnPinningFeature, columnSizingFeature } from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/** Pinning columns to either side. A pinned column is placed by the widths before it. */
export const pinning = { columnPinningFeature, columnSizingFeature }

export const pinningLocale = createLocaleSection('pinning', {
  pinStart: 'Pin left',
  pinEnd: 'Pin right',
  unpin: 'Unpin',
})
