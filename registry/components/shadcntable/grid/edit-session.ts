import type { Cell, RowData } from '@tanstack/react-table'
import { flushSync } from 'react-dom'

import type {
  EditingColumnMeta,
  EditingFeatures,
  EditingTable,
} from '../features/editing'
import {
  type CellChanges,
  type CellsChangeHandler,
  isSameValue,
} from '../lib/cell-changes'
import { type DataTableEditor, type ParsedDraft, checkDraft } from '../lib/editor'
import { narrowFeatures } from '../lib/features'
import { isGroupRow } from '../lib/rows'
import { getCellKind } from './cell-redraws'
import { type GridPlace, placeKey, samePlace } from './model'
import type { GridCore } from './primitive'

export type EditedCell = Cell<EditingFeatures, RowData> & { table: EditedTable }

export interface EditedTable extends EditingTable {
  options: { onCellsChange?: CellsChangeHandler }
  getCoreRowModel: () => {
    rowsById: Record<
      string,
      { getAllCellsByColumnId: () => Record<string, EditedCell | undefined> } | undefined
    >
  }
}

/** Where to go after a save. Focus that left the editor already stays where it is. */
export type Move = 'down' | 'up' | 'next' | 'previous' | 'stay'

/** An editor that is open. It lives here, so it survives when its cell isn't rendered. */
export interface Edit {
  place: GridPlace
  /** Several for a merged cell. */
  places: GridPlace[]
  editor: DataTableEditor
  initial: unknown
  draft: unknown
  error?: string
  /** Its element, once it is rendered. */
  element?: HTMLElement
  needsFocus: boolean
}

export function getEditor(cell: EditedCell): DataTableEditor | undefined {
  const { meta } = cell.column.columnDef as { meta?: EditingColumnMeta }
  return getCellKind(cell) === 'plain' ? meta?.editor : undefined
}

/** The cell with the data of now. A cell that was drawn keeps the data it had then. */
export const findCell = (table: EditedTable, { rowId, columnId }: GridPlace) =>
  table.getCoreRowModel().rowsById[rowId]?.getAllCellsByColumnId()[columnId]

export function canEditCell(cell: EditedCell | undefined) {
  if (!cell || isGroupRow(cell.row) || !cell.table.options.onCellsChange) return false
  const editor = getEditor(cell)
  return !!editor && editor.canEdit?.(cell.row.original) !== false
}

/** Focuses the field of an editor, with the caret at the end. A popup opens. */
function focusEditor(element: HTMLElement | undefined) {
  const field = element?.querySelector<HTMLElement>(
    'input, textarea, select, button, [tabindex]',
  )
  field?.focus()
  if (field?.matches('button[aria-expanded=false]')) field.click()
  if (field instanceof HTMLInputElement && field.type === 'text') {
    field.setSelectionRange(field.value.length, field.value.length)
  }
}

export type EditSession = ReturnType<typeof createEditSession>

