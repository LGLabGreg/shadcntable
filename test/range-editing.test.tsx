import { act, screen, waitFor, within } from '@testing-library/react'
import { useLayoutEffect, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableBulkEdit } from '@/registry/components/shadcntable/data-table-bulk-edit'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableStatusBar } from '@/registry/components/shadcntable/data-table-status-bar'
import { booleanEditor } from '@/registry/components/shadcntable/editors/boolean-editor'
import { dateEditor } from '@/registry/components/shadcntable/editors/date-editor'
import { numberEditor } from '@/registry/components/shadcntable/editors/number-editor'
import { selectEditor } from '@/registry/components/shadcntable/editors/select-editor'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { rangeEditing } from '@/registry/components/shadcntable/features/range-editing'
import type { SelectionTable } from '@/registry/components/shadcntable/grid/copy-cells'
import {
  fillCells,
  fillSelection,
  pasteCells,
} from '@/registry/components/shadcntable/grid/edit-cells'
import { rangeEditingGrid } from '@/registry/components/shadcntable/grid/range-editing'
import type { CellsChangeHandler } from '@/registry/components/shadcntable/lib/cell-changes'
import {
  type DataTableEditor,
  type StandardSchema,
  checkText,
} from '@/registry/components/shadcntable/lib/editor'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
  narrowFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import { useCellHistory } from '@/registry/components/shadcntable/lib/use-cell-history'
import { useUnsavedChanges } from '@/registry/components/shadcntable/lib/use-unsaved-changes'
import { useCellClipboard } from '@/registry/components/shadcntable/use-cell-clipboard'
import {
  type UseDataTableOptions,
  useDataTable,
} from '@/registry/components/shadcntable/use-data-table'
import { fireEvent, render } from '@/vitest.utils'

interface Task {
  id: string
  name: string
  points: number | null
  bonus: number | null
  status: string | null
  due: Date | null
  done: boolean
}

const tasks: Task[] = ['a', 'b', 'c', 'd', 'e'].map((id, index) => ({
  id,
  name: `Task ${id}`,
  points: index + 1,
  bonus: (index + 1) / 10,
  status: index % 2 ? 'closed' : 'open',
  due: null,
  done: false,
}))

const features = dataTableFeatures(fullFeatures, rangeEditing)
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
const options = [
  { label: 'Open', value: 'open' },
  { label: 'Closed', value: 'closed' },
]

const helper = createDataTableColumnHelper<Features, Task>()
const columns = helper.columns([
  createSelectionColumn<Features, Task>(),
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
  helper.accessor('bonus', {
    header: 'Bonus',
    meta: { label: 'Bonus', editor: numberEditor() },
  }),
  helper.accessor('status', {
    header: 'Status',
    meta: { label: 'Status', editor: selectEditor({ options }) },
  }),
  helper.accessor('due', {
    header: 'Due',
    cell: ({ getValue }) => getValue()?.toDateString() ?? 'none',
    meta: { label: 'Due', editor: dateEditor() },
  }),
  helper.accessor('done', {
    header: 'Done',
    meta: { label: 'Done', editor: booleanEditor() },
  }),
])

const onCellsChange = vi.fn<CellsChangeHandler>()
let table: DataTableInstance<Features, Task>
let clipboard: ReturnType<typeof useCellClipboard>

function Page(props: Partial<Options>) {
  'use no memo'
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
    ...props,
  })
  const history = useCellHistory(instance)
  const unsaved = useUnsavedChanges(instance)
  const cells = useCellClipboard(instance)
  useLayoutEffect(() => {
    table = instance
    clipboard = cells
  })
  return (
    <>
      <button disabled={!history.canUndo} onClick={history.undo}>
        Undo
      </button>
      <button disabled={unsaved.count === 0 || unsaved.isSaving} onClick={unsaved.save}>
        Save {unsaved.count}
      </button>
      <button disabled={unsaved.count === 0} onClick={unsaved.discard}>
        Discard
      </button>
      <DataTableBulkEdit table={instance} />
      <DataGrid table={instance} grid={rangeEditingGrid} aria-label='Tasks' />
      <DataTableStatusBar table={instance} />
    </>
  )
}

