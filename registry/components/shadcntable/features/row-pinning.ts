import { rowPinningFeature } from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/** Pinning rows to the top or bottom. */
export const rowPinning = { rowPinningFeature }

export const rowPinningLocale = createLocaleSection('rowPinning', {
  pinTop: 'Pin to top',
  pinBottom: 'Pin to bottom',
  unpin: 'Unpin',
  pinnedTop: 'Row pinned to the top',
  pinnedBottom: 'Row pinned to the bottom',
  unpinned: 'Row unpinned',
})
