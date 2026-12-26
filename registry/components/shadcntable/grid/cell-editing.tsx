'use client'

import { flexRender } from '@tanstack/react-table'
import { announce, matchesShortcut } from '@ui-sdk/core'
import {
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react'

import type { EditingFeatures } from '../features/editing'
import type { CellChange, CellChanges } from '../lib/cell-changes'
import { type DataTableEditor, editorErrorsLocale } from '../lib/editor'
import { getColumnTitle, narrowFeatures } from '../lib/features'
import { useLocale } from '../lib/locale'
import { closestIn } from '../lib/row-props'
import { INTERACTIVE_SELECTOR } from './cell-controls'
import { CellMessage } from './cell-message'
import {
  type Edit,
  type EditSession,
  type EditedCell,
  canEditCell,
  createEditSession,
  findCell,
  getEditor,
} from './edit-session'
import { gridLocale } from './locale'
import {
  type GridCore,
  type GridExtension,
  type GridPrimitive,
  createGridPrimitive,
} from './primitive'

// Undo in these is the browser's.
const UNDOES_ITSELF = 'input, textarea, select, [contenteditable], [popover], dialog'

/**
 * Edits the cells of columns with a `meta.editor`, and undoes the changes.
 * Pass it to `createGridPrimitive` next to other extensions.
 */
export const cellEditingExtension: GridExtension = { setup }

function setup(core: GridCore): ReturnType<GridExtension['setup']> {
  const session = createEditSession(core)
  let watched: CellChanges | undefined
  let stopWatching: (() => void) | undefined
  core.context.onDestroy(() => stopWatching?.())

  /** Says it when a save fails, also of a cell that isn't in view. */
  const watch = (changes: CellChanges) => {
    if (changes === watched) return
    stopWatching?.()
    watched = changes
    stopWatching = changes.subscribeToFailures(() => {
      const { changesKept, saveFailed } = core.locale()
      announce(changes.isCollecting() ? changesKept : saveFailed, {
        priority: 'assertive',
      })
    })
  }

  const goTo = ([first]: CellChange[]) => {
    const position = core.positionOf(first)
    if (position) core.focus.focus(position)
  }

  return {
    // Checked again when the cell gets focus, which is when it is read out.
    attrs(_state, place) {
      const cell = findCell(narrowFeatures<EditedCell['table']>(core.table()), place)
      return cell && !canEditCell(cell) ? { 'aria-readonly': 'true' } : {}
    },

    renderCell(instance) {
      const cell = narrowFeatures<EditedCell>(instance)
      const editor = getEditor(cell)
      return (
        editor && (
          <EditableCell cell={cell} editor={editor} session={session} watch={watch} />
        )
      )
    },

    onKeyDown(event, place) {
      const { key } = event
      const isModified = event.ctrlKey || event.metaKey || event.altKey
      if (key === 'Escape') session.getChanges().clearFailures()
      if ((key === 'Enter' || key === 'F2') && !isModified && !event.shiftKey) {
        if (!session.start(place)) return false
        event.preventDefault()
        return true
      }
      // A key that starts an input method has no character yet.
      const isComposing = event.keyCode === 229 || key === 'Dead'
      // AltGr types characters, and Windows says that Control and Alt are down.
      const isTyped = /^.$/u.test(key) && key !== ' '
      const isCharacter = isTyped && (!isModified || event.getModifierState('AltGraph'))
      if (isComposing || isCharacter) {
        const isHandled = session.start(place, true)
        // A wrong value in another cell comes first. This key isn't for that one.
        if (isHandled && !session.get(place)) event.preventDefault()
        return isHandled
      }
      if (key === ' ' && !isModified && !event.shiftKey && session.start(place)) {
        event.preventDefault()
        return true
      }
      return false
    },

    bindRoot(root) {
      let wasActive = false
      const placeOf = (target: EventTarget | null) => {
        if (!(target instanceof Element)) return null
        const cell = target.closest('[role=gridcell]')
        const position = cell && core.focus.placeOf(cell)
        return position && core.model().placeAt(position.row, position.col)
      }
      const pointerDown = (event: PointerEvent) => {
        const cell = (event.target as Element).closest('[role=gridcell]')
        // A finger has no double click. It taps the cell it is on.
        wasActive = event.pointerType === 'touch' && cell === document.activeElement
        session.getChanges().clearFailures()
      }
      const click = (event: MouseEvent) => {
        if (event.detail !== 2 && !(wasActive && event.detail === 1)) return
        if (event.ctrlKey || event.metaKey || event.shiftKey) return
        if (closestIn(root, event.target, INTERACTIVE_SELECTOR)) return
        const place = placeOf(event.target)
        if (place) session.start(place)
      }
      const undo = (event: KeyboardEvent) => {
        const isRedo = matchesShortcut(event, 'mod+shift+z ctrl+y')
        if (event.defaultPrevented) return
        if (!isRedo && !matchesShortcut(event, 'mod+z')) return
        if (closestIn(root, event.target, UNDOES_ITSELF)) return
        const changes = session.getChanges()
        const step = isRedo ? changes.redo() : changes.undo()
        event.preventDefault()
        if (!step) return
        goTo(step)
        const { cellsRedone, cellsUndone } = core.locale()
        announce((isRedo ? cellsRedone : cellsUndone)(step.length))
      }
      root.addEventListener('pointerdown', pointerDown)
      root.addEventListener('click', click)
      root.addEventListener('keydown', undo)
      return () => {
        root.removeEventListener('pointerdown', pointerDown)
        root.removeEventListener('click', click)
        root.removeEventListener('keydown', undo)
      }
    },
  }
}

interface EditableCellProps {
  cell: EditedCell
  editor: DataTableEditor
  session: EditSession
  watch: (changes: CellChanges) => void
}

/** Redraws on its own, so an edit draws no other cell. */
function EditableCell({ cell: drawn, editor, session, watch }: EditableCellProps) {
  'use no memo'
  const { cellChanges } = drawn.table
  const rowId = drawn.row.id
  const columnId = drawn.column.id
  const subscribe = useCallback(
    (listener: () => void) => {
      watch(cellChanges)
      const place = { rowId, columnId }
      const stops = [
        session.subscribe(place, listener),
        cellChanges.subscribeToCell(rowId, columnId, listener),
      ]
      return () => stops.forEach((stop) => stop())
    },
    [cellChanges, session, watch, rowId, columnId],
  )
  const getSnapshot = () =>
    `${session.versionOf({ rowId, columnId })} ${cellChanges.versionOf(rowId, columnId)}`
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const { changedByAgent, notSaved, saveFailed } = useLocale(gridLocale)
  const errors: Record<string, string> = useLocale(editorErrorsLocale)
  const rejection = cellChanges.rejectionOf(rowId, columnId)
  const edit = session.get({ rowId, columnId })
  // The grid draws a cell again when its value changes. A saved value that comes
  // in with the data is the one it showed already, so the cell can be of old data.
  const latest = findCell(drawn.table, { rowId, columnId })
  const cell = latest && latest.row.original !== drawn.row.original ? latest : drawn

  return (
    <>
      {edit || editor.isAlwaysOpen ? (
        <CellEditor cell={cell} editor={editor} edit={edit} session={session} />
      ) : (
        flexRender(cell.column.columnDef.cell, cell.getContext())
      )}
      {!edit && cellChanges.hasFailed(rowId, columnId) && (
        <CellMessage side='top'>{saveFailed}</CellMessage>
      )}
      {!edit && rejection !== undefined && (
        <CellMessage side='top' isQuiet>
          {errors[rejection] ?? rejection}
        </CellMessage>
      )}
      {!edit && cellChanges.isHighlighted(rowId, columnId) && (
        <span
          data-slot='data-grid-agent-change'
          className='pointer-events-none absolute inset-0 border-2 border-primary/50 bg-primary/10'
        >
          <span className='sr-only'>{changedByAgent}</span>
        </span>
      )}
      {cellChanges.isUnsaved(rowId, columnId) && (
        <span
          data-slot='data-grid-unsaved'
          className='absolute start-0 top-0 border-e-6 border-t-6 border-e-transparent border-t-primary'
        >
          <span className='sr-only'>{notSaved}</span>
        </span>
      )}
    </>
  )
}

interface CellEditorProps {
  cell: EditedCell
  editor: DataTableEditor
  /** Unset for an editor that is always open and shows the value. */
  edit: Edit | undefined
  session: EditSession
}

function CellEditor({ cell, editor, edit, session }: CellEditorProps) {
  'use no memo'
  const ref = useRef<HTMLDivElement>(null)
  const messageId = useId()
  const errors: Record<string, string> = useLocale(editorErrorsLocale)
  const { component: Component, isAlwaysOpen, ...options } = editor
  const place = { rowId: cell.row.id, columnId: cell.column.id }
  const error = edit?.error

  useLayoutEffect(() => {
    const element = ref.current
    return edit && element ? session.attach(edit, element) : undefined
  }, [edit, session])

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (!edit) return
    const { key, shiftKey, nativeEvent } = event
    // The arrow keys leave a checkbox. In a field they would leave it too, or
    // start another edit.
    if (isAlwaysOpen && key !== 'Escape') return
    event.stopPropagation()
    const target = event.target as Element
    if (event.defaultPrevented) return
    if (closestIn(event.currentTarget, target, '[popover]')) return
    // It opens the popup.
    if (key === 'Enter' && target.closest('button')) return
    // This Enter picks a word of an input method.
    if (nativeEvent.isComposing || nativeEvent.keyCode === 229) return
    if (key === 'Escape') session.cancel(edit)
    else if (key === 'Enter') session.save(edit, shiftKey ? 'up' : 'down')
    else if (key === 'Tab') session.save(edit, shiftKey ? 'previous' : 'next')
    else return
    event.preventDefault()
  }

  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    if (!edit || event.currentTarget.contains(event.relatedTarget)) return
    // The whole window lost focus, or an open popup has it.
    if (document.activeElement === event.target) return
    if (event.currentTarget.querySelector('[aria-expanded=true]')) return
    session.save(edit, 'stay')
  }

  return (
    <div
      ref={ref}
      role='presentation'
      data-cell-editor=''
      className={isAlwaysOpen ? undefined : '-mx-2 h-full select-text'}
      // Selects text, not cells.
      onPointerDown={isAlwaysOpen ? undefined : (event) => event.stopPropagation()}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    >
      <Component
        {...options}
        draft={edit ? edit.draft : editor.toDraft(cell.getValue())}
        onDraftChange={(draft) => edit && session.change(edit, draft)}
        onSave={(draft) => {
          if (isAlwaysOpen) session.set(place, draft)
          else if (edit) {
            session.change(edit, draft)
            session.save(edit, 'stay')
          }
        }}
        onClose={() => {
          if (edit && edit.draft === edit.initial) session.cancel(edit)
        }}
        field={{
          'aria-label': getColumnTitle(cell.column),
          'aria-invalid': error === undefined ? undefined : true,
          'aria-describedby': error === undefined ? undefined : messageId,
          disabled: canEditCell(cell) ? undefined : true,
        }}
      />
      {error !== undefined && (
        <CellMessage id={messageId} side='bottom' isAlert>
          {errors[error] ?? error}
        </CellMessage>
      )}
    </div>
  )
}

/** The `grid` of a `DataGrid` whose cells can be edited. */
export const cellEditingGrid: GridPrimitive<EditingFeatures> =
  createGridPrimitive(cellEditingExtension)
