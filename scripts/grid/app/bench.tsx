import {
  FlexRender,
  type ReactTable,
  type RowData,
  type TableFeatures,
  columnPinningFeature,
  columnSizingFeature,
  columnVisibilityFeature,
} from '@tanstack/react-table'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { Badge } from '@/components/ui/badge'

import { DataGrid, valueCell } from '@/registry/components/shadcntable/data-grid'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const rowCount = Number(params.get('rows') ?? 10_000)
// `row`: the custom cells redraw with their row, which is the default.
const redraw = params.get('redraw') ?? 'value'
const page = params.get('page') ?? 'grid'
const measureRows = params.has('measure')

interface Order {
  id: string
  customer: string
  status: string
  price: number
  date: string
  [field: `field${number}`]: string | number
}

const STATUSES = ['Paid', 'Open', 'Late', 'Closed']
const NAMES = ['Ada', 'Grace', 'Alan', 'Edsger', 'Barbara', 'Donald', 'Margaret']

// Numbers that look random and are the same on every run.
let seed = 1
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

const orders = Array.from({ length: rowCount }, (_, index): Order => {
  const order: Order = {
    id: `ORD-${index}`,
    customer: `${NAMES[Math.floor(random() * NAMES.length)]} ${Math.floor(random() * 9999)}`,
    status: STATUSES[Math.floor(random() * STATUSES.length)],
    price: Math.floor(random() * 1_000_000) / 100,
    date: new Date(1.6e12 + Math.floor(random() * 1e11)).toISOString().slice(0, 10),
  }
  for (let field = 0; field < 15; field++) {
    order[`field${field}`] =
      field % 3 === 0
        ? Math.floor(random() * 100_000)
        : `Text ${Math.floor(random() * 1000)}` +
          (measureRows && field === 1
            ? ' that wraps'.repeat(Math.floor(random() * 8))
            : '')
  }
  return order
})

const features = dataTableFeatures(sorting, {
  columnPinningFeature,
  columnSizingFeature,
  columnVisibilityFeature,
})
const helper = createDataTableColumnHelper<typeof features, Order>()
const custom = redraw === 'value' ? valueCell : <T,>(render: T) => render
const money = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })

const columns = helper.columns([
  helper.accessor('id', { header: 'Order', size: 110 }),
  helper.accessor('customer', {
    header: ({ column }) => <DataTableSortHeader column={column} title='Customer' />,
  }),
  helper.accessor('status', {
    header: 'Status',
    cell: custom(({ getValue }: { getValue: () => string }) => (
      <Badge variant='secondary'>{getValue()}</Badge>
    )),
  }),
  helper.accessor('date', {
    header: 'Date',
    cell: custom(({ getValue }: { getValue: () => string }) => (
      <time dateTime={getValue()}>{getValue()}</time>
    )),
  }),
  ...Array.from({ length: 15 }, (_, field) =>
    helper.accessor(`field${field}`, { header: `Field ${field}`, size: 120 }),
  ),
  helper.accessor('price', {
    header: ({ column }) => <DataTableSortHeader column={column} title='Price' />,
    cell: custom(({ getValue }: { getValue: () => number }) => (
      <span className='tabular-nums'>{money.format(getValue())}</span>
    )),
    size: 120,
  }),
])

let cellRenders = 0

function CountedFlexRender(props: Parameters<typeof FlexRender>[0]) {
  'use no memo'
  if ('cell' in props) cellRenders++
  return <FlexRender {...props} />
}

/** The same table, counting how often a cell is drawn. */
function countCells<TFeatures extends TableFeatures, TData extends RowData>(
  table: ReactTable<TFeatures, TData>,
): ReactTable<TFeatures, TData> {
  return Object.assign(Object.create(table), { FlexRender: CountedFlexRender })
}

let edit: (index: number, field: 'field2' | 'price') => void

function GridPage() {
  const [data, setData] = useState(orders)
  const table = useDataTable({
    data,
    columns,
    features,
    getRowId: (order) => order.id,
    initialState: { columnPinning: { start: ['id', 'customer'], end: ['price'] } },
  })
  useEffect(() => {
    edit = (index, field) => {
      const id = table.getRowModel().rows[index].id
      setData((orders) =>
        orders.map((order) =>
          order.id === id
            ? { ...order, [field]: field === 'price' ? order.price + 1 : `Edited ${id}` }
            : order,
        ),
      )
    }
  })

  return (
    <DataGrid
      aria-label='Orders'
      className='h-[800px] max-h-none'
      table={countCells(table)}
      measureRows={measureRows}
    />
  )
}

