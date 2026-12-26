import { act, screen, within } from '@testing-library/react'
import {
  type ComponentProps,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { booleanEditor } from '@/registry/components/shadcntable/editors/boolean-editor'
import { dateEditor } from '@/registry/components/shadcntable/editors/date-editor'
import { numberEditor } from '@/registry/components/shadcntable/editors/number-editor'
import { selectEditor } from '@/registry/components/shadcntable/editors/select-editor'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { editing } from '@/registry/components/shadcntable/features/editing'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import {
  cellEditingExtension,
  cellEditingGrid,
} from '@/registry/components/shadcntable/grid/cell-editing'
import { cellSelectionExtension } from '@/registry/components/shadcntable/grid/cell-selection'
import { createGridPrimitive } from '@/registry/components/shadcntable/grid/primitive'
import type { CellsChangeHandler } from '@/registry/components/shadcntable/lib/cell-changes'
import {
  type StandardSchema,
  checkDraft,
} from '@/registry/components/shadcntable/lib/editor'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import { useCellHistory } from '@/registry/components/shadcntable/lib/use-cell-history'
import {
  type UseDataTableOptions,
  useDataTable,
} from '@/registry/components/shadcntable/use-data-table'
import { useServerTable } from '@/registry/components/shadcntable/use-server-table'
import { fireEvent, render } from '@/vitest.utils'

interface Task {
  id: string
  name: string
  points: number | null
  status: string
  due: Date | null
  done: boolean
}

const tasks: Task[] = [
  {
    id: 'a',
    name: 'Ann',
    points: 3,
    status: 'open',
    due: new Date(2026, 2, 4, 9, 30),
    done: false,
  },
  { id: 'b', name: 'Bob', points: 1, status: 'closed', due: null, done: true },
  { id: 'c', name: 'Cas', points: 2, status: 'open', due: null, done: false },
]

const features = dataTableFeatures(fullFeatures, cellSelection, editing)
type Features = typeof features
type Options = UseDataTableOptions<Features, Task>

const required: StandardSchema = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate(value) {
      if (value === 'throw') throw new Error('broken')
      return value === '' ? { issues: [{ message: 'Enter a name.' }] } : { value }
    },
  },
}

const helper = createDataTableColumnHelper<Features, Task>()
const columns = helper.columns([
  helper.accessor('id', { header: 'Id' }),
  helper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', editor: textEditor({ schema: required }) },
  }),
  helper.accessor('points', {
    header: 'Points',
    meta: {
      label: 'Points',
      editor: numberEditor<Task>({ canEdit: ({ id }) => id !== 'c' }),
    },
  }),
  helper.accessor('status', {
    header: 'Status',
    meta: {
      label: 'Status',
      editor: selectEditor({
        options: [
          { label: 'Open', value: 'open' },
          { label: 'Closed', value: 'closed' },
        ],
      }),
    },
  }),
  helper.accessor('due', {
    header: 'Due',
    cell: ({ getValue }) => getValue()?.toISOString() ?? 'none',
    meta: { label: 'Due', editor: dateEditor() },
  }),
  helper.accessor('done', {
    header: 'Done',
    meta: {
      label: 'Done',
      editor: booleanEditor<Task>({ canEdit: ({ id }) => id !== 'c' }),
    },
  }),
])

const onCellsChange = vi.fn<CellsChangeHandler>()
let table: DataTableInstance<Features, Task>
const bothGrid = createGridPrimitive(cellSelectionExtension, cellEditingExtension)

interface PageProps extends Partial<Options> {
  grid?: ComponentProps<typeof DataGrid<Features, Task>>['grid']
}

function Page({ grid = cellEditingGrid, ...options }: PageProps) {
  const [data, setData] = useState(tasks)
  const instance = useDataTable<Features, Task>({
    data,
    columns,
    features,
    getRowId: ({ id }) => id,
    onCellsChange(changes) {
      const saving = onCellsChange(changes)
      const apply = () =>
        setData((rows) =>
          rows.map((row) =>
            changes
              .filter(({ rowId }) => rowId === row.id)
              .reduce(
                (next, { columnId, value }) => ({ ...next, [columnId]: value }),
                row,
              ),
          ),
        )
      return saving ? saving.then(apply) : apply()
    },
    ...options,
  })
  const history = useCellHistory(instance)
  useLayoutEffect(() => {
    table = instance
  })
  return (
    <>
      <button disabled={!history.canUndo} onClick={history.undo}>
        Undo
      </button>
      <button disabled={!history.canRedo} onClick={history.redo}>
        Redo
      </button>
      <DataGrid table={instance} grid={grid} aria-label='Tasks' />
    </>
  )
}

