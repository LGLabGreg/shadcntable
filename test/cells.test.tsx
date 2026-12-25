import { act, screen, waitFor, within } from '@testing-library/react'
import { type ComponentProps, useLayoutEffect, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { createExpandColumn } from '@/registry/components/shadcntable/data-table-expanding'
import { DataTableFullHeader } from '@/registry/components/shadcntable/data-table-full'
import { createRowOrderColumn } from '@/registry/components/shadcntable/data-table-row-order'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { cellSelectionGrid } from '@/registry/components/shadcntable/grid/cell-selection'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import {
  type UseDataTableOptions,
  useDataTable,
} from '@/registry/components/shadcntable/use-data-table'
import { fireEvent, render } from '@/vitest.utils'

interface Task {
  id: string
  team: string
  points: number
  tags: unknown
}

const tasks: Task[] = [
  { id: 'a', team: 'Red', points: 3, tags: ['x', 'y'] },
  { id: 'b', team: 'Red', points: -5, tags: true },
  { id: 'c', team: 'Blue', points: 1, tags: new Date(2026, 0, 2, 3, 4, 5) },
  { id: 'd', team: 'Blue', points: 4, tags: undefined },
  { id: 'e', team: 'Blue', points: 2, tags: new Date(Number.NaN) },
]

const features = dataTableFeatures(fullFeatures, cellSelection)
type Features = typeof features
type Options = UseDataTableOptions<Features, Task>
let table: DataTableInstance<Features, Task>

const helper = createDataTableColumnHelper<Features, Task>()
const accessors = helper.columns([
  helper.accessor('id', { header: 'Id' }),
  helper.accessor('team', { header: 'Team' }),
  helper.accessor('points', { header: 'Points' }),
  helper.accessor('tags', { header: 'Tags', cell: () => 'tags' }),
])
const columns = [createSelectionColumn<Features, Task>(), ...accessors]
const merged = helper.columns([
  helper.accessor('team', { header: 'Team', spanRows: true }),
  helper.accessor('id', { header: 'Id' }),
  helper.accessor('points', { header: 'Points' }),
])

interface PageProps extends Partial<Options> {
  as?: 'grid' | 'table'
  view?: Partial<Omit<ComponentProps<typeof DataTable<Features, Task>>, 'table'>>
}

function Page({ as = 'grid', view, ...options }: PageProps) {
  const instance = useDataTable<Features, Task>({
    data: tasks,
    columns,
    features,
    getRowId: ({ id }) => id,
    ...options,
  })
  useLayoutEffect(() => {
    table = instance
  })
  if (as === 'table') return <DataTable table={instance} {...view} />
  const { onRowClick, renderDetail, infiniteScroll } = view ?? {}
  return (
    <DataGrid
      table={instance}
      grid={cellSelectionGrid}
      aria-label='Tasks'
      {...{ onRowClick, renderDetail, infiniteScroll }}
    />
  )
}

const row = (id: string) =>
  document.querySelector<HTMLElement>(`[data-row-id="${id}"]`) as HTMLElement
const cell = (id: string, column: number) =>
  row(id).querySelector<HTMLElement>(`[aria-colindex="${column}"]`) as HTMLElement
const checkbox = (id: string) => within(row(id)).getByRole('checkbox')
const selectedRows = () => Object.keys(table.store.get().rowSelection)
const selectedCells = () => table.getSelectedCellIds()

function copy() {
  const data: Record<string, string> = {}
  const event = Object.assign(new Event('copy', { bubbles: true, cancelable: true }), {
    clipboardData: { setData: (type: string, text: string) => (data[type] = text) },
  })
  document.body.dispatchEvent(event)
  return {
    text: data['text/plain'],
    html: data['text/html'],
    isHandled: event.defaultPrevented,
  }
}

describe.each(['table', 'grid'] as const)('runs of rows in a %s', (as) => {
  it('selects the rows between two clicks with Shift, in the order shown', async () => {
    const { user } = render(
      <Page as={as} initialState={{ sorting: [{ id: 'points', desc: false }] }} />,
    )
    // Shown as b, c, e, a, d.
    await user.click(checkbox('c'))
    await user.keyboard('{Shift>}')
    await user.click(checkbox('a'))
    await user.keyboard('{/Shift}')
    expect(selectedRows().toSorted()).toEqual(['a', 'c', 'e'])

    await user.keyboard('{Shift>}')
    await user.click(checkbox('e'))
    await user.keyboard('{/Shift}')
    expect(selectedRows()).toEqual(['c'])
  })

  it('skips rows that can not be selected', async () => {
    const { user } = render(
      <Page as={as} enableRowSelection={({ original }) => original.id !== 'b'} />,
    )
    await user.click(checkbox('a'))
    await user.keyboard('{Shift>}')
    await user.click(checkbox('d'))
    await user.keyboard('{/Shift}')
    expect(selectedRows()).toEqual(['a', 'c', 'd'])
  })

  it('keeps selected rows through paging, sorting and filtering', async () => {
    const { user } = render(
      <Page as={as} initialState={{ pagination: { pageIndex: 0, pageSize: 2 } }} />,
    )
    await user.click(checkbox('b'))
    act(() => table.nextPage())
    await user.click(checkbox('c'))
    act(() => table.setSorting([{ id: 'points', desc: true }]))
    // The filter goes back to the first page a moment later.
    await act(async () => table.setGlobalFilter('Red'))
    expect(selectedRows()).toEqual(['b', 'c'])
    expect(row('b')).toHaveAttribute('data-state', 'selected')
    expect(row('a')).not.toHaveAttribute('data-state')
  })

  it('keeps selected rows that a server no longer sends', async () => {
    const server = {
      as,
      manualPagination: true,
      manualSorting: true,
      manualFiltering: true,
      rowCount: tasks.length,
    }
    const { user, rerender } = render(<Page {...server} data={tasks.slice(0, 2)} />)
    await user.click(checkbox('b'))
    rerender(<Page {...server} data={tasks.slice(2, 4)} />)
    // Its last row isn't loaded, so Shift selects only this one.
    await user.keyboard('{Shift>}')
    await user.click(checkbox('d'))
    await user.keyboard('{/Shift}')
    expect(selectedRows()).toEqual(['b', 'd'])
    rerender(<Page {...server} data={[tasks[1], tasks[3]]} />)
    expect(row('b')).toHaveAttribute('data-state', 'selected')
    expect(row('d')).toHaveAttribute('data-state', 'selected')
  })
})

describe('cell selection', () => {
  it('extends a run of rows from the cell of the checkbox', async () => {
    const { user } = render(<Page />)
    act(() => cell('a', 1).focus())
    await user.keyboard(' {ArrowDown}{ArrowDown}{Shift>} {/Shift}')
    expect(selectedRows()).toEqual(['a', 'b', 'c'])
    expect(selectedCells()).toEqual([])
  })

  it('marks the cells that can be selected', async () => {
    const { user } = render(<Page />)
    expect(screen.getByRole('grid')).toHaveAttribute('aria-multiselectable', 'true')
    expect(cell('a', 1)).not.toHaveAttribute('aria-selected')
    expect(cell('a', 2)).toHaveAttribute('aria-selected', 'false')
    act(() => cell('a', 2).focus())
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(cell('a', 2)).toHaveAttribute('aria-selected', 'true')
    expect(cell('b', 2)).toHaveAttribute('aria-selected', 'true')
    expect(row('a')).toHaveAttribute('aria-selected', 'false')
    expect(cell('b', 2)).toHaveFocus()
  })

  it('leaves out columns that opt out', async () => {
    const { user } = render(
      <Page
        columns={helper.columns([
          helper.accessor('id', {}),
          helper.accessor('team', {}),
          helper.accessor('points', { enableCellSelection: false }),
          helper.accessor('tags', { cell: () => 'tags' }),
        ])}
      />,
    )
    act(() => cell('a', 2).focus())
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(cell('a', 4)).toHaveFocus()
    expect(selectedCells()).toEqual(['a_team', 'a_tags'])
  })

  it('skips the rows of groups', async () => {
    const { user } = render(
      <Page initialState={{ grouping: ['team'], expanded: true }} columns={accessors} />,
    )
    act(() => cell('b', 3).focus())
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(cell('c', 3)).toHaveFocus()
    expect(selectedCells().every((id) => /^[a-e]_/.test(id))).toBe(true)
    expect(copy().text).toBe('-5\n1')
  })

  it('keeps the ranges when the data changes', () => {
    const { rerender } = render(<Page data={[...tasks]} />)
    act(() =>
      table.setCellSelection([
        {
          anchorRowId: 'b',
          anchorColumnId: 'id',
          focusRowId: 'c',
          focusColumnId: 'team',
        },
      ]),
    )
    rerender(<Page data={[...tasks]} />)
    expect(selectedCells()).toEqual(['b_id', 'b_team', 'c_id', 'c_team'])
    // A row that is gone takes the range with it, until it is back.
    rerender(<Page data={tasks.slice(0, 2)} />)
    expect(selectedCells()).toEqual([])
    rerender(<Page data={tasks} />)
    expect(selectedCells()).toHaveLength(4)
  })

  it('clears on Escape first, and leaves the next one to the page', async () => {
    const onKeyDown = vi.fn<(isHandled: boolean) => void>()
    const listener = (event: KeyboardEvent) =>
      event.key === 'Escape' && onKeyDown(event.defaultPrevented)
    document.addEventListener('keydown', listener)
    const { user } = render(<Page />)
    act(() => cell('a', 2).focus())
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}{Escape}{Escape}')
    document.removeEventListener('keydown', listener)
    expect(selectedCells()).toEqual([])
    expect(onKeyDown.mock.calls).toEqual([[true], [false]])
  })

  it('does not run onRowClick for a click that adds cells', async () => {
    const onRowClick = vi.fn<() => void>()
    render(<Page view={{ onRowClick }} />)
    fireEvent.click(cell('a', 2), { ctrlKey: true })
    fireEvent.click(cell('a', 2), { shiftKey: true })
    expect(onRowClick).not.toHaveBeenCalled()
    fireEvent.click(cell('a', 2))
    expect(onRowClick).toHaveBeenCalledOnce()
  })
})

