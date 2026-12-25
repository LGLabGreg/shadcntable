import { type GridCell, announce, bindDrag, isRTL } from '@ui-sdk/core'

import { narrowFeatures } from '../lib/features'
import { INTERACTIVE_SELECTOR } from './cell-controls'
import { cellOf, dragOverCells, isForGrid } from './cell-events'
import {
  type SelectionCell,
  type SelectionFeatures,
  type SelectionTable,
  getCopiedText,
  toClipboard,
} from './copy-cells'
import { type GridPlace, samePlace } from './model'
import {
  type GridCore,
  type GridExtension,
  type GridPrimitive,
  createGridPrimitive,
} from './primitive'

type Range = ReturnType<SelectionTable['store']['get']>['cellSelection'][number]

// Long enough that holding a key is announced once, at the end.
const DELAY = 300

const ARROWS: Record<string, GridCell> = {
  ArrowUp: { row: -1, col: 0 },
  ArrowDown: { row: 1, col: 0 },
  ArrowLeft: { row: 0, col: -1 },
  ArrowRight: { row: 0, col: 1 },
}
const MOVES = [...Object.keys(ARROWS), 'Home', 'End', 'PageUp', 'PageDown']

// Control and a click open the context menu there.
const isMac = () => /Mac/.test(navigator.platform)

/**
 * Selects cells by drag and with the keyboard, and copies them. The ranges are in
 * the table's `cellSelection` state, by row and column id.
 */
export const cellSelectionExtension: GridExtension = { setup }

