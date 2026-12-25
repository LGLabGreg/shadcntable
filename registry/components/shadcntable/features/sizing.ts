import { columnResizingFeature, columnSizingFeature } from '@tanstack/react-table'

import { createLocaleSection, inEnglish } from '../lib/locale'

/** Column widths. `enableResizing: false` on a column takes its handle away. */
export const sizing = { columnSizingFeature, columnResizingFeature }

export const sizingLocale = createLocaleSection('sizing', {
  resizeColumn: (title: string) => `Resize ${title}`,
  width: (pixels: number) => `${inEnglish(pixels)} pixels`,
})