describe('where a range goes on from', () => {
  const actions = helper.display({ id: 'actions', cell: () => 'More' })

  it.each([
    ['checkboxes first', columns],
    ['actions last', [...accessors, actions]],
  ])('shrinks everything by one row, with %s', async (_name, columns) => {
    const { user } = render(<Page columns={columns} />)
    act(() => cell('b', 2).focus())
    await user.keyboard('{Control>}a{/Control}')
    expect(selectedCells()).toHaveLength(20)
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
    expect(selectedCells()).toHaveLength(16)
  })

  it('clears the ranges for a press on a cell without a value', async () => {
    const { user } = render(<Page />)
    act(() => cell('a', 2).focus())
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    fireEvent.pointerDown(cell('c', 1), { button: 0, ctrlKey: true })
    expect(selectedCells()).toHaveLength(2)
    fireEvent.pointerDown(cell('c', 1), { button: 0 })
    expect(selectedCells()).toEqual([])
  })

  it('clears the ranges when the arrows leave a focused checkbox', async () => {
    const { user } = render(<Page />)
    act(() => cell('a', 2).focus())
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    act(() => checkbox('b').focus())
    await user.keyboard('{ArrowDown}')
    expect(cell('c', 1)).toHaveFocus()
    expect(selectedCells()).toEqual([])
  })

  it('leaves Control and a click to the context menu on a Mac', () => {
    render(<Page />)
    const add = () => fireEvent.pointerDown(cell('a', 2), { button: 0, ctrlKey: true })
    const platform = vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
    add()
    expect(selectedCells()).toEqual([])
    platform.mockRestore()
    add()
    expect(selectedCells()).toEqual(['a_id'])
  })
})

