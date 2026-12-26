import { createVirtualizer } from '@ui-sdk/core'

export interface VirtualRow {
  index: number
  /** Pixels from the top of the first row. */
  start: number
}

export interface VirtualRowsOptions {
  count: number
  getRowId: (index: number) => string
  /** The height of every row, or the expected height of a measured one. */
  rowHeight: number
  /** Whether any row is measured. */
  measured: boolean
  overscan: number
  /** A row that stays rendered when it scrolls away, or -1. */
  keptRow: () => number
  /** How many rows to render before the height of the grid is known. */
  initialCount: number
}

/** Everything the grid asks of a virtualizer. */
export interface VirtualRows {
  /** Takes the options of this render. */
  update: (options: VirtualRowsOptions) => void
  subscribe: (listener: () => void) => () => void
  /** The rows to render. The same array until something changes. */
  rows: () => readonly VirtualRow[]
  /** The height of all rows together. */
  size: () => number
  connect: (scroller: HTMLElement) => () => void
  /** Pixels above the first row, for the sticky header. */
  setHeaderHeight: (height: number) => void
  measure: (index: number, element: HTMLElement) => () => void
  scrollToRow: (index: number) => void
  /** After another row height: scrolls back to the row that was the first in view. */
  keepPlace: () => void
  /** Reads `keptRow` again. */
  refresh: () => void
}

export function createVirtualRows(
  initial: VirtualRowsOptions,
  initialHeaderHeight: number,
): VirtualRows {
  let options = initial
  let headerHeight = initialHeaderHeight
  let scroller: HTMLElement | undefined
  let hasHeight = false
  let updating = false
  let firstRow: number | undefined
  let kept = initial.keptRow()
  let shown: readonly VirtualRow[] | undefined

  const virtualizer = createVirtualizer({
    count: () => options.count,
    key: (index) => (options.measured ? options.getRowId(index) : String(index)),
    estimate: () => options.rowHeight,
    get overscan() {
      return options.overscan
    },
    get scrollMargin() {
      return headerHeight
    },
    keep() {
      const rows = [options.keptRow()]
      // On the server, and in tests without a layout, nothing has a height yet.
      // Reading a height makes the browser lay out the page, so stop once there is one.
      hasHeight ||= !!scroller?.clientHeight
      if (!hasHeight) {
        for (let index = 0; index < options.initialCount; index++) rows.push(index)
      }
      return rows
    },
  })
  const listeners = new Set<() => void>()
  const notify = () => {
    if (!updating) listeners.forEach((listener) => listener())
  }
  virtualizer.subscribe(notify)

  return {
    update(next) {
      const previous = options
      if (next.rowHeight !== previous.rowHeight) {
        const top = scroller?.scrollTop ?? 0
        firstRow = virtualizer
          .items()
          .find(({ start, size }) => start + size > top)?.index
      }
      options = next
      const keptBefore = kept
      kept = next.keptRow()
      const moved =
        kept !== keptBefore ||
        next.count !== previous.count ||
        next.rowHeight !== previous.rowHeight ||
        next.measured !== previous.measured ||
        (next.measured && next.getRowId !== previous.getRowId)
      if (!moved) return
      // This runs while the grid renders, which reads the new rows itself.
      updating = true
      virtualizer.refresh()
      updating = false
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    rows: () => (shown = virtualizer.items()),
    size: () => virtualizer.size(),
    connect(element) {
      scroller = element
      const disconnect = virtualizer.connect(element)
      return () => {
        disconnect()
        scroller = undefined
      }
    },
    setHeaderHeight(height) {
      headerHeight = height
    },
    measure: (index, element) => virtualizer.measure(index, element),
    scrollToRow: (index) => virtualizer.scrollToIndex(index, { behavior: 'instant' }),
    keepPlace() {
      if (firstRow === undefined) return
      virtualizer.scrollToIndex(firstRow, { align: 'start', behavior: 'instant' })
      firstRow = undefined
    },
    refresh() {
      if (virtualizer.items() !== shown) notify()
    },
  }
}