/** Opens one editor at a time, checks what it holds, and saves it. */
export function createEditSession(core: GridCore) {
  let current: Edit | undefined
  const versions = new Map<string, number>()
  const listeners = new Map<string, () => void>()

  const notify = ({ rowId, columnId }: GridPlace) => {
    const key = placeKey(rowId, columnId)
    versions.set(key, (versions.get(key) ?? 0) + 1)
    listeners.get(key)?.()
  }
  const getCell = (place: GridPlace) =>
    findCell(narrowFeatures<EditedTable>(core.table()), place)
  const getChanges = (): CellChanges =>
    narrowFeatures<EditedTable>(core.table()).cellChanges

  /** The cells that get the value: all those a merged cell covers. */
  const placesOf = (place: GridPlace): GridPlace[] => {
    const model = core.model()
    const position = core.positionOf(place)
    const span = position && model.spanAt(position.row, position.col)
    if (span?.row === undefined) return [place]
    return Array.from({ length: span.rowSpan ?? 1 }, (_, index) => ({
      rowId: model.rowIdAt((span.row ?? 0) + index) ?? '',
      columnId: place.columnId,
    }))
  }

  /** The cell to go to, found before the save moves the rows. */
  const findTarget = (place: GridPlace, move: Move): GridPlace => {
    const model = core.model()
    const position = core.positionOf(place)
    if (!position || move === 'stay') return place
    const span = model.spanAt(position.row, position.col)
    const isForward = move === 'down' || move === 'next'
    const step = isForward ? 1 : -1
    let { row, col } = position
    if (isForward) {
      if (move === 'down') row += (span?.rowSpan ?? 1) - 1
      else col += (span?.span ?? 1) - 1
    }
    for (;;) {
      if (move === 'down' || move === 'up') row += step
      else {
        col += step
        if (col < 0 || col >= model.columnIds.length) {
          col = isForward ? 0 : model.columnIds.length - 1
          row += step
        }
      }
      if (row < model.headers.length || row >= model.totalRows) return place
      const next = model.placeAt(row, col)
      // Leaves out open panels, groups and the total.
      if (next && getCell(next) && !samePlace(next, place)) return next
    }
  }

  const close = (edit: Edit, target?: GridPlace) => {
    // First, so the field that loses focus doesn't save.
    current = undefined
    if (target && edit.element?.contains(document.activeElement)) {
      const position = core.positionOf(target)
      if (position) core.focus.focus(position)
    }
    notify(edit.place)
  }

  const save = (edit: Edit, move: Move) => {
    const cell = getCell(edit.place)
    if (current !== edit) return
    if (!cell) {
      close(edit)
      return
    }
    const { draft, editor, place, places } = edit
    const finish = (result: ParsedDraft) => {
      // Someone typed on, or canceled, while the schema was busy.
      if (current !== edit || edit.draft !== draft) return
      if ('error' in result) {
        edit.error = result.error
        notify(place)
        return
      }
      close(edit, findTarget(place, move))
      const { value } = result
      void getChanges().change(places.map((one) => ({ ...one, value })))
    }
    if (isSameValue(draft, edit.initial)) {
      close(edit, findTarget(place, move))
      return
    }
    // A schema that throws has no message of its own.
    const failed: ParsedDraft = { error: 'checkFailed' }
    try {
      const result = checkDraft(editor, draft, cell.getValue())
      if ('then' in result) void result.then(finish, () => finish(failed))
      else finish(result)
    } catch {
      finish(failed)
    }
  }

  /** Closes an editor for another one. Not when its value is wrong: that comes first. */
  const leave = (edit: Edit) => {
    save(edit, 'stay')
    if (current !== edit) return true
    if (edit.element?.isConnected) {
      focusEditor(edit.element)
      return false
    }
    const position = core.positionOf(edit.place)
    if (position) {
      // It is scrolled out of view.
      edit.needsFocus = true
      core.focus.focus(position)
      return false
    }
    close(edit)
    return true
  }

  const open = (place: GridPlace, draft?: { value: unknown }): Edit | undefined => {
    const cell = getCell(place)
    const editor = cell && getEditor(cell)
    const places = placesOf(place)
    if (!editor || !places.every((one) => canEditCell(getCell(one)))) return undefined
    if (current && !leave(current)) return undefined
    getChanges().clearFailures()
    const initial = editor.toDraft(cell.getValue())
    current = {
      place,
      places,
      editor,
      initial,
      draft: draft ? draft.value : initial,
      needsFocus: true,
    }
    return current
  }

  return {
    getChanges,
    /** The open editor of a cell. */
    get: (place: GridPlace) =>
      current && samePlace(current.place, place) ? current : undefined,
    versionOf: ({ rowId, columnId }: GridPlace) =>
      versions.get(placeKey(rowId, columnId)) ?? 0,
    subscribe({ rowId, columnId }: GridPlace, listener: () => void) {
      const key = placeKey(rowId, columnId)
      listeners.set(key, listener)
      return () => {
        if (listeners.get(key) === listener) listeners.delete(key)
      }
    },

    /** Hands over the element of an editor, when it renders. */
    attach(edit: Edit, element: HTMLElement) {
      edit.element = element
      if (edit.needsFocus) {
        edit.needsFocus = false
        focusEditor(element)
      }
      return () => {
        if (edit.element === element) edit.element = undefined
      }
    },
    /** Opens the editor of a cell and moves focus to it. Typing starts from an empty one. */
    start(place: GridPlace, isTyping = false) {
      const cell = getCell(place)
      const editor = cell && getEditor(cell)
      if (!editor || editor.isAlwaysOpen) return false
      if (isTyping && editor.emptyDraft === undefined) return false
      const isOpen = !!open(place, isTyping ? { value: editor.emptyDraft } : undefined)
      // The browser puts the pressed key into the field that has focus after this.
      if (isOpen) flushSync(() => notify(place))
      return isOpen || !!current
    },
    /** Saves the value of an editor that is always open. */
    set(place: GridPlace, draft: unknown) {
      const edit = this.get(place) ?? open(place)
      if (!edit) return
      Object.assign(edit, { draft, error: undefined, needsFocus: false })
      notify(place)
      save(edit, 'stay')
    },
    change(edit: Edit, draft: unknown) {
      if (current !== edit) return
      edit.draft = draft
      edit.error = undefined
      notify(edit.place)
    },
    save,
    cancel(edit: Edit) {
      if (current === edit) close(edit, edit.place)
    },
  }
}
