import { columnOrderingFeature } from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/** Moving columns. */
export const columnOrder = { columnOrderingFeature }

export const columnOrderLocale = createLocaleSection('columnOrder', {
  moveColumn: (title: string) => `Move ${title}`,
  movePrevious: 'Move toward start',
  moveNext: 'Move toward end',
  moved: (title: string, position: number, count: number) =>
    `${title} moved to position ${position} of ${count}`,
})