describe('copying cells', () => {
  it('copies values that JSON can not hold', () => {
    const loop: Record<string, unknown> = {}
    loop.self = loop
    const { rerender } = render(<Page data={[{ ...tasks[0], tags: loop }]} />)
    act(() => cell('a', 5).focus())
    expect(copy().text).toBe('[object Object]')
    rerender(<Page data={[{ ...tasks[0], tags: { size: BigInt(1) } }]} />)
    expect(copy().text).toBe('[object Object]')
  })

  it.each([
    [' =1+1', true],
    ['\t@A1', true],
    ['\n+A1', true],
    [' -5', false],
    [' text', false],
  ])('keeps %j as text: %s', (team, isText) => {
    render(<Page data={[{ ...tasks[0], team }]} />)
    act(() => cell('a', 3).focus())
    expect(copy().html.includes('mso-number-format')).toBe(isText)
  })

  it('writes values that a spreadsheet can read', async () => {
    const { user } = render(<Page />)
    act(() => cell('a', 4).focus())
    await user.keyboard('{Control>}{Shift>}{ArrowDown}{/Shift}{/Control}')
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(copy().text).toBe('3\tx, y\n-5\ttrue\n1\t2026-01-02 03:04:05\n4\t\n2\t')
  })

  it('takes the text of a column from `exportValue`', () => {
    render(
      <Page
        columns={helper.columns([
          helper.display({
            id: 'summary',
            cell: ({ row }) => row.original.team,
            meta: { exportValue: (_value, row) => `${(row as Task).team} team` },
          }),
        ])}
      />,
    )
    act(() => cell('c', 1).focus())
    expect(copy().text).toBe('Blue team')
  })

  it('leaves the copy to the browser outside the values', () => {
    render(<Page />)
    expect(copy().isHandled).toBe(false)
    act(() => screen.getByRole('columnheader', { name: 'Team' }).focus())
    expect(copy().isHandled).toBe(false)
    act(() => cell('a', 1).focus())
    expect(copy().isHandled).toBe(false)
  })
})

