'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { bindHold } from '@ui-sdk/core'
import { createMenuController } from '@ui-sdk/react/menu'
import { type ReactNode, useEffect, useRef, useState } from 'react'

import { ContextMenu, ContextMenuContent } from '@/components/ui/context-menu'

import { contextMenuLocale } from './features/context-menu'
import { getHeaderRows } from './lib/columns'
import { useLocale } from './lib/locale'
import { RowMenuContext, closestIn } from './lib/row-props'
import type { DataTableColumn, DataTableInstance, DataTableRow } from './lib/types'

// These have a menu of the browser that people need, such as for spelling and paste.
const OWN_MENU =
  'input, textarea, [contenteditable]:not([contenteditable=false]), [popover], [data-detail], [data-slot=data-table-detail]'
// A long press on these is a press of the control, or the start of a drag.
const CONTROL = 'a, button, [role=checkbox], [role=separator]'

export interface ContextMenuTarget<
  TFeatures extends TableFeatures,
  TData extends RowData,
> {
  row: DataTableRow<TFeatures, TData>
  /** The column of the cell. A row that has focus itself has none, and neither has a card. */
  column: DataTableColumn<TFeatures, TData> | undefined
}

interface DataTableContextMenuProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> {
  table: DataTableInstance<TFeatures, TData>
  /** The items of the menu. Return `null` to leave the browser's own menu. */
  renderItems: (target: ContextMenuTarget<TFeatures, TData>) => ReactNode
  /** The `DataTable` or `DataGrid`. */
  children: ReactNode
}

/**
 * A menu for the row or cell below the pointer, or the one with focus. It opens
 * with a right click, a long press, Shift+F10 and the Menu key.
 */
export function DataTableContextMenu<
  TFeatures extends TableFeatures,
  TData extends RowData,
>({ table, renderItems, children }: DataTableContextMenuProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(contextMenuLocale)
  const [menu] = useState(() =>
    createMenuController<ContextMenuTarget<TFeatures, TData>>(),
  )
  const area = useRef<HTMLDivElement>(null)
  const focusBack = useRef<() => HTMLElement | null>(() => null)

  /** Opens the menu, or returns `false` when there is nothing to show. */
  const open = (
    event: MouseEvent | PointerEvent,
    isKeyboard: boolean,
    isTest = false,
  ) => {
    const element = event.target
    if (!area.current || !(element instanceof Element)) return false
    if (closestIn(area.current, element, OWN_MENU)) return false
    const rowElement = element.closest<HTMLElement>('[data-row-id]')
    const id = rowElement?.dataset.rowId
    if (!rowElement || id === undefined) return false

    const cell = [...rowElement.children].find((child) => child.contains(element))
    const index = Number(cell?.getAttribute('aria-colindex')) - 1
    const target = {
      row: table.getRow(id, true),
      column: getHeaderRows(table).at(-1)?.cells[index]?.header.column,
    }
    const content = renderItems(target)
    if (content == null || content === false) return false
    if (isTest) return true

    const { activeElement } = document
    const focused =
      activeElement instanceof HTMLElement && rowElement.contains(activeElement)
        ? activeElement
        : (element.closest<HTMLElement>('[tabindex]') ?? rowElement)
    const place = [...rowElement.children].indexOf(cell ?? focused)
    focusBack.current = () => {
      if (focused.isConnected) return focused
      // An item can move the row, such as one that pins it. Then it is a new element.
      const row = area.current?.querySelector<HTMLElement>(
        `[data-row-id="${CSS.escape(id)}"]`,
      )
      const next = row && row.tabIndex < 0 ? row.children[place] : row
      return next instanceof HTMLElement ? next : null
    }
    void menu.open({
      payload: target,
      anchor: isKeyboard ? element : { x: event.clientX, y: event.clientY },
      focus: isKeyboard ? 'first' : 'popup',
    })
    return true
  }

  // iOS has no event for a long press.
  const latest = useRef(open)
  useEffect(() => {
    latest.current = open
  })
  useEffect(() => {
    if (!area.current) return undefined
    return bindHold(area.current, {
      keys: [],
      onPress: ({ input, event }) =>
        input === 'touch' &&
        event instanceof PointerEvent &&
        !(event.target as Element).closest(CONTROL) &&
        latest.current(event, false, true),
      onHold: ({ event }) => {
        if (event instanceof PointerEvent) latest.current(event, false)
      },
    })
  }, [])

  return (
    <RowMenuContext value>
      <div
        ref={area}
        data-slot='data-table-context-menu'
        className='contents'
        onContextMenu={({ nativeEvent }) => {
          if (nativeEvent.defaultPrevented) return
          const { button, ctrlKey } = nativeEvent
          const pointer = (nativeEvent as PointerEvent).pointerType
          // A Mac opens menus with Control and a click.
          const isKeyboard =
            button !== 2 && !ctrlKey && pointer !== 'touch' && pointer !== 'pen'
          if (open(nativeEvent, isKeyboard)) nativeEvent.preventDefault()
        }}
      >
        {children}
      </div>
      <ContextMenu controller={menu}>
        <ContextMenuContent
          aria-label={locale.actions}
          finalFocus={() => focusBack.current()}
          className='pointer-coarse:**:[[role^=menuitem]]:py-2.5'
        >
          {() => {
            const target = menu.getPayload()
            return target && renderItems(target)
          }}
        </ContextMenuContent>
      </ContextMenu>
    </RowMenuContext>
  )
}
