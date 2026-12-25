import { createLocaleSection, inEnglish } from '../lib/locale'

export const rowOrderLocale = createLocaleSection('rowOrder', {
  moveRow: 'Move row',
  moveUp: 'Move up',
  moveDown: 'Move down',
  moved: (position: number, count: number) =>
    `Row moved to position ${inEnglish(position)} of ${inEnglish(count)}`,
})