describe('merged cells', () => {
  it('merges equal values in a table, and again after a sort', () => {
    render(<Page as='table' columns={merged} />)
    const spans = () =>
      [...document.querySelectorAll<HTMLTableCellElement>('tbody td[rowspan]')].map(
        (element) => `${element.textContent} ${element.rowSpan}`,
      )
    expect(spans()).toEqual(['Red 2', 'Blue 3'])
    expect(row('b').children).toHaveLength(2)
    // Shown as b, c, e, a, d.
    act(() => table.setSorting([{ id: 'points', desc: false }]))
    expect(spans()).toEqual(['Blue 2'])
    act(() => table.setGlobalFilter('Red'))
    expect(spans()).toEqual(['Red 2'])
  })

  it('merges across pages and pinned rows only where rows touch', () => {
    render(
      <Page
        as='table'
        columns={merged}
        initialState={{
          pagination: { pageIndex: 0, pageSize: 4 },
          rowPinning: { top: ['d'], bottom: [] },
        }}
      />,
    )
    expect(row('d').querySelector('[rowspan]')).toBeNull()
    expect(row('a').querySelector('[rowspan]')).toHaveAttribute('rowspan', '2')
    expect(row('c').querySelector('[rowspan]')).toBeNull()
  })

  it.each(['table', 'grid'] as const)('ends at an open panel in a %s', (as) => {
    render(
      <Page
        as={as}
        columns={[...merged, createExpandColumn<Features, Task>()]}
        getRowCanExpand={() => true}
        view={{ renderDetail: () => 'More' }}
      />,
    )
    const span = (id: string) => {
      const [first] = row(id).children
      return Number(first.getAttribute(as === 'grid' ? 'aria-rowspan' : 'rowspan'))
    }
    expect(span('c')).toBe(3)
    act(() => table.getRow('c').toggleExpanded())
    expect(span('c')).toBe(0)
    expect(span('d')).toBe(2)
    act(() => table.getRow('c').toggleExpanded())
    expect(span('c')).toBe(3)
  })

  it('covers columns, and stays in one area of pinned columns', () => {
    const wide = helper.columns([
      helper.accessor('team', {
        header: 'Team',
        spanColumns: ({ row: { original } }) => (original.id === 'a' ? 3 : 1),
      }),
      helper.accessor('id', { header: 'Id' }),
      helper.accessor('points', { header: 'Points' }),
    ])
    render(<Page as='table' columns={wide} />)
    expect(row('a').children).toHaveLength(1)
    expect(row('a').firstElementChild).toHaveAttribute('colspan', '3')
    act(() => table.setColumnPinning({ start: ['team', 'id'], end: [] }))
    expect(row('a').firstElementChild).toHaveAttribute('colspan', '2')
    act(() => table.setColumnVisibility({ id: false }))
    expect(row('a').children).toHaveLength(2)
  })

  it('moves focus to the cell that covers the focused one after a sort', async () => {
    render(<Page columns={merged} />)
    act(() => cell('c', 1).focus())
    // Shown as d, a, e, c, b.
    act(() => table.setSorting([{ id: 'points', desc: true }]))
    expect(cell('c', 1)).toBeNull()
    await waitFor(() => expect(cell('e', 1)).toHaveFocus())
    expect(cell('e', 1)).toHaveAttribute('tabindex', '0')
  })

  it('crosses a merged cell in one step', async () => {
    const { user } = render(<Page columns={merged} />)
    act(() => cell('d', 2).focus())
    await user.keyboard('{ArrowLeft}')
    expect(cell('c', 1)).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(cell('d', 2)).toHaveFocus()
    await user.keyboard('{ArrowLeft}{ArrowUp}')
    expect(cell('a', 1)).toHaveFocus()
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(copy().text).toBe('Red\ta\n\tb')
  })
})

