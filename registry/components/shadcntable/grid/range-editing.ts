import { announce, isRTL, matchesShortcut } from '@ui-sdk/core'

import type { RangeEditingFeatures } from '../features/range-editing'
import { narrowFeatures } from '../lib/features'
import { closestIn } from '../lib/row-props'
import { INTERACTIVE_SELECTOR } from './cell-controls'
import { cellEditingExtension } from './cell-editing'
import { dragOverCells, isForGrid } from './cell-events'
import { FILL_HANDLE_SIZE, isFillCorner } from './cell-marks'
import { cellSelectionExtension } from './cell-selection'
import {
  type SelectionCell,
  type SelectionTable,
  getCopiedText,
  isCopiedCells,
  toClipboard,
} from './copy-cells'
import {
  type CellBlock,
  type EditResult,
  clearCells,
  fillCells,
  blockOf,
  fillSelection,
  getBlocks,
  pasteCells,
} from './edit-cells'
import type { EditedTable } from './edit-session'
import type { GridPlace } from './model'
import {
  type GridCore,
  type GridExtension,
  type GridPrimitive,
  createGridPrimitive,
} from './primitive'

type Outcome = 'cellsPasted' | 'cellsCut' | 'cellsCleared' | 'cellsFilled'

/**
 * Pastes, cuts, clears and fills cells. Pass it to `createGridPrimitive` before
 * `cellSelectionExtension` and `cellEditingExtension`, which it needs.
 */
export const rangeEditingExtension: GridExtension = { setup }