const getCell = (rowId: string, columnId: string) => {
  const element = document.querySelector<HTMLElement>(
    `[data-row-id="${rowId}"] [aria-colindex="${columns.findIndex((column) => 'accessorKey' in column && column.accessorKey === columnId) + 1}"]`,
  )
  if (!element) throw new Error(`No cell ${rowId} ${columnId}`)
  return element
}
const focusCell = (rowId: string, columnId: string) =>
  act(() => getCell(rowId, columnId).focus())
const field = () => screen.getByRole<HTMLInputElement>('textbox')

const message = () => document.querySelector('[data-slot=data-grid-message]')

beforeEach(() => {
  onCellsChange.mockReset()
})

describe('opening and closing', () => {
  it.each(['{Enter}', '{F2}'])('opens with %s and saves with Enter', async (key) => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard(key)
    expect(field()).toHaveFocus()
    expect(field()).toHaveValue('Ann')
    expect(field()).toHaveAccessibleName('Name')
    await user.keyboard('a{Enter}')
    expect(onCellsChange).toHaveBeenCalledExactlyOnceWith([
      { rowId: 'a', columnId: 'name', value: 'Anna', previousValue: 'Ann' },
    ])
    expect(getCell('a', 'name')).toHaveTextContent('Anna')
    expect(getCell('b', 'name')).toHaveFocus()
  })

  it('starts empty when someone types, and Escape puts the value back', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('x')
    expect(field()).toHaveValue('x')
    await user.keyboard('{Escape}')
    expect(getCell('a', 'name')).toHaveFocus()
    expect(getCell('a', 'name')).toHaveTextContent('Ann')
    expect(onCellsChange).not.toHaveBeenCalled()
  })

  it('opens with a double click, and saves when the focus leaves', async () => {
    const { user } = render(<Page />)
    await user.click(getCell('a', 'name'))
    expect(screen.queryByRole('textbox')).toBeNull()
    await user.dblClick(getCell('a', 'name'))
    await user.keyboard('a')
    await user.click(getCell('c', 'id'))
    expect(onCellsChange).toHaveBeenCalledOnce()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('goes to the next cell with Tab, and back with Shift+Tab', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('{Enter}a{Tab}')
    expect(getCell('a', 'points')).toHaveFocus()
    await user.keyboard('4{Shift>}{Tab}{/Shift}')
    expect(getCell('a', 'name')).toHaveFocus()
    expect(onCellsChange).toHaveBeenCalledTimes(2)
  })

  it('wraps to the next row after the last column', async () => {
    const { user } = render(<Page columns={columns.slice(0, 2)} />)
    focusCell('a', 'name')
    await user.keyboard('{Enter}{Tab}')
    expect(getCell('b', 'id')).toHaveFocus()
    expect(onCellsChange).not.toHaveBeenCalled()
  })

  it('leaves the Enter of an input method alone', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('{Enter}')
    fireEvent.keyDown(field(), { key: 'Enter', isComposing: true })
    expect(field()).toBeInTheDocument()
  })

  it('keeps a cell without an editor read-only', async () => {
    const { user } = render(<Page />)
    for (const [row, column] of [
      ['a', 'id'],
      ['c', 'points'],
    ]) {
      focusCell(row, column)
      await user.keyboard('{Enter}5')
      await user.dblClick(getCell(row, column))
    }
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(getCell('a', 'id')).toHaveAttribute('aria-readonly', 'true')
    expect(getCell('c', 'points')).toHaveAttribute('aria-readonly', 'true')
    expect(getCell('a', 'points')).not.toHaveAttribute('aria-readonly')
  })

  it('is read-only without `onCellsChange`', async () => {
    const { user } = render(<Page onCellsChange={undefined} />)
    focusCell('a', 'name')
    await user.keyboard('{Enter}x')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(within(getCell('a', 'done')).getByRole('checkbox')).toBeDisabled()
  })

  it('follows `onCellsChange` when it comes later', () => {
    const plain = helper.columns([
      helper.accessor('done', { meta: { label: 'Done', editor: booleanEditor() } }),
    ])
    const { rerender } = render(<Page columns={plain} onCellsChange={undefined} />)
    const [checkbox] = screen.getAllByRole('checkbox')
    expect(checkbox).toBeDisabled()
    rerender(<Page columns={plain} />)
    expect(checkbox).toBeEnabled()
  })
})