const getCell = (rowId: string, columnId: string) => {
  const index = table.getColumn(columnId)?.getIndex() ?? -1
  const element = document.querySelector<HTMLElement>(
    `[data-row-id="${rowId}"] [aria-colindex="${index + 1}"]`,
  )
  if (!element) throw new Error(`No cell ${rowId} ${columnId}`)
  return element
}
const focusCell = (rowId: string, columnId: string) =>
  act(() => getCell(rowId, columnId).focus())
/** Selects from one cell to another, such as `a:points` and `c:bonus`. */
const select = (from: string, to = from) => {
  const [anchorRowId, anchorColumnId] = from.split(':')
  const [focusRowId, focusColumnId] = to.split(':')
  act(() => {
    getCell(anchorRowId, anchorColumnId).focus()
    table.setCellSelection([{ anchorRowId, anchorColumnId, focusRowId, focusColumnId }])
  })
}
const column = (columnId: string) =>
  table.getCoreRowModel().rows.map((row) => row.getValue(columnId))
const narrow = () => narrowFeatures<SelectionTable>(table)
const announced = () =>
  [...document.querySelectorAll('[aria-live]')].map((node) => node.textContent).join(' ')

async function fire(type: 'copy' | 'cut' | 'paste', data: Record<string, string> = {}) {
  const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
    clipboardData: {
      setData: (kind: string, text: string) => (data[kind] = text),
      getData: (kind: string) => data[kind] ?? '',
    },
  })
  await act(async () => {
    ;(document.activeElement ?? document.body).dispatchEvent(event)
  })
  return { data, isHandled: event.defaultPrevented }
}
const paste = (text: string, html?: string) =>
  fire('paste', { 'text/plain': text, ...(html && { 'text/html': html }) })

beforeEach(() => {
  onCellsChange.mockReset()
})