describe('panels in a grid', () => {
  const panels = {
    columns: accessors,
    getRowCanExpand: () => true,
    initialState: { expanded: { a: true } },
    view: { renderDetail: () => 'More' },
  }
  const panel = () => document.querySelector<HTMLElement>('[data-detail] > *')

  it('keeps focus in a panel when the first column moves', async () => {
    render(<Page {...panels} />)
    act(() => panel()?.focus())
    act(() => table.setColumnOrder(['points', 'id', 'team', 'tags']))
    await waitFor(() => expect(panel()).toHaveFocus())
    expect(panel()).toHaveAttribute('tabindex', '0')
  })

  it('shows no panel without columns', () => {
    render(<Page {...panels} />)
    act(() => table.toggleAllColumnsVisible(false))
    expect(panel()).toBeNull()
    act(() => table.toggleAllColumnsVisible(true))
    expect(panel()).toHaveTextContent('More')
  })

  it('closes a panel when its row can no longer open', () => {
    const { rerender } = render(<Page {...panels} />)
    expect(panel()).toHaveTextContent('More')
    rerender(<Page {...panels} getRowCanExpand={() => false} />)
    expect(panel()).toBeNull()
  })

  it('counts panels and the footer with the rows on the server', () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    render(
      <Page
        {...panels}
        columns={helper.columns([helper.accessor('id', { footer: 'Total' })])}
        manualPagination
        rowCount={tasks.length}
        view={{
          ...panels.view,
          infiniteScroll: { hasMore: true, isLoading: false, onLoadMore: () => {} },
        }}
      />,
    )
    const rows = [...document.querySelectorAll('[aria-rowindex]')]
    expect(rows.at(-1)).toHaveTextContent('Total')
    expect(rows.at(-1)).toHaveAttribute('aria-rowindex', '8')
    expect(screen.getByRole('grid')).toHaveAttribute('aria-rowcount', '8')
    vi.unstubAllGlobals()
  })
})