describe('wrong values', () => {
  it('keeps the value and says why', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('{Enter}')
    await user.clear(field())
    await user.keyboard('{Enter}')
    expect(field()).toHaveFocus()
    expect(field()).toBeInvalid()
    expect(field()).toHaveAccessibleDescription('Enter a name.')
    expect(message()).toHaveTextContent('Enter a name.')
    await user.keyboard('B')
    expect(field()).toBeValid()
    await user.keyboard('{Enter}')
    expect(getCell('a', 'name')).toHaveTextContent('B')
  })

  it('stays open when the focus leaves, and comes first', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'points')
    await user.keyboard('4x')
    await user.click(getCell('b', 'id'))
    expect(field()).toHaveValue('4x')
    expect(message()).toHaveTextContent('Enter a number.')
    await user.dblClick(getCell('b', 'name'))
    expect(field()).toHaveValue('4x')
    expect(field()).toHaveFocus()
    // What is typed on another cell isn't for this field.
    focusCell('b', 'name')
    await user.keyboard('z')
    expect(field()).toHaveValue('4x')
    expect(field()).toHaveFocus()
  })

  it('says so when the schema throws, and keeps the editor open', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('throw{Enter}')
    expect(field()).toHaveValue('throw')
    expect(message()).toHaveTextContent('Could not check this value.')
    expect(onCellsChange).not.toHaveBeenCalled()
  })

  it('waits for a schema that is async', async () => {
    let answer = (
      _result: Awaited<ReturnType<StandardSchema['~standard']['validate']>>,
    ) => {}
    const editor = textEditor({
      schema: {
        '~standard': {
          version: 1,
          vendor: 'test',
          validate: () => new Promise((resolve) => (answer = resolve)),
        },
      },
    })
    const { user } = render(
      <Page columns={helper.columns([helper.accessor('name', { meta: { editor } })])} />,
    )
    const first = document.querySelector<HTMLElement>('[data-row-id=a] [role=gridcell]')
    act(() => first?.focus())
    await user.keyboard('x{Enter}')
    expect(field()).toHaveValue('x')
    await act(async () => answer({ issues: [{ message: 'Taken' }] }))
    expect(message()).toHaveTextContent('Taken')
    await user.keyboard('y{Enter}')
    await act(async () => answer({ value: 'XY' }))
    expect(first).toHaveTextContent('XY')
  })

  it('keeps the focus in the grid when an async check ends later', async () => {
    let answer = () => {}
    const editor = textEditor({
      schema: {
        '~standard': {
          version: 1,
          vendor: 'test',
          validate: (value) =>
            new Promise((resolve) => (answer = () => resolve({ value }))),
        },
      },
    })
    const { user } = render(
      <Page columns={helper.columns([helper.accessor('name', { meta: { editor } })])} />,
    )
    const [first, second] = document.querySelectorAll<HTMLElement>('[role=gridcell]')
    act(() => first.focus())
    await user.keyboard('x')
    await user.dblClick(second)
    expect(field()).toHaveValue('x')
    await act(async () => answer())
    expect(first).toHaveTextContent('x')
    expect(first).toHaveFocus()
  })
})

