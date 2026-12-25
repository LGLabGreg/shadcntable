import { closestIn } from '../lib/row-props'

// Buttons, checkboxes and fields inside cells. They leave the Tab order, so the
// grid keeps one Tab stop, and are reached from their cell.

const CONTROL = 'data-grid-control'
// A message or a loading row has the role of a cell too, but isn't one of these.
const CELL = '[data-slot=data-grid-cell]'
const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]'
// Popups render inside the cell that opens them. What they hold isn't the cell's.
const POPUP = '[popover], dialog'
/**
 * A press here is for the control, not for the cell or the row. A popup renders
 * inside the cell it belongs to, so a click anywhere in an open menu counts too.
 */
export const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, dialog, [popover], [role="checkbox"], [role="menuitem"], [role="option"]'
// Controls that use the arrow keys themselves.
const TAKES_ARROWS =
  '[data-slot=data-table-reorder-handle], select, textarea, [contenteditable], input:not([type=checkbox], [type=button], [type=submit], [type=reset]), [aria-expanded=true]:not([data-expand-row]), [role=combobox], [role=slider], [role=separator], [role=spinbutton], [role=radio], [role=tab], [role=textbox], [role=searchbox]'
const PRESSABLE =
  'button, summary, input[type=checkbox], input[type=button], input[type=submit], [role=button], [role=checkbox], [role=switch]'

/**
 * Takes the controls in the grid out of the Tab order, now and whenever one is
 * added, until the returned function runs.
 */
export function removeControlsFromTabOrder(grid: HTMLElement) {
  const remove = (element: Element) => {
    if (!(element instanceof HTMLElement) || element.tabIndex < 0) return
    const cell = element.closest('[role=gridcell], [role=columnheader]')
    if (!cell?.matches(CELL) || cell === element) return
    if (closestIn(cell, element, POPUP)) return
    element.setAttribute(CONTROL, '')
    element.tabIndex = -1
  }
  const scan = (element: Element) => {
    if (element.matches(FOCUSABLE)) remove(element)
    element.querySelectorAll(FOCUSABLE).forEach(remove)
  }

  scan(grid)
  const observer = new MutationObserver((records) => {
    for (const { type, target, addedNodes } of records) {
      if (type === 'attributes') {
        if (target instanceof Element && target.matches(FOCUSABLE)) remove(target)
      } else {
        addedNodes.forEach((node) => node instanceof Element && scan(node))
      }
    }
  })
  observer.observe(grid, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['tabindex'],
  })
  return () => observer.disconnect()
}

/** The controls in a cell that can take focus, without those in its popups. */
export function getCellControls(cell: HTMLElement) {
  return [...cell.querySelectorAll<HTMLElement>(`[${CONTROL}]`)].filter(
    (control) => !control.matches(':disabled') && !closestIn(cell, control, POPUP),
  )
}

/** Presses a control. Shift on a checkbox selects a run of rows. */
export function press(control: HTMLElement, { shiftKey }: KeyboardEvent) {
  control.focus()
  control.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey }),
  )
}

export function takesArrowKeys(control: HTMLElement) {
  return control.matches(TAKES_ARROWS)
}

/** Whether Enter or Space on the cell should press its only control. */
export function isPressedBy(control: HTMLElement, key: string) {
  return control.matches(PRESSABLE) || (key === 'Enter' && control.matches('a[href]'))
}