describe('pasting', () => {
  it('pastes a block at the active cell, in the type of each column', async () => {
    render(<Page />)
    focusCell('a', 'name')
    await paste(
      'One\t1,234.5\t€7\tClosed\t2026-03-14\tyes\r\n"Two\nlines"\t\t8\topen\t3/15/2026\tno\r\n',
    )
    expect(onCellsChange).toHaveBeenCalledOnce()
    expect(table.getRow('a').original).toEqual({
      id: 'a',
      name: 'One',
      points: 1234.5,
      bonus: 7,
      status: 'closed',
      due: new Date(2026, 2, 14),
      done: true,
    })
    expect(table.getRow('b').original).toMatchObject({
      name: 'Two\nlines',
      points: null,
      bonus: 8,
      status: 'open',
      due: new Date(2026, 2, 15),
    })
    await waitFor(() => expect(announced()).toContain('12 cells pasted'))
    expect(table.getSelectedCellIds()).toHaveLength(12)
  })

  it('fills the whole selection with one value, and repeats a block', async () => {
    render(<Page />)
    select('a:bonus', 'd:bonus')
    await paste('9')
    expect(column('bonus')).toEqual([9, 9, 9, 9, 0.5])
    select('a:bonus', 'd:bonus')
    await paste('1\n2')
    expect(column('bonus')).toEqual([1, 2, 1, 2, 0.5])
    select('a:bonus', 'c:bonus')
    await paste('5\n6')
    expect(column('bonus')).toEqual([5, 6, 1, 2, 0.5])
  })

  it('marks what does not fit, says why, and pastes the rest', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await paste('One\tx\nthrow\t5\nThree\t6')
    expect(column('name')).toEqual(['One', 'Task b', 'Three', 'Task d', 'Task e'])
    expect(column('points')).toEqual([1, 5, 3, 4, 5])
    expect(getCell('a', 'points')).toHaveAttribute('data-invalid')
    expect(getCell('a', 'points')).toHaveTextContent('Enter a number.')
    expect(getCell('b', 'name')).toHaveTextContent('Could not check this value.')
    // c:points is read-only, so it has no mark.
    expect(getCell('c', 'points')).not.toHaveAttribute('data-invalid')
    await waitFor(() => expect(announced()).toContain('3 cells pasted, 3 not'))
    focusCell('a', 'points')
    await user.keyboard('{Escape}')
    expect(getCell('a', 'points')).not.toHaveAttribute('data-invalid')
  })

  it('leaves out hidden columns, columns without data and rows past the end', async () => {
    render(<Page initialState={{ columnVisibility: { points: false } }} />)
    focusCell('d', 'name')
    await paste('D\t10\nE\t11\nF\t12')
    expect(column('name').slice(3)).toEqual(['D', 'E'])
    expect(column('bonus').slice(3)).toEqual([10, 11])
    expect(column('points')).toEqual([1, 2, 3, 4, 5])
    await waitFor(() => expect(announced()).toContain('4 cells pasted, 2 not'))
  })

  it('hands rows past the end to the app', async () => {
    const onRowsPaste = vi.fn()
    render(<Page onRowsPaste={onRowsPaste} />)
    focusCell('e', 'name')
    await paste('E\t11\nF\t12\nG\tx')
    expect(onRowsPaste).toHaveBeenCalledExactlyOnceWith([
      { name: 'F', points: 12 },
      { name: 'G' },
    ])
    expect(table.getRow('e').original).toMatchObject({ name: 'E', points: 11 })
    await waitFor(() => expect(announced()).toContain('5 cells pasted, 1 not'))
  })

  it('skips group rows and the total row', async () => {
    render(<Page initialState={{ grouping: ['status'], expanded: true }} />)
    const [group] = table.getRowsInDisplayOrder()
    expect(group.getIsGrouped()).toBe(true)
    focusCell('a', 'bonus')
    await paste('1\n2\n3\n4\n5\n6')
    // Rows a, c, e are open. Rows b, d are closed.
    expect(column('bonus')).toEqual([1, 4, 2, 5, 3])
  })

  it('writes a merged cell once, in all of its rows', async () => {
    const merged = helper.columns([
      helper.accessor('id', { header: 'Id' }),
      helper.accessor('done', {
        header: 'Done',
        spanRows: true,
        meta: { label: 'Done', editor: textEditor() },
      }),
    ])
    render(<Page columns={merged} />)
    focusCell('a', 'done')
    await paste('x')
    expect(onCellsChange.mock.lastCall?.[0]).toHaveLength(5)
    expect(new Set(column('done'))).toEqual(new Set(['x']))
  })

  it('follows the sorted rows, on every page', async () => {
    render(
      <Page
        initialState={{
          sorting: [{ id: 'id', desc: true }],
          pagination: { pageIndex: 0, pageSize: 2 },
        }}
      />,
    )
    focusCell('d', 'bonus')
    await paste('1\n2\n3')
    expect(column('bonus')).toEqual([0.1, 3, 2, 1, 0.5])
  })

  it('leaves a paste in an open field to the browser', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'name')
    await user.keyboard('{Enter}')
    expect((await paste('x\ty')).isHandled).toBe(false)
    expect(onCellsChange).not.toHaveBeenCalled()
  })

  it('keeps an empty cell at the end of what a grid copied', async () => {
    const { user } = render(<Page />)
    select('b:points')
    await user.keyboard('{Delete}')
    select('a:points', 'b:points')
    const { data } = await fire('copy')
    select('d:points', 'e:points')
    await fire('paste', data)
    expect(column('points')).toEqual([1, null, 3, 1, null])
  })

  it('pastes an empty cell that a grid copied, and no other empty text', async () => {
    const { user } = render(<Page />)
    select('a:points')
    await user.keyboard('{Delete}')
    const { data } = await fire('copy')
    expect(data['text/plain']).toBe('')
    select('b:points')
    expect((await paste('')).isHandled).toBe(false)
    expect((await fire('paste', data)).isHandled).toBe(true)
    expect(column('points')).toEqual([null, null, 3, 4, 5])
  })

  it('works on the selection when the active cell can not be selected', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'select')
    await user.keyboard('{Control>}a{/Control}')
    await paste('7')
    expect(column('bonus')).toEqual([7, 7, 7, 7, 7])
    await user.keyboard('{Control>}a{/Control}{Delete}')
    expect(column('bonus')).toEqual([null, null, null, null, null])
  })

  it('does nothing in a table that can not save', async () => {
    render(<Page onCellsChange={undefined} />)
    focusCell('a', 'name')
    await paste('x')
    expect(column('name')[0]).toBe('Task a')
    await waitFor(() => expect(announced()).toContain('0 cells pasted, 1 not'))
  })

  it('waits for an async schema, and pastes in one step', async () => {
    const editor = textEditor({
      schema: {
        '~standard': {
          version: 1,
          vendor: 'test',
          validate: async (value) =>
            value === 'bad' ? { issues: [{ message: 'Taken' }] } : { value },
        },
      },
    })
    render(
      <Page
        columns={helper.columns([
          helper.accessor('name', { meta: { label: 'Name', editor } }),
        ])}
      />,
    )
    focusCell('a', 'name')
    await paste('x\nbad\nz')
    await waitFor(() => expect(column('name').slice(0, 3)).toEqual(['x', 'Task b', 'z']))
    expect(onCellsChange).toHaveBeenCalledOnce()
    expect(getCell('b', 'name')).toHaveTextContent('Taken')
  })
})