it('does not run onRowClick for the row of a group', async () => {
  const onRowClick = vi.fn<(row: { id: string }) => void>()
  const { user } = render(
    <Page
      columns={accessors}
      initialState={{ grouping: ['team'], expanded: true }}
      view={{ onRowClick }}
    />,
  )
  const group = row('team:Red')
  expect(group).not.toHaveClass('cursor-pointer')
  await user.click(group.children[1])
  await user.keyboard('{Enter}')
  expect(onRowClick).not.toHaveBeenCalled()
  await user.click(cell('b', 2))
  expect(onRowClick.mock.calls.map(([{ id }]) => id)).toEqual(['b'])
})

describe.each(['table', 'grid'] as const)('a table in a panel of a %s', (as) => {
  afterEach(() => void vi.restoreAllMocks())
  const box = (x: number, y: number, width: number, height: number) =>
    DOMRect.fromRect({ x, y, width, height })
  const isNested = (element: Element) => !!element.closest('[data-inner]')

  function Inner({ columns }: Pick<PageProps, 'columns'>) {
    const table = useDataTable<Features, Task>({
      data: tasks,
      columns: columns ?? accessors,
      features,
      getRowId: ({ id }) => id,
    })
    return (
      <div data-inner=''>
        <DataTable table={table} />
      </div>
    )
  }

  it('does not count when a column is fitted to its content', async () => {
    const sized = helper.columns([
      helper.accessor('id', {
        header: ({ column }) => <DataTableFullHeader column={column} title='Id' />,
        // Covers the next column in the second row.
        spanColumns: ({ row }) => (row.id === 'b' ? 2 : 1),
      }),
      helper.accessor('team', { header: 'Team' }),
    ])
    render(
      <Page
        as={as}
        columns={sized}
        getRowCanExpand={() => true}
        initialState={{ expanded: { a: true } }}
        view={{ renderDetail: () => <Inner columns={sized} /> }}
      />,
    )
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const isMerged = this.closest('[data-row-id]')?.getAttribute('data-row-id') === 'b'
      return box(0, 0, isNested(this) ? 500 : isMerged ? 300 : 120, 40)
    })
    const [handle] = screen.getAllByRole('separator', { name: 'Resize id' })
    fireEvent.keyDown(handle, { key: 'Enter' })
    expect(table.store.get().columnSizing).toEqual({ id: 120 })
  })

  it('does not count when a row is dragged', () => {
    const onMove = vi.fn<(ids: string[]) => void>()
    function Rows() {
      const [data, setData] = useState(tasks)
      const [columns] = useState(() => [
        createRowOrderColumn<Features, Task>({
          onOrderChange(next) {
            onMove(next.map(({ id }) => id))
            setData(next)
          },
        }),
        ...accessors,
      ])
      return (
        <Page
          as={as}
          data={data}
          columns={columns}
          getRowCanExpand={() => true}
          initialState={{ expanded: { e: true } }}
          view={{ renderDetail: () => <Inner /> }}
        />
      )
    }
    render(<Rows />)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const id = this.getAttribute('data-row-id')
      if (!id) return box(0, 0, 500, 1000)
      return box(0, 'abcde'.indexOf(id) * 40 + (isNested(this) ? 600 : 0), 500, 40)
    })
    const handle = within(row('a')).getByRole('button', { name: 'Move row' })
    fireEvent.pointerDown(handle, { button: 0, clientX: 10, clientY: 20, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 10, clientY: 60, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 10, clientY: 110, pointerId: 1 })
    fireEvent.pointerUp(document, { clientX: 10, clientY: 110, pointerId: 1 })
    expect(onMove).toHaveBeenCalledWith(['b', 'c', 'a', 'd', 'e'])
  })
})
