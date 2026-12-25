'use client'

import type { CellData, RowData } from '@tanstack/react-table'
import { bindDrag, dragThreshold, isRTL } from '@ui-sdk/core'
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

import { sizingLocale } from './features/sizing'
import { COLUMN_LAYOUT, getColumnLayout } from './lib/columns'
import { getColumnTitle, narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableColumn, DataTableInstance, WithFeatures } from './lib/types'

type SizingFeatures = WithFeatures<'columnSizingFeature' | 'columnResizingFeature'>
type PinnableColumn = Partial<
  DataTableColumn<WithFeatures<'columnPinningFeature'>, RowData>
>

const KEY_STEP = 10

const getPinned = (column: object) =>
  narrowFeatures<PinnableColumn>(column).getIsPinned?.() ?? false

const measure = (element: Element) => Math.round(element.getBoundingClientRect().width)

interface DataTableResizeHandleProps<
  TFeatures extends SizingFeatures,
  TData extends RowData,
  TValue extends CellData,
> {
  column: DataTableColumn<TFeatures, TData, TValue>
}

/**
 * Resizes a column by drag or with the arrow keys. A double-click or Enter fits
 * the content. Put it in the column's `header`, next to the title.
 */
export function DataTableResizeHandle<
  TFeatures extends SizingFeatures,
  TData extends RowData,
  TValue extends CellData,
>(props: DataTableResizeHandleProps<TFeatures, TData, TValue>) {
  'use no memo'
  const column = narrowFeatures<DataTableColumn<SizingFeatures, RowData>>(props.column)
  const table = narrowFeatures<DataTableInstance<SizingFeatures, RowData>>(column.table)
  const locale = useLocale(sizingLocale)
  const stopDrag = useRef<() => void>(undefined)
  const [isDragging, setIsDragging] = useState(false)
  // A column that grows is wider than its size.
  const [measured, setMeasured] = useState<number>()

  useEffect(() => () => stopDrag.current?.(), [])

  if (!column.getCanResize() || column.columns.length > 0) return null

  const { minSize = 0, maxSize = Number.MAX_SAFE_INTEGER } = column.columnDef
  const isResized = table.store.get().columnSizing[column.id] !== undefined
  const width = (!isResized && measured) || column.getSize()
  const isPinnedToEnd = getPinned(column) === 'end'

  /** The new widths for a drag that starts now. */
  const startResize = (handle: HTMLElement) => {
    const header = handle.closest('[aria-colindex]')
    const root = handle.closest<HTMLElement>(`[${COLUMN_LAYOUT}]`)
    if (!header || !root) return undefined
    const startWidth = measure(header)

    // The columns before this one stop growing, or its edge would leave the pointer.
    const before: Record<string, number> = {}
    const headers = table.getHeaderGroups().at(-1)?.headers ?? []
    if (!getPinned(column)) {
      for (const [index, { column: other }] of headers.entries()) {
        if (other.id === column.id) break
        const element = header.parentElement?.children[index]
        if (element && !getPinned(other)) before[other.id] = measure(element)
      }
    }

    const draw = (sizes?: Record<string, number>) => {
      const { variables } = getColumnLayout(table, sizes)
      for (const [name, value] of Object.entries(variables)) {
        root.style.setProperty(name, value)
      }
    }
    const sizesFor = (next: number) => ({
      ...before,
      [column.id]: Math.max(minSize, Math.min(maxSize, Math.round(next))),
    })
    const grow = (pixels: number) =>
      sizesFor(startWidth + (isRTL(root) === isPinnedToEnd ? pixels : -pixels))

    return {
      root,
      header,
      grow,
      sizesFor,
      draw,
      commit(sizes: Record<string, number>) {
        table.setColumnSizing((old) => ({ ...old, ...sizes }))
      },
    }
  }

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    const resize = startResize(event.currentTarget)
    if (!resize) return
    const startX = event.clientX
    let sizes: Record<string, number> | undefined

    stopDrag.current = bindDrag(event.currentTarget, event.nativeEvent, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onStart: () => setIsDragging(true),
      // Only the variables change, so no row is drawn again until the end.
      onMove({ x }) {
        sizes = resize.grow(x - startX)
        resize.draw(sizes)
      },
      onEnd(_event, canceled) {
        setIsDragging(false)
        if (!sizes) return
        // Back to what React rendered, so it finds what the new state changes.
        resize.draw()
        if (!canceled) resize.commit(sizes)
      },
    })
  }

  const fitContent = (handle: HTMLElement) => {
    const resize = startResize(handle)
    if (!resize) return
    const { root, header } = resize
    const cells = [
      ...root.querySelectorAll<HTMLElement>(
        `[aria-colindex="${header.ariaColIndex}"]:not([aria-colspan], td[colspan])`,
      ),
      // A detail panel can hold another table.
    ].filter((cell) => cell.closest(`[${COLUMN_LAYOUT}]`) === root)
    // All styles first, so the browser lays the cells out once.
    const styles = cells.map((cell) => cell.style.cssText)
    for (const cell of cells) {
      cell.style.display = 'block'
      cell.style.width = 'max-content'
    }
    const widths = cells.map((cell) => cell.getBoundingClientRect().width)
    cells.forEach((cell, index) => (cell.style.cssText = styles[index]))
    resize.commit(resize.sizesFor(Math.ceil(Math.max(...widths))))
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter') fitContent(event.currentTarget)
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const resize = startResize(event.currentTarget)
      resize?.commit(resize.grow(event.key === 'ArrowRight' ? KEY_STEP : -KEY_STEP))
    } else return
    event.preventDefault()
  }

  return (
    <div
      role='separator'
      // A separator that takes focus is a control.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      aria-orientation='vertical'
      aria-label={locale.resizeColumn(getColumnTitle(column))}
      aria-valuenow={width}
      aria-valuemin={minSize}
      aria-valuemax={maxSize}
      aria-valuetext={locale.width(width)}
      data-slot='data-table-resize-handle'
      data-dragging={isDragging || undefined}
      className={cn(
        'absolute inset-y-0 w-2 cursor-col-resize touch-none select-none after:absolute after:inset-y-2 after:w-px after:bg-border hover:after:bg-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-dragging:after:inset-y-0 data-dragging:after:bg-ring pointer-coarse:w-4',
        isPinnedToEnd ? 'start-0 after:start-0' : 'end-0 after:end-0',
      )}
      onPointerDown={handlePointerDown}
      onDoubleClick={(event) => fitContent(event.currentTarget)}
      onKeyDown={handleKeyDown}
      onFocus={(event) => {
        const header = event.currentTarget.closest('[aria-colindex]')
        if (header) setMeasured(measure(header))
      }}
    />
  )
}