describe('text for an editor', () => {
  const read = (editor: DataTableEditor, text: string, lang: string, isPlain = false) => {
    document.documentElement.lang = lang
    const result = checkText(editor, text, isPlain, null)
    document.documentElement.lang = 'en'
    return result
  }

  it.each([
    ['en', '$1,234.50', 1234.5],
    ['de', '1.234,50 €', 1234.5],
    ['de', '-5', -5],
    ['en', '', null],
  ])('reads a number in %s: %s', (lang, text, value) => {
    expect(read(numberEditor(), text, lang)).toEqual({ value })
  })

  it('reads the numbers a grid copied in every language', () => {
    expect(read(numberEditor(), '1.5', 'de', true)).toEqual({ value: 1.5 })
    expect(read(numberEditor(), '1.5', 'de')).toEqual({ error: 'notANumber' })
  })

  it.each([
    ['en', '3/4/2026', new Date(2026, 2, 4)],
    ['en-GB', '3/4/2026', new Date(2026, 3, 3)],
    ['de', '14.3.2026', new Date(2026, 2, 14)],
    ['de', '2026-03-14T10:00:00', new Date(2026, 2, 14)],
    ['en', '', null],
  ])('reads a date in %s: %s', (lang, text, value) => {
    expect(read(dateEditor(), text, lang)).toEqual({ value })
  })

  it.each(['3/4/26', '31/12/2026', '2026-02-31', 'soon'])(
    'has no date for %s',
    (text) => {
      expect(read(dateEditor(), text, 'en')).toEqual({ error: 'notADate' })
    },
  )

  it('finds an option by its label or value', () => {
    const editor = selectEditor({ options })
    expect(read(editor, 'CLOSED', 'en')).toEqual({ value: 'closed' })
    expect(read(editor, 'open', 'en')).toEqual({ value: 'open' })
    expect(read(editor, 'else', 'en')).toEqual({ error: 'notAnOption' })
  })

  it('reads yes and no', () => {
    expect(read(booleanEditor(), 'TRUE', 'en')).toEqual({ value: true })
    expect(read(booleanEditor(), '0', 'en')).toEqual({ value: false })
    expect(read(booleanEditor(), 'maybe', 'en')).toEqual({ error: 'notYesOrNo' })
  })
})