function setup(core: GridCore): ReturnType<GridExtension['setup']> {
  let stopDrag: (() => void) | undefined
  core.context.onDestroy(() => stopDrag?.())

  const table = () => narrowFeatures<SelectionTable>(core.table())
  const getCell = ({ rowId, columnId }: GridPlace): SelectionCell | undefined =>
    table().getPrePaginatedRowModel().rowsById[rowId]?.getAllCellsByColumnId()[columnId]
  const getActiveCell = () => {
    const active = core.getActive()
    const cell = active && getCell(active)
    return cell?.getCanSelect() ? cell : undefined
  }

  const say = async (name: Outcome, result: Promise<EditResult>) => {
    const { done, not } = await result
    if (done + not > 0) announce(core.locale()[name](done, not))
  }

  /** The block from the far corner of `source` to a cell, along one side only. */
  const stretch = (source: CellBlock, place: GridPlace): CellBlock => {
    const row = getCell(place)?.row.getDisplayIndex() ?? source.minRowIndex
    const column = table().getCellSelectionColumnIndexes()[place.columnId]
    const rows = Math.max(source.minRowIndex - row, row - source.maxRowIndex)
    const columns = Math.max(
      source.minColumnIndex - column,
      column - source.maxColumnIndex,
    )
    if (rows <= 0 && columns <= 0) return source
    return rows >= columns
      ? {
          ...source,
          minRowIndex: Math.min(source.minRowIndex, row),
          maxRowIndex: Math.max(source.maxRowIndex, row),
        }
      : {
          ...source,
          minColumnIndex: Math.min(source.minColumnIndex, column),
          maxColumnIndex: Math.max(source.maxColumnIndex, column),
        }
  }

  const select = (block: CellBlock) => {
    const rows = table().getRowsInDisplayOrder()
    const indexes = Object.entries(table().getCellSelectionColumnIndexes())
    const columnIdAt = (at: number) =>
      indexes.find(([, index]) => index === at)?.[0] ?? ''
    table().setCellSelection([
      {
        anchorRowId: rows[block.minRowIndex].id,
        anchorColumnId: columnIdAt(block.minColumnIndex),
        focusRowId: rows[block.maxRowIndex].id,
        focusColumnId: columnIdAt(block.maxColumnIndex),
      },
    ])
  }

  const isOnHandle = (event: PointerEvent, element: HTMLElement) => {
    const box = element.getBoundingClientRect()
    const side = isRTL(element) ? event.clientX - box.left : box.right - event.clientX
    return side <= FILL_HANDLE_SIZE && box.bottom - event.clientY <= FILL_HANDLE_SIZE
  }

  return {
    onPointerDown(event, place, element) {
      const cell = getCell(place)
      if (event.button !== 0 || event.pointerType === 'touch' || !cell) return
      if (event.shiftKey || event.ctrlKey || event.metaKey) return
      if (closestIn(element, event.target, INTERACTIVE_SELECTOR)) return
      const isAlone = element === document.activeElement && !cell.getIsSelected()
      if (!cell.getCanSelect() || !(isAlone || isFillCorner(cell))) return
      if (!isOnHandle(event, element)) return
      const source = isAlone ? blockOf(table(), cell) : getBlocks(table())[0]
      // The press isn't the start of a selection.
      event.preventDefault()
      const before = table().store.get().cellSelection
      let target = source
      stopDrag?.()
      stopDrag = dragOverCells(core, event, place, {
        canEnter: (next) => !!getCell(next)?.getCanSelect(),
        onEnter(next) {
          target = stretch(source, next)
          select(target)
        },
        onEnd(isCanceled) {
          if (isCanceled) table().setCellSelection(before)
          else if (target !== source) {
            void say('cellsFilled', fillCells(table(), source, target))
          }
        },
      })
    },

    onKeyDown(event) {
      const { key } = event
      if (key === 'Escape') narrowFeatures<EditedTable>(table()).cellChanges.reject([])
      const active = getActiveCell()
      if (getBlocks(table(), active).length === 0) return false
      const isModified = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey
      if ((key === 'Delete' || key === 'Backspace') && !isModified) {
        event.preventDefault()
        void say('cellsCleared', clearCells(table(), active))
        return true
      }
      const isDown = matchesShortcut(event, 'mod+d')
      if (!isDown && !matchesShortcut(event, 'mod+r')) return false
      // In one cell there is nothing to fill, and the browser still reloads the page.
      const hasSeveral = getBlocks(table()).some(
        (block) =>
          block.maxRowIndex > block.minRowIndex ||
          block.maxColumnIndex > block.minColumnIndex,
      )
      if (!hasSeveral) return false
      event.preventDefault()
      void say('cellsFilled', fillSelection(table(), isDown ? 'down' : 'right'))
      return true
    },

    bindRoot(root) {
      const cut = (event: ClipboardEvent) => {
        if (!event.clipboardData || !isForGrid(event, root)) return
        const active = getActiveCell()
        const { count, text } = getCopiedText(table(), active)
        if (count === 0) return
        event.preventDefault()
        for (const [type, data] of Object.entries(toClipboard(text))) {
          event.clipboardData.setData(type, data)
        }
        void say('cellsCut', clearCells(table(), active))
      }
      const paste = (event: ClipboardEvent) => {
        const text = event.clipboardData?.getData('text/plain') ?? ''
        const isPlain = isCopiedCells(event.clipboardData?.getData('text/html') ?? '')
        const active = getActiveCell()
        if (getBlocks(table(), active).length === 0) return
        // An empty cell that a grid copied has no text either.
        if ((!text && !isPlain) || !isForGrid(event, root)) return
        event.preventDefault()
        void say('cellsPasted', pasteCells(table(), text, { active, isPlain }))
      }
      document.addEventListener('cut', cut)
      document.addEventListener('paste', paste)
      return () => {
        document.removeEventListener('cut', cut)
        document.removeEventListener('paste', paste)
      }
    },
  }
}

/** The `grid` of a `DataGrid` whose cells can be edited like those of a spreadsheet. */
export const rangeEditingGrid: GridPrimitive<RangeEditingFeatures> = createGridPrimitive(
  rangeEditingExtension,
  cellSelectionExtension,
  cellEditingExtension,
)