describe('kinds of cells', () => {
  it('saves numbers and empties', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'points')
    await user.keyboard('1,234.5{Enter}')
    expect(onCellsChange.mock.lastCall?.[0][0].value).toBe(1234.5)
    await user.keyboard('{F2}{Backspace}{Enter}')
    expect(onCellsChange.mock.lastCall?.[0][0].value).toBeNull()
  })

  it.each([
    ['en', '-1,234.50', -1234.5],
    ['en', '1,5', undefined],
    ['en', '1.2.3', undefined],
    ['de', '1.234,5', 1234.5],
    ['de', '1.5', undefined],
    ['fr', '1 234,5', 1234.5],
    ['fr', '1 5', undefined],
    ['en', '1 5', undefined],
    ['en', ' 15 ', 15],
    ['en', '12e3', undefined],
  ])('reads numbers in %s: %s', (lang, text, value) => {
    document.documentElement.lang = lang
    const result = checkDraft(numberEditor(), text, null)
    document.documentElement.lang = 'en'
    expect(result).toEqual(value === undefined ? { error: 'notANumber' } : { value })
  })

  it('toggles yes and no with Space or a click', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'done')
    await user.keyboard(' ')
    const checkbox = within(getCell('a', 'done')).getByRole('checkbox', { name: 'Done' })
    expect(checkbox).toBeChecked()
    await user.click(checkbox)
    expect(checkbox).not.toBeChecked()
    expect(onCellsChange).toHaveBeenCalledTimes(2)
    expect(within(getCell('c', 'done')).getByRole('checkbox')).toBeDisabled()
  })

  it('picks an option', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'status')
    await user.keyboard('{Enter}')
    await user.click(await screen.findByRole('option', { name: 'Closed' }))
    expect(onCellsChange.mock.lastCall?.[0][0].value).toBe('closed')
    expect(getCell('a', 'status')).toHaveTextContent('closed')
    expect(getCell('a', 'status')).toHaveFocus()
  })

  it('picks a day and keeps the time', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'due')
    await user.keyboard('{Enter}')
    await user.click(await screen.findByRole('gridcell', { name: /March 6/ }))
    expect(onCellsChange.mock.lastCall?.[0][0].value).toEqual(new Date(2026, 2, 6, 9, 30))
    expect(getCell('a', 'due')).toHaveFocus()
  })

  it('keeps text dates as text', () => {
    expect(checkDraft(dateEditor(), '2026-03-06', '2026-03-04')).toEqual({
      value: '2026-03-06',
    })
    expect(checkDraft(dateEditor({ emptyAs: 'text' }), '2026-03-06', null)).toEqual({
      value: '2026-03-06',
    })
    expect(checkDraft(dateEditor(), '2026-03-06', null)).toEqual({
      value: new Date(2026, 2, 6),
    })
  })
})

describe('saving', () => {
  it('puts the old value back when a save fails, and says so', async () => {
    let reject = () => {}
    onCellsChange.mockImplementation(
      () => new Promise((_resolve, fail) => (reject = () => fail(new Error('no')))),
    )
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('x{Enter}')
    expect(getCell('a', 'name')).toHaveTextContent('x')
    await act(async () => reject())
    expect(getCell('a', 'name')).toHaveTextContent('Ann')
    expect(getCell('a', 'name')).toHaveTextContent(
      'Could not save. The old value is back.',
    )
    await vi.waitFor(() =>
      expect(
        [...document.querySelectorAll('[aria-live=assertive]')]
          .map((e) => e.textContent)
          .join(),
      ).toContain('Could not save'),
    )
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    await user.click(getCell('b', 'id'))
    expect(getCell('a', 'name')).toHaveTextContent(/^Ann$/)
  })

  it('keeps showing the saved value, also long after the save', async () => {
    vi.useFakeTimers()
    let resolve = () => {}
    onCellsChange.mockImplementation(() => new Promise<void>((done) => (resolve = done)))
    render(<Page />)
    act(() => {
      void table.cellChanges.change([{ rowId: 'a', columnId: 'name', value: 'x' }])
    })
    // The whole table draws while it saves.
    act(() => table.setSorting([{ id: 'name', desc: true }]))
    await act(async () => resolve())
    expect(getCell('a', 'name')).toHaveTextContent('x')
    act(() => void vi.advanceTimersByTime(5000))
    expect(getCell('a', 'name')).toHaveTextContent('x')
  })

  it('undoes and redoes with keys and buttons', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('x{Enter}y{Enter}')
    await user.keyboard('{Control>}z{/Control}')
    expect(getCell('b', 'name')).toHaveTextContent('Bob')
    expect(getCell('b', 'name')).toHaveFocus()
    await user.keyboard('{Control>}z{/Control}')
    expect(getCell('a', 'name')).toHaveTextContent('Ann')
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    expect(getCell('a', 'name')).toHaveTextContent('x')
    await user.keyboard('{Control>}y{/Control}')
    expect(getCell('b', 'name')).toHaveTextContent('y')
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(getCell('b', 'name')).toHaveTextContent('Bob')
    await user.click(screen.getByRole('button', { name: 'Redo' }))
    expect(getCell('b', 'name')).toHaveTextContent('y')
  })

  it('leaves undo in an open field to the browser', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('x{Enter}y{Control>}z{/Control}')
    expect(getCell('a', 'name')).toHaveTextContent('x')
    expect(onCellsChange).toHaveBeenCalledOnce()
  })
})