describe('cutting and clearing', () => {
  it('copies the cells and empties them, in one step', async () => {
    const { user } = render(<Page />)
    select('a:points', 'b:bonus')
    const { data, isHandled } = await fire('cut')
    expect(isHandled).toBe(true)
    expect(data['text/plain']).toBe('1\t0.1\n2\t0.2')
    expect(column('points').slice(0, 2)).toEqual([null, null])
    await waitFor(() => expect(announced()).toContain('4 cells cut'))
    select('d:points')
    await paste(data['text/plain'], data['text/html'])
    expect(column('points').slice(3)).toEqual([1, 2])
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(column('points')).toEqual([1, 2, 3, 4, 5])
    expect(column('bonus')).toEqual([0.1, 0.2, 0.3, 0.4, 0.5])
  })

  it.each(['{Delete}', '{Backspace}'])('clears with %s, when it may', async (key) => {
    const { user } = render(<Page />)
    select('b:name', 'c:status')
    await user.keyboard(key)
    expect(table.getRow('b').original).toMatchObject({
      name: 'Task b',
      points: null,
      bonus: null,
      status: null,
    })
    expect(getCell('b', 'name')).toHaveTextContent('Enter a name.')
    expect(column('points')[2]).toBe(3)
    await waitFor(() => expect(announced()).toContain('5 cells cleared, 3 not'))
  })

  it('clears the active cell when nothing is selected', async () => {
    const { user } = render(<Page />)
    focusCell('a', 'points')
    await user.keyboard('{Delete}')
    expect(column('points')).toEqual([null, 2, 3, 4, 5])
  })
})

describe('filling', () => {
  it('fills down and right with the keyboard', async () => {
    const { user } = render(<Page />)
    select('a:points', 'e:points')
    await user.keyboard('{Control>}d{/Control}')
    // c is read-only.
    expect(column('points')).toEqual([1, 1, 3, 1, 1])
    await waitFor(() => expect(announced()).toContain('3 cells filled, 1 not'))
    select('a:points', 'b:bonus')
    await user.keyboard('{Control>}r{/Control}')
    expect(column('bonus').slice(0, 3)).toEqual([1, 1, 0.3])
    expect(onCellsChange).toHaveBeenCalledTimes(2)
  })

  it('leaves the reload key alone in one cell', () => {
    render(<Page />)
    focusCell('a', 'points')
    expect(fireEvent.keyDown(getCell('a', 'points'), { key: 'r', ctrlKey: true })).toBe(
      true,
    )
  })

  it('repeats several cells in every direction', async () => {
    render(<Page />)
    const block = (rows: [number, number], cols: [number, number]) => ({
      minRowIndex: rows[0],
      maxRowIndex: rows[1],
      minColumnIndex: cols[0],
      maxColumnIndex: cols[1],
    })
    const bonus = table.getCellSelectionColumnIndexes().bonus
    await act(() =>
      fillCells(narrow(), block([0, 1], [bonus, bonus]), block([0, 4], [bonus, bonus])),
    )
    expect(column('bonus')).toEqual([0.1, 0.2, 0.1, 0.2, 0.1])
    act(() => void table.cellChanges.undo())
    await act(() =>
      fillCells(narrow(), block([3, 4], [bonus, bonus]), block([0, 4], [bonus, bonus])),
    )
    expect(column('bonus')).toEqual([0.5, 0.4, 0.5, 0.4, 0.5])
  })

  it('goes through the editor of another column', async () => {
    render(<Page />)
    select('a:name', 'a:points')
    await act(() => fillSelection(narrow(), 'right'))
    expect(column('points')[0]).toBe(1)
    expect(getCell('a', 'points')).toHaveTextContent('Enter a number.')
  })
})

describe('bulk edit', () => {
  const open = async () => {
    const page = render(<Page />)
    expect(screen.getByRole('button', { name: 'Edit cells' })).toBeDisabled()
    select('a:points', 'd:points')
    await page.user.click(screen.getByRole('button', { name: 'Edit cells' }))
    return page
  }

  it('sets one value in every selected cell', async () => {
    const { user } = await open()
    await user.type(screen.getByRole('textbox', { name: 'Value' }), '7{Enter}')
    expect(column('points')).toEqual([7, 7, 3, 7, 5])
    expect(onCellsChange).toHaveBeenCalledOnce()
    await waitFor(() => expect(announced()).toContain('3 cells changed, 1 not'))
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByRole('button', { name: 'Edit cells' })).toHaveFocus()
  })

  it('changes numbers by a percentage', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('combobox', { name: 'Change' }))
    await user.click(screen.getByRole('option', { name: 'Change numbers by %' }))
    const input = screen.getByRole('textbox', { name: 'Percentage' })
    await user.type(input, 'ten{Enter}')
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription('Enter a number such as 10 or -5.')
    expect(onCellsChange).not.toHaveBeenCalled()
    await user.clear(input)
    await user.type(input, '10%{Enter}')
    expect(column('points')).toEqual([1.1, 2.2, 3, 4.4, 5])
  })
})

