import { createExpandedRowModel, rowExpandingFeature } from '@tanstack/react-table'

import { createLocaleSection } from '../lib/locale'

/** Rows that open: a detail panel, or the rows inside a row. */
export const expanding = {
  rowExpandingFeature,
  expandedRowModel: createExpandedRowModel(),
}

export const expandingLocale = createLocaleSection('expanding', {
  /** The button of a row. A screen reader adds "expanded" or "collapsed". */
  expandRow: 'Expand row',
  expandAll: 'Expand all rows',
  collapseAll: 'Collapse all rows',
})