/** Text without React, to see how fast this machine scrolls at all. */
function openPlainPage(root: HTMLElement) {
  root.innerHTML = `<div class="h-[800px] overflow-auto text-sm" role="grid"><div class="relative" style="height:${rowCount * 40}px;width:2500px">${Array.from(
    { length: 1000 },
    (_, row) =>
      `<div class="absolute grid h-10 border-b" style="top:${row * 40}px;grid-template-columns:repeat(20,125px)">${'<div class="content-center px-2">Text 123</div>'.repeat(20)}</div>`,
  ).join('')}</div></div>`
}

/** Resolves once the frame that shows the current changes has been drawn. */
const painted = () =>
  new Promise<number>((resolve) => {
    requestAnimationFrame(() => {
      const channel = new MessageChannel()
      channel.port1.onmessage = () => resolve(performance.now())
      channel.port2.postMessage(null)
    })
  })

const scroller = () => {
  const element = document.querySelector<HTMLElement>('[role=grid]')
  if (!element) throw new Error('No grid')
  return element
}

/** How much of the body has no row over it, from 0 to 1. */
function blankShare() {
  const grid = scroller()
  const box = grid.getBoundingClientRect()
  const top = box.top + (grid.querySelector('[role=rowgroup]')?.clientHeight ?? 0)
  const spans = [...grid.querySelectorAll('[role=rowgroup]:last-child > [role=row]')]
    .map((row) => row.getBoundingClientRect())
    .sort((a, b) => a.top - b.top)
  let covered = 0
  let from = top
  for (const span of spans) {
    const start = Math.max(span.top, from)
    const end = Math.min(span.bottom, box.bottom)
    if (end > start) {
      covered += end - start
      from = end
    }
  }
  return 1 - covered / (box.bottom - top)
}

let stop: () => object
let timed: Promise<{ time: number; active: string }>

const bench = {
  async mount() {
    const root = document.querySelector<HTMLElement>('#root')
    if (!root) throw new Error('No root')
    const start = performance.now()
    if (page === 'plain') openPlainPage(root)
    else if (page === 'grid') createRoot(root).render(<GridPage />)
    // React renders in a task of its own, so wait for the grid to be there.
    const isReady = () => page === 'empty' || !!document.querySelector('[role=grid]')
    while (!isReady()) await new Promise((resolve) => setTimeout(resolve))
    return (await painted()) - start
  },

  /**
   * Records every frame until the returned function runs. Looking for blank space
   * takes time itself, so it is not done while frames are timed.
   */
  record(checkBlank: boolean) {
    const frames: number[] = []
    const longTasks: number[] = []
    let blankFrames = 0
    let maxRows = 0
    let last = 0
    let running = true
    const observer = new PerformanceObserver((list) =>
      longTasks.push(...list.getEntries().map(({ duration }) => duration)),
    )
    observer.observe({ type: 'longtask' })
    const frame = (time: number) => {
      if (!running) return
      if (last) frames.push(time - last)
      last = time
      if (checkBlank) {
        void painted().then(() => {
          maxRows = Math.max(maxRows, bench.rows())
          if (blankShare() > 0.001) blankFrames++
        })
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
    return () => {
      running = false
      longTasks.push(...observer.takeRecords().map(({ duration }) => duration))
      observer.disconnect()
      return { frames, longTasks, blankFrames, maxRows }
    }
  },

  /** Times the next event of a type, from the input to the drawn frame. */
  listen(type: 'keydown' | 'click') {
    timed = new Promise((resolve) => {
      addEventListener(
        type,
        (event) =>
          void painted().then((end) =>
            resolve({ time: end - event.timeStamp, active: bench.active() }),
          ),
        { capture: true, once: true },
      )
    })
  },
  timed: () => timed,

  async edit(index: number, field: 'field2' | 'price') {
    cellRenders = 0
    const start = performance.now()
    edit(index, field)
    const time = (await painted()) - start
    return { time, cellRenders }
  },

  async jump(share: number) {
    const grid = scroller()
    const start = performance.now()
    grid.scrollTop = (grid.scrollHeight - grid.clientHeight) * share
    const end = await painted()
    return { time: end - start, blank: blankShare() }
  },

  startRecording(checkBlank: boolean) {
    stop = bench.record(checkBlank)
  },
  stopRecording: () => stop(),

  /** The focused cell, as `row:column`. */
  active() {
    const cell = document.activeElement
    const row = cell?.closest('[role=row]')?.getAttribute('aria-rowindex')
    return `${row}:${cell?.getAttribute('aria-colindex')}`
  },
  rows: () => document.querySelectorAll('[role=row]').length,
  scrollHeight: () => scroller().scrollHeight,
  lastRow: () =>
    document.querySelector('[role=rowgroup]:last-child > :last-child')?.textContent,
  resetCount: () => (cellRenders = 0),
  count: () => cellRenders,
}

export type Bench = typeof bench
Object.assign(window, { bench })