describe('status bar', () => {
  const bar = () => screen.getByRole('group', { name: 'Selected cells' })

  it('has the count, the sum and the average', async () => {
    render(<Page />)
    expect(bar()).toHaveTextContent('')
    select('a:bonus', 'c:bonus')
    expect(bar()).toHaveTextContent('3 cellsAverage: 0.2Sum: 0.6')
    select('a:name', 'c:points')
    expect(bar()).toHaveTextContent('6 cellsAverage: 2Sum: 6')
    select('a:name', 'c:name')
    expect(bar()).toHaveTextContent('3 cells')
    expect(bar()).not.toHaveTextContent('Sum')
  })

  it('follows a change, also while it saves', async () => {
    let answer = () => {}
    onCellsChange.mockReturnValue(new Promise<void>((resolve) => (answer = resolve)))
    render(<Page />)
    select('a:points', 'b:points')
    await paste('10')
    expect(bar()).toHaveTextContent('Sum: 20')
    await act(async () => answer())
    expect(bar()).toHaveTextContent('Sum: 20')
  })

  it('leaves out group rows', () => {
    render(<Page initialState={{ grouping: ['status'], expanded: true }} />)
    const indexes = table.getCellSelectionColumnIndexes()
    expect(indexes.points).toBeDefined()
    select('a:points', 'd:points')
    expect(bar()).toHaveTextContent('5 cells')
    expect(bar()).toHaveTextContent('Sum: 15')
  })
})

describe('saving together', () => {
  const saveButton = () => screen.getByRole('button', { name: /^Save/ })

  it('marks changed cells, and saves them in one call', async () => {
    const { user } = render(<Page collectCellChanges />)
    focusCell('a', 'points')
    await paste('7\n8')
    focusCell('e', 'name')
    await user.keyboard('x{Enter}')
    expect(onCellsChange).not.toHaveBeenCalled()
    for (const [row, name] of [
      ['a', 'points'],
      ['b', 'points'],
      ['e', 'name'],
    ]) {
      expect(getCell(row, name)).toHaveTextContent('Not saved yet')
    }
    expect(getCell('a', 'name')).not.toHaveTextContent('Not saved yet')
    expect(saveButton()).toHaveTextContent('Save 3')
    await user.click(saveButton())
    expect(onCellsChange).toHaveBeenCalledOnce()
    expect(onCellsChange.mock.lastCall?.[0]).toHaveLength(3)
    await waitFor(() => expect(saveButton()).toHaveTextContent('Save 0'))
    expect(document.querySelector('[data-slot=data-grid-unsaved]')).toBeNull()
    expect(column('points').slice(0, 2)).toEqual([7, 8])
  })

  it('drops them with discard', async () => {
    const { user } = render(<Page collectCellChanges />)
    focusCell('a', 'points')
    await paste('7\n8')
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(getCell('a', 'points')).toHaveTextContent('1')
    expect(document.querySelector('[data-slot=data-grid-unsaved]')).toBeNull()
    expect(saveButton()).toBeDisabled()
  })

  it('keeps them when saving fails, and says so', async () => {
    onCellsChange.mockRejectedValue(new Error('no'))
    const { user } = render(<Page collectCellChanges />)
    focusCell('a', 'points')
    await paste('7')
    await user.click(saveButton())
    await waitFor(() =>
      expect(announced()).toContain('Could not save. Your changes are still here.'),
    )
    expect(getCell('a', 'points')).toHaveTextContent('7')
    expect(saveButton()).toBeEnabled()
  })
})

