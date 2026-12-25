'use client'

import { position, supportsTopLayer } from '@ui-sdk/core'
import { useLayoutEffect, useRef } from 'react'

interface CellMessageProps {
  id?: string
  side: 'top' | 'bottom'
  /** Read out when it appears. */
  isAlert?: boolean
  children: string
}

/** A message at the cell it is rendered in. It isn't cut off by the cell or the grid. */
export function CellMessage({ id, side, isAlert, children }: CellMessageProps) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = ref.current
    const cell = element?.closest<HTMLElement>('[role=gridcell]')
    if (!element || !cell) return undefined
    if (supportsTopLayer()) element.showPopover()
    cell.dataset.invalid = ''
    const stop = position(cell, element, { side })
    // Above the whole page, it would stay when its cell scrolls out of view.
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      element.style.visibility = isIntersecting ? '' : 'hidden'
    })
    observer.observe(cell)
    return () => {
      observer.disconnect()
      stop()
      delete cell.dataset.invalid
    }
  }, [side])

  return (
    <div
      ref={ref}
      id={id}
      popover='manual'
      role={isAlert ? 'alert' : undefined}
      data-slot='data-grid-message'
      className='pointer-events-none m-0 w-max max-w-64 rounded-md border border-destructive bg-popover px-2 py-1 text-sm whitespace-normal text-destructive shadow-md'
    >
      {children}
    </div>
  )
}
