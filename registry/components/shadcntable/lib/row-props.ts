import type { RowData, TableFeatures } from '@tanstack/react-table'
import { type KeyboardEvent, type MouseEvent, createContext } from 'react'

import { isGroupRow, isRowSelected } from './rows'
import type { DataTableRow } from './types'

/** Whether rows have a menu, so that people who use a keyboard have to reach them. */
export const RowMenuContext = createContext(false)

// Clicks on these elements inside a row never trigger `onRowClick`. Popups render
// inside the row they belong to, so a click anywhere in an open menu lands here too.
const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, dialog, [popover], [role="checkbox"], [role="menuitem"], [role="option"]'

/** The props of the element of a row, in `DataTable` and in `DataTableCards`. */
export function getRowProps<TFeatures extends TableFeatures, TData extends RowData>(
  row: DataTableRow<TFeatures, TData>,
  onRowClick: ((row: DataTableRow<TFeatures, TData>) => void) | undefined,
  hasMenu: boolean,
) {
  // A group isn't a row of the data. Its button opens it.
  const isClickable = onRowClick !== undefined && !isGroupRow(row)
  return {
    'data-row-id': row.id,
    'data-state': isRowSelected(row) ? 'selected' : undefined,
    tabIndex: isClickable || hasMenu ? 0 : undefined,
    ...(isClickable && {
      onClick: (event: MouseEvent<HTMLElement>) => {
        const interactive = (event.target as HTMLElement).closest(INTERACTIVE_SELECTOR)
        if (interactive && event.currentTarget.contains(interactive)) return
        onRowClick(row)
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onRowClick(row)
        }
      },
    }),
  }
}