describe('a save that fails', () => {
  it('puts every cell of a paste back', async () => {
    let fail = () => {}
    onCellsChange.mockReturnValue(
      new Promise<void>((_, reject) => (fail = () => reject(new Error('no')))),
    )
    render(<Page />)
    focusCell('a', 'points')
    await paste('7\n8')
    expect(getCell('b', 'points')).toHaveTextContent('8')
    await act(async () => fail())
    expect(getCell('a', 'points')).toHaveTextContent('1')
    expect(getCell('b', 'points')).toHaveTextContent('2')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
  })
})

describe('items of a menu', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  let written: Record<string, string>
  let content: Record<string, string>

  /** After `render`, which sets up a clipboard of its own. */
  const stubClipboard = () => {
    written = {}
    content = { 'text/plain': '7' }
    vi.stubGlobal(
      'ClipboardItem',
      class {
        constructor(public blobs: Record<string, Blob>) {}
      },
    )
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({
      async write([{ blobs }]: { blobs: Record<string, Blob> }[]) {
        for (const [type, blob] of Object.entries(blobs))
          written[type] = await blob.text()
      },
      read: async () => [
        {
          types: Object.keys(content),
          getType: async (type: string) => new Blob([content[type]], { type }),
        },
      ],
    } as unknown as Clipboard)
  }

  it('work on the selection, or on the cell of the menu', async () => {
    render(<Page />)
    stubClipboard()
    const target = { row: { id: 'b' }, column: { id: 'points' } }
    await act(async () => {
      expect(await clipboard.copy(target)).toBe(true)
    })
    expect(written['text/plain']).toBe('2')
    expect(table.getSelectedCellIds()).toHaveLength(1)
    select('a:points', 'b:points')
    await act(async () => {
      expect(await clipboard.paste(target)).toBe(true)
    })
    expect(column('points').slice(0, 2)).toEqual([7, 7])
    await act(async () => {
      expect(await clipboard.cut(target)).toBe(true)
    })
    expect(written['text/plain']).toBe('7\n7')
    expect(column('points').slice(0, 2)).toEqual([null, null])
  })

  it('paste an empty cell that a grid copied', async () => {
    render(<Page />)
    stubClipboard()
    content = { 'text/html': '<table data-shadcntable="">' }
    await act(async () => {
      const target = { row: { id: 'b' }, column: { id: 'points' } }
      expect(await clipboard.paste(target)).toBe(true)
    })
    expect(column('points')).toEqual([1, null, 3, 4, 5])
  })

  it('do nothing on a cell that can not be selected', async () => {
    render(<Page />)
    stubClipboard()
    select('a:points')
    const target = { row: { id: 'b' }, column: { id: 'select' } }
    await act(async () => {
      expect(await clipboard.paste(target)).toBe(false)
      expect(await clipboard.copy(target)).toBe(false)
      expect(await clipboard.cut(target)).toBe(false)
      expect(await clipboard.clear(target)).toBe(false)
    })
    expect(onCellsChange).not.toHaveBeenCalled()
  })

  it('say when the browser does not allow it', async () => {
    render(<Page />)
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(
      undefined as unknown as Clipboard,
    )
    select('a:points')
    await act(async () => {
      expect(await clipboard.paste()).toBe(false)
      expect(await clipboard.cut()).toBe(false)
    })
    expect(column('points')[0]).toBe(1)
  })
})

describe('many cells', () => {
  it('pastes 10,000 cells without drawing them', async () => {
    const data = Array.from({ length: 5000 }, (_, index) => ({
      ...tasks[0],
      id: String(index),
    }))
    const onChange = vi.fn<CellsChangeHandler>()
    render(<Page data={data} onCellsChange={onChange} />)
    focusCell('0', 'points')
    const text = data.map((_, index) => `${index}\t${index}`).join('\n')
    await act(() =>
      pasteCells(narrow(), text, {
        active: narrow().getRow('0').getAllCellsByColumnId().points,
      }).then((result) => expect(result).toEqual({ done: 10_000, not: 0 })),
    )
    // Two cells had the value already.
    expect(onChange.mock.lastCall?.[0].length).toBeGreaterThan(9_990)
    expect(within(screen.getByRole('grid')).getAllByRole('row').length).toBeLessThan(100)
  })
})
