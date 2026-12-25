import { bindDrag, createAutoScroll, dragThreshold } from '@ui-sdk/core'

import { closestIn } from '../lib/row-props'
import { type GridPlace, samePlace } from './model'
import type { GridCore } from './primitive'

interface Point {
  x: number
  y: number
}

const GRID = '[role=grid], [role=treegrid]'
// The clipboard in these is the browser's.
const HAS_OWN_CLIPBOARD = 'input, textarea, select, [contenteditable], [popover], dialog'

/** The events come through React, so their `currentTarget` isn't the cell. */
export const cellOf = ({ target }: Event) =>
  (target as Element).closest<HTMLElement>('[role=gridcell]')

/** Whether copy, cut or paste is for the cells of a grid. The event can go to the page. */
export function isForGrid(event: Event, root: HTMLElement) {
  const focused = document.activeElement
  return (
    !event.defaultPrevented &&
    focused?.closest(GRID) === root &&
    !closestIn(root, focused, HAS_OWN_CLIPBOARD) &&
    document.getSelection()?.isCollapsed !== false
  )
}

interface DragOptions {
  canEnter: (place: GridPlace) => boolean
  /** Runs for each other cell the pointer gets to. */
  onEnter: (place: GridPlace) => void
  /** Escape cancels a drag that has this. */
  onEnd?: (isCanceled: boolean) => void
}

/** Follows the pointer over the cells, and scrolls at the edges. Returns a function that stops. */
export function dragOverCells(
  core: GridCore,
  event: PointerEvent,
  from: GridPlace,
  { canEnter, onEnter, onEnd }: DragOptions,
) {
  const element = cellOf(event)
  const scroller = element?.closest<HTMLElement>(GRID)
  if (!element || !scroller) return undefined
  const padding = getComputedStyle(scroller)
  const inset = {
    top: parseFloat(padding.scrollPaddingTop) || 0,
    right: parseFloat(padding.scrollPaddingRight) || 0,
    // The rows pinned to the bottom have a border too.
    bottom: (parseFloat(padding.scrollPaddingBottom) || 0) + 1,
    left: parseFloat(padding.scrollPaddingLeft) || 0,
  }
  const headerHeight = scroller.firstElementChild?.clientHeight ?? 0
  let target = from
  let points: Point[] = []

  /** Moves a point to where the grid is at least this far from its edges. */
  const clamp = ({ x, y }: Point, by: typeof inset): Point => {
    const box = scroller.getBoundingClientRect()
    const left = box.left + scroller.clientLeft
    const top = box.top + scroller.clientTop
    const right = left + scroller.clientWidth
    const bottom = top + scroller.clientHeight
    return {
      x: Math.min(Math.max(x, left + by.left + 1), right - by.right - 1),
      y: Math.min(Math.max(y, top + by.top + 1), bottom - by.bottom - 1),
    }
  }
  const findPlace = ({ x, y }: Point) => {
    const hit = document.elementFromPoint(x, y)?.closest('[role=gridcell]')
    const position = hit && core.focus.placeOf(hit)
    const found = position && core.model().placeAt(position.row, position.col)
    return found && canEnter(found) ? found : undefined
  }
  const enter = () => {
    let next: GridPlace | undefined
    for (const point of points) next ??= findPlace(point)
    if (!next || samePlace(next, target)) return
    target = next
    onEnter(next)
  }
  const autoScroll = createAutoScroll({
    onScroll: enter,
    inset: (within) => (within === scroller ? inset : 0),
  })
  const stop = () => {
    unbind()
    autoScroll.stop()
  }
  const unbind = bindDrag(element, event, {
    threshold: dragThreshold,
    cancelOnEscape: !!onEnd,
    onMove({ x, y }) {
      const edge = clamp({ x, y }, { top: headerHeight, right: 0, bottom: 0, left: 0 })
      const inside = clamp({ x, y }, inset)
      // Past an edge, the pointer gets to the last cell that scrolls. Over a pinned
      // cell it gets to that one, unless it can't be selected.
      points = [
        { x: edge.x === x ? x : inside.x, y: edge.y === y ? y : inside.y },
        inside,
      ]
      autoScroll.update(edge.x, edge.y)
      enter()
    },
    onEnd(_event, isCanceled) {
      stop()
      onEnd?.(isCanceled)
    },
  })
  return stop
}