function setup(core: GridCore): ReturnType<GridExtension['setup']> {
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopDrag: (() => void) | undefined
  core.context.onDestroy(() => {
    clearTimeout(timer)
    stopDrag?.()
  })

  const table = () => narrowFeatures<SelectionTable>(core.table())
  const getRanges = () => table().store.get().cellSelection
  const setRanges = (ranges: Range[]) => {
    if (ranges.length > 0 || getRanges().length > 0) table().setCellSelection(ranges)
  }
  const getCell = ({ rowId, columnId }: GridPlace): SelectionCell | undefined =>
    table().getPrePaginatedRowModel().rowsById[rowId]?.getAllCellsByColumnId()[columnId]
  const canSelect = (place: GridPlace | null) =>
    !!place && !!getCell(place)?.getCanSelect()

  const rangeOf = (from: GridPlace, to = from): Range => ({
    anchorRowId: from.rowId,
    anchorColumnId: from.columnId,
    focusRowId: to.rowId,
    focusColumnId: to.columnId,
  })
  const startOf = (range: Range) => ({
    rowId: range.anchorRowId,
    columnId: range.anchorColumnId,
  })
  const endOf = (range: Range) => ({
    rowId: range.focusRowId,
    columnId: range.focusColumnId,
  })

  /** The ranges with the last one ending at `to`, or one from the active cell. */
  const extendTo = (to: GridPlace, ranges: Range[]): Range[] => {
    const last = ranges.at(-1)
    if (last && canSelect(startOf(last))) {
      const { operation } = last
      return [...ranges.slice(0, -1), { ...rangeOf(startOf(last), to), operation }]
    }
    const active = core.getActive()
    return [rangeOf(active && canSelect(active) ? active : to, to)]
  }

  const announceSoon = () => {
    clearTimeout(timer)
    timer = setTimeout(
      () => announce(core.locale().cellsSelected(table().getSelectedCellCount())),
      DELAY,
    )
  }

  /** The next cell that can be selected in a direction, or the last one. */
  const findCell = (from: GridCell, by: GridCell, toEnd: boolean) => {
    const model = core.model()
    const start = model.placeAt(from.row, from.col)
    const [at, count] = by.row
      ? [from.row, model.totalRows]
      : [from.col, model.columnIds.length]
    const steps = by.row + by.col < 0 ? at : count - 1 - at
    for (let step = 1; step <= steps; step++) {
      const distance = toEnd ? steps + 1 - step : step
      const cell = {
        row: from.row + by.row * distance,
        col: from.col + by.col * distance,
      }
      const place = model.placeAt(cell.row, cell.col)
      if (!samePlace(place, start) && canSelect(place)) return cell
    }
    return undefined
  }

  /** Where Shift and a key take the end of the range. */
  const findEnd = (event: KeyboardEvent, from: GridCell) => {
    const isMod = event.ctrlKey || event.metaKey
    const arrow = ARROWS[event.key]
    if (arrow) {
      const isFlipped = arrow.col !== 0 && isRTL(event.target as Element)
      return findCell(from, isFlipped ? { row: 0, col: -arrow.col } : arrow, isMod)
    }
    const by = event.key === 'Home' ? -1 : 1
    const side = findCell(from, { row: 0, col: by }, true)
    if (!isMod) return side
    return findCell(side ?? from, { row: by, col: 0 }, true) ?? side
  }

  const extendByKey = (event: KeyboardEvent, place: GridPlace) => {
    const ranges = getRanges()
    const last = ranges.at(-1)
    const end = last && core.positionOf(endOf(last)) ? endOf(last) : place
    // The active cell knows which row it came from inside a merged one.
    const from = samePlace(end, place) ? core.focus.active() : core.positionOf(end)
    const to = from && findEnd(event, from)
    const next = to && core.model().placeAt(to.row, to.col)
    if (!to || !next) return
    setRanges(extendTo(next, ranges))
    core.focus.focus(to)
    announceSoon()
  }

  const cellsInRow = (rowId: string) =>
    core
      .model()
      .columnIds.map((columnId) => ({ rowId, columnId }))
      .filter(canSelect)

  const selectRow = ({ rowId }: GridPlace) => {
    const cells = cellsInRow(rowId)
    if (cells.length > 0) setRanges([rangeOf(cells[0], cells.at(-1))])
  }

  // TanStack's `selectAllCells` can end at a column of checkboxes or buttons, and
  // Shift and an arrow couldn't go on from there.
  const selectAll = () => {
    const rows = table().getRowsInDisplayOrder()
    const first = rows.find(({ id }) => cellsInRow(id).length > 0)
    const last = rows.findLast(({ id }) => cellsInRow(id).length > 0)
    if (first && last) {
      setRanges([rangeOf(cellsInRow(first.id)[0], cellsInRow(last.id).at(-1))])
    }
  }

  const selectColumn = ({ columnId }: GridPlace) => {
    const cells = table()
      .getRowsInDisplayOrder()
      .map(({ id }) => ({ rowId: id, columnId }))
    const first = cells.find(canSelect)
    if (first) setRanges([rangeOf(first, cells.findLast(canSelect))])
  }

  const startDrag = (event: PointerEvent, place: GridPlace, ranges: Range[]) => {
    stopDrag = dragOverCells(core, event, place, {
      canEnter: canSelect,
      onEnter: (next) => setRanges(extendTo(next, ranges)),
    })
  }

  return {
    onPointerDown(event, place) {
      // Another extension took it, such as the fill handle.
      if (event.defaultPrevented) return
      if (event.button !== 0 || (event.ctrlKey && isMac())) return
      const target = event.target as Element
      if (target.closest(`${INTERACTIVE_SELECTOR}, [role=separator]`)) return
      stopDrag?.()
      if (event.pointerType === 'touch') {
        // A finger scrolls. Only a tap counts, and it clears the ranges.
        const element = cellOf(event)
        if (!element) return
        stopDrag = bindDrag(element, event, {
          onMove: () => {},
          onEnd: (_event, canceled) => !canceled && setRanges([]),
        })
        return
      }

      if (!canSelect(place)) {
        if (!event.shiftKey && !event.ctrlKey && !event.metaKey) setRanges([])
        return
      }
      // Text selected elsewhere would be copied instead of the cells.
      document.getSelection()?.removeAllRanges()
      const ranges = getRanges()
      let started = [rangeOf(place)]
      if (event.shiftKey) {
        started = extendTo(place, ranges)
        setRanges(started)
      } else if (event.ctrlKey || event.metaKey) {
        const active = core.getActive()
        const isFirst = ranges.length === 0
        if (isFirst && active && canSelect(active) && !samePlace(active, place)) {
          started = [rangeOf(active), ...started]
        } else {
          const operation = getCell(place)?.getIsSelected() ? 'exclude' : 'include'
          started = [...ranges, { ...rangeOf(place), operation }]
        }
        setRanges(started)
      } else setRanges([])
      startDrag(event, place, started)
    },

    onKeyDown(event, place) {
      const { key, shiftKey } = event
      const isMod = event.ctrlKey || event.metaKey
      if (event.altKey) return false
      if (key === 'Escape') {
        if (getRanges().length === 0) return false
        setRanges([])
      } else if (isMod && !shiftKey && key.toLowerCase() === 'a') {
        selectAll()
      } else if (key === ' ' && shiftKey && !isMod) {
        selectRow(place)
      } else if (key === ' ' && isMod && !shiftKey) {
        selectColumn(place)
      } else if (shiftKey && (ARROWS[key] || key === 'Home' || key === 'End')) {
        event.preventDefault()
        extendByKey(event, place)
        return true
      } else {
        if (MOVES.includes(key)) setRanges([])
        return false
      }
      event.preventDefault()
      announceSoon()
      return true
    },

    bindRoot(root) {
      const copy = (event: ClipboardEvent) => {
        if (!event.clipboardData || !isForGrid(event, root)) return
        const active = core.getActive()
        const { count, text } = getCopiedText(
          table(),
          active ? getCell(active) : undefined,
        )
        if (count === 0) return
        event.preventDefault()
        for (const [type, data] of Object.entries(toClipboard(text))) {
          event.clipboardData.setData(type, data)
        }
        announce(core.locale().cellsCopied(count))
      }
      // Without selected text, the event goes to the page and not to the cell.
      document.addEventListener('copy', copy)
      return () => document.removeEventListener('copy', copy)
    },
  }
}

/** The `grid` of a `DataGrid` whose cells can be selected and copied. */
export const cellSelectionGrid: GridPrimitive<SelectionFeatures> =
  createGridPrimitive(cellSelectionExtension)
