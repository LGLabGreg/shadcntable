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

/**
 * The closest match that is inside `container`. A table can be in a dialog itself, and
 * UI SDK makes the content of a dialog a `[popover]` too.
 */
export function closestIn(
  container: Element,
  target: EventTarget | null,
  selector: string,
) {
  const found = target instanceof Element ? target.closest(selector) : null
  return found && container.contains(found) ? found : null
}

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
        if (closestIn(event.currentTarget, event.target, INTERACTIVE_SELECTOR)) return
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