describe('with other features', () => {
  it('follows a row that moves after its save', async () => {
    const { user } = render(
      <Page initialState={{ sorting: [{ id: 'name', desc: false }] }} />,
    )
    focusCell('a', 'name')
    await user.keyboard('Zed{Enter}')
    const ids = [...document.querySelectorAll('[data-row-id]')].map((row) =>
      row.getAttribute('data-row-id'),
    )
    expect(ids).toEqual(['b', 'c', 'a'])
    expect(getCell('b', 'name')).toHaveFocus()
  })

  it('keeps what was typed when the rows are sorted', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('x')
    act(() => table.setSorting([{ id: 'name', desc: true }]))
    expect(field()).toHaveValue('x')
  })

  it('keeps what was typed when a filter hides the row', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('x')
    act(() => table.setColumnFilters([{ id: 'status', value: ['closed'] }]))
    expect(screen.queryByRole('textbox')).toBeNull()
    act(() => table.setColumnFilters([]))
    expect(field()).toHaveValue('x')
    // Another cell saves it, also while it is hidden.
    act(() => table.setColumnFilters([{ id: 'status', value: ['closed'] }]))
    focusCell('b', 'name')
    await user.keyboard('y{Enter}')
    expect(onCellsChange.mock.calls.map(([[change]]) => change.value)).toEqual(['x', 'y'])
  })

  it('keeps the total row read-only', async () => {
    const totals = helper.columns([
      helper.accessor('points', {
        footer: 'Total',
        meta: { label: 'Points', editor: numberEditor() },
      }),
    ])
    const { user } = render(<Page columns={totals} />)
    const total = screen
      .getAllByText('Total')
      .map((element) => element.closest<HTMLElement>('[role=gridcell]'))
      .find(Boolean)
    act(() => total?.focus())
    expect(total).toHaveFocus()
    await user.keyboard('{Enter}5')
    await user.dblClick(total!)
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('stays on its page', async () => {
    const { user } = render(
      <Page initialState={{ pagination: { pageIndex: 1, pageSize: 1 } }} />,
    )
    focusCell('b', 'name')
    await user.keyboard('x{Enter}')
    await act(async () => {})
    expect(getCell('b', 'name')).toHaveTextContent('x')
    act(() => table.setSorting([{ id: 'id', desc: true }]))
    await act(async () => {})
    expect(table.store.get().pagination.pageIndex).toBe(0)
  })

  it('changes every row of a merged cell', async () => {
    const merged = helper.columns([
      helper.accessor('status', {
        spanRows: () => true,
        meta: { editor: textEditor() },
      }),
    ])
    const { user } = render(<Page columns={merged} />)
    const cell = document.querySelector<HTMLElement>('[role=gridcell][aria-rowspan]')
    act(() => cell?.focus())
    await user.keyboard('x{Enter}')
    expect(onCellsChange.mock.lastCall?.[0]).toHaveLength(3)
  })

  it('keeps group rows read-only', async () => {
    const { user } = render(<Page initialState={{ grouping: ['status'] }} />)
    const cells = document.querySelectorAll<HTMLElement>('[role=gridcell]')
    act(() => cells[1].focus())
    await user.keyboard('{Enter}x')
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('works next to cell selection', async () => {
    const { user } = render(<Page grid={bothGrid} />)
    focusCell('a', 'name')
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(table.getSelectedCellCount()).toBe(2)
    focusCell('a', 'name')
    // Never ends, so the data still has the old value.
    onCellsChange.mockReturnValue(new Promise(() => {}))
    await user.keyboard('x{Enter}')
    expect(getCell('a', 'name')).toHaveTextContent('x')
    const setData = vi.fn()
    const copy = new Event('copy', { bubbles: true, cancelable: true })
    getCell('a', 'name').dispatchEvent(
      Object.assign(copy, { clipboardData: { setData } }),
    )
    expect(setData).toHaveBeenCalledWith('text/plain', 'x\nBob')
  })

  it('draws no cell in the other rows, and no other column', async () => {
    const draws: string[] = []
    const counted = helper.columns([
      helper.accessor('id', {
        cell: ({ row }) => {
          draws.push(`${row.id} id`)
          return row.id
        },
      }),
      helper.accessor('name', {
        cell: ({ row, getValue }) => {
          draws.push(`${row.id} name`)
          return getValue()
        },
        meta: { editor: textEditor() },
      }),
    ])
    const { user } = render(<Page columns={counted} />)
    act(() => document.querySelectorAll<HTMLElement>('[role=gridcell]')[1].focus())
    draws.length = 0
    await user.keyboard('{Enter}')
    expect(field()).toHaveFocus()
    await user.keyboard('bcd')
    expect(draws).toEqual([])
    await user.keyboard('{Enter}')
    expect(draws).not.toHaveLength(0)
    // The data changed, so the row that was saved draws again.
    expect(draws.filter((draw) => !draw.startsWith('a '))).toEqual([])
  })
})

describe('server data', () => {
  let rows: Task[]
  const serverColumns = columns.slice(0, 2)

  /** Has one row on a page, and gets the page again after a save. */
  function ServerPage() {
    const { request, getTableOptions } = useServerTable({
      columns: serverColumns,
      initialState: { pageSize: 1 },
    })
    const [response, setResponse] = useState({ rows: [rows[0]], rowCount: 3 })
    const latest = useRef(request)
    const load = useCallback(async () => {
      await Promise.resolve()
      if (!('page' in latest.current)) return
      const index = latest.current.page - 1
      setResponse({ rows: [{ ...rows[index] }], rowCount: 3 })
    }, [])
    useEffect(() => {
      latest.current = request
      void load()
    }, [request, load])
    const instance = useDataTable<Features, Task>({
      columns: serverColumns,
      features,
      getRowId: ({ id }) => id,
      ...getTableOptions(response),
      async onCellsChange(changes) {
        await onCellsChange(changes)
        for (const { rowId, value } of changes) {
          // This server changes what it gets.
          const name = String(value).trim()
          rows = rows.map((row) => (row.id === rowId ? { ...row, name } : row))
        }
        await load()
      },
    })
    useLayoutEffect(() => {
      table = instance
    })
    return <DataGrid table={instance} grid={cellEditingGrid} aria-label='Tasks' />
  }
  const goToPage = (index: number) => act(async () => table.setPageIndex(index))

  beforeEach(() => {
    rows = tasks
  })

  it('shows the answer of the server, on the same page', async () => {
    const { user } = render(<ServerPage />)
    await goToPage(1)
    focusCell('b', 'name')
    await user.keyboard('x {Enter}')
    await act(async () => {})
    expect(getCell('b', 'name').textContent).toBe('x')
    expect(table.store.get().pagination.pageIndex).toBe(1)
  })

  it('puts the old value back when a save fails after the page has changed', async () => {
    let reject = () => {}
    onCellsChange.mockImplementation(
      () => new Promise((_resolve, fail) => (reject = () => fail(new Error('no')))),
    )
    const { user } = render(<ServerPage />)
    focusCell('a', 'name')
    await user.keyboard('x{Enter}')
    await goToPage(1)
    expect(getCell('b', 'name')).toHaveTextContent(/^Bob$/)
    await act(async () => reject())
    await goToPage(0)
    expect(getCell('a', 'name')).toHaveTextContent(/^AnnCould not save/)
  })

  it('undoes a change on another page', async () => {
    const { user } = render(<ServerPage />)
    focusCell('a', 'name')
    await user.keyboard('x{Enter}')
    await goToPage(1)
    focusCell('b', 'name')
    await user.keyboard('{Control>}z{/Control}')
    expect(onCellsChange).toHaveBeenLastCalledWith([
      { rowId: 'a', columnId: 'name', value: 'Ann', previousValue: 'x' },
    ])
    await goToPage(0)
    expect(getCell('a', 'name')).toHaveTextContent(/^Ann$/)
  })
})
