'use client'

import {
  bindDrag,
  createAutoScroll,
  dragThreshold,
  isRTL,
  prepareAnnouncements,
} from '@ui-sdk/core'
import { GripVertical } from 'lucide-react'
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { createPortal, flushSync } from 'react-dom'

import { cn } from '@/lib/utils'

const SCROLLER =
  '[data-slot=table-container], [data-slot=data-table-card-list], [role=grid], [role=treegrid]'
const CELL = 'td, th, [role=gridcell], [role=columnheader]'

export interface Places {
  /** The rows or columns at each place, by id. A column group takes one place. */
  places: string[][]
  /** The place of the one that moves. */
  index: number
}

interface ReorderHandleProps {
  /** Columns move along `x`, rows along `y`. */
  axis: 'x' | 'y'
  label: string
  /** Read during a drag, so it can change. */
  getPlaces: () => Places
  onMove: (to: number) => void
  /** Whether it stays in view, so a drag doesn't scroll. */
  isPinned?: boolean
  disabled?: boolean
}

/** Moves a row or column by drag or with the arrow keys. A line shows where it lands. */
export function ReorderHandle({
  axis,
  label,
  getPlaces,
  onMove,
  isPinned = false,
  disabled,
}: ReorderHandleProps) {
  const stopDrag = useRef<() => void>(undefined)
  const [marker, setMarker] = useState<{ container: Element; style: CSSProperties }>()

  useEffect(() => () => stopDrag.current?.(), [])

  const move = (handle: HTMLElement, to: number) => {
    // React may take the handle out of the page to move it, and focus goes with it.
    flushSync(() => onMove(to))
    handle.focus({ preventScroll: true })
    handle.closest(CELL)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    const handle = event.currentTarget
    const scroller = handle.closest<HTMLElement>(SCROLLER)
    const container = scroller?.parentElement
    if (event.button !== 0 || !scroller || !container) return
    // Safari doesn't focus a button. Focus keeps a virtual row rendered.
    handle.focus({ preventScroll: true })

    const {
      scrollPaddingTop,
      scrollPaddingRight,
      scrollPaddingBottom,
      scrollPaddingLeft,
    } = getComputedStyle(scroller)
    const [top, right, bottom, left] = [
      scrollPaddingTop,
      scrollPaddingRight,
      scrollPaddingBottom,
      scrollPaddingLeft,
    ].map((padding) => Number.parseFloat(padding) || 0)
    const autoScroll = createAutoScroll({
      inset: (element) => (element === scroller ? { top, right, bottom, left } : 0),
    })
    let pointer: { x: number; y: number } | undefined
    let frame = 0

    /** The gap between two places that is nearest to the pointer. */
    const findGap = ({ x, y }: { x: number; y: number }) => {
      const { places, index } = getPlaces()
      const isFlipped = axis === 'x' && isRTL(scroller)
      const attribute = axis === 'x' ? 'data-column-id' : 'data-row-id'
      const boxes = new Map(
        [...scroller.querySelectorAll(`[${attribute}]`)]
          // A detail panel can hold another table.
          .filter((element) => element.closest(SCROLLER) === scroller)
          .map((element) => [
            element.getAttribute(attribute),
            element.getBoundingClientRect(),
          ]),
      )
      const view = scroller.getBoundingClientRect()
      const [min, max] =
        axis === 'x'
          ? [view.left + left, view.right - right]
          : [view.top + top, view.bottom - bottom]
      const clamp = (at: number) => (isPinned ? at : Math.max(min, Math.min(max, at)))
      const at = clamp(axis === 'x' ? x : y)

      let gap = index
      let edge = at
      for (const [place, ids] of places.entries()) {
        const found = ids.flatMap((id) => boxes.get(id) ?? [])
        // Virtual rows out of view aren't rendered.
        if (found.length === 0) continue
        const start = Math.min(...found.map((box) => (axis === 'x' ? box.left : box.top)))
        const end = Math.max(
          ...found.map((box) => (axis === 'x' ? box.right : box.bottom)),
        )
        const isBefore = isFlipped ? at > (start + end) / 2 : at < (start + end) / 2
        gap = isBefore ? place : place + 1
        edge = isBefore === isFlipped ? end : start
        if (isBefore) break
      }
      return { to: gap > index ? gap - 1 : gap, index, edge: clamp(edge) }
    }

    const draw = () => {
      if (!pointer) return
      const { edge } = findGap(pointer)
      const box = container.getBoundingClientRect()
      setMarker({
        container,
        style:
          axis === 'x'
            ? {
                insetBlock: 0,
                width: 2,
                left: edge - box.left - container.clientLeft - 1,
              }
            : {
                left: 0,
                right: 0,
                height: 2,
                top: edge - box.top - container.clientTop - 1,
              },
      })
    }
    const drawSoon = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    }
    const stop = () => {
      autoScroll.stop()
      cancelAnimationFrame(frame)
      document.removeEventListener('scroll', drawSoon, true)
      setMarker(undefined)
    }

    const unbind = bindDrag(handle, event.nativeEvent, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onStart: () => document.addEventListener('scroll', drawSoon, true),
      onMove({ x, y }) {
        pointer = { x, y }
        draw()
        if (isPinned) return
        // Scrolls along the axis only: across it, the pointer stays in the middle.
        const view = scroller.getBoundingClientRect()
        const middle = (from: number, to: number, size: number) =>
          (Math.max(from, 0) + Math.min(to, size)) / 2
        if (axis === 'x') {
          autoScroll.update(x, middle(view.top, view.bottom, window.innerHeight))
        } else autoScroll.update(middle(view.left, view.right, window.innerWidth), y)
      },
      onEnd(_event, canceled) {
        const place = pointer && !canceled ? findGap(pointer) : undefined
        stop()
        if (place && place.to !== place.index) move(handle, place.to)
      },
    })
    stopDrag.current = () => {
      unbind()
      stop()
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const keys = axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
    if (axis === 'x' && isRTL(event.currentTarget)) keys.reverse()
    const [previous, next] = keys
    if (event.key !== previous && event.key !== next) return
    event.preventDefault()
    const { places, index } = getPlaces()
    const to = index + (event.key === next ? 1 : -1)
    if (places[to]) move(event.currentTarget, to)
  }

  return (
    <>
      <button
        type='button'
        disabled={disabled}
        aria-label={label}
        aria-keyshortcuts={axis === 'x' ? 'ArrowLeft ArrowRight' : 'ArrowUp ArrowDown'}
        data-slot='data-table-reorder-handle'
        className={cn(
          'inline-flex size-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-muted-foreground select-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50',
          marker && 'cursor-grabbing text-foreground',
        )}
        onFocus={() => prepareAnnouncements(document)}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
      >
        <GripVertical className='size-4' />
      </button>
      {marker &&
        createPortal(
          <div
            data-slot='data-table-drop-marker'
            className='pointer-events-none absolute z-30 bg-primary'
            style={marker.style}
          />,
          marker.container,
        )}
    </>
  )
}
