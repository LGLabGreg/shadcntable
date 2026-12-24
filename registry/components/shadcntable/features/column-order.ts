import { columnOrderingFeature } from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/** Moving columns. */
export const columnOrder = { columnOrderingFeature }

export const columnOrderLocale = createLocaleSection('columnOrder', {
  moveColumn: (title: string) => `Move ${title}`,
  movePrevious: 'Move left',
  moveNext: 'Move right',
  moved: (title: string, position: number, count: number) =>
    `${title} moved to position ${position} of ${count}`,
})
