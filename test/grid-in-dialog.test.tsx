import { act, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { ContextMenuItem } from '@/components/ui/context-menu'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableContextMenu } from '@/registry/components/shadcntable/data-table-context-menu'
import { booleanEditor } from '@/registry/components/shadcntable/editors/boolean-editor'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { rangeEditing } from '@/registry/components/shadcntable/features/range-editing'
import { rangeEditingGrid } from '@/registry/components/shadcntable/grid/range-editing'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { fireEvent, render } from '@/vitest.utils'

const features = dataTableFeatures(fullFeatures, rangeEditing)
const helper = createDataTableColumnHelper<
  typeof features,
  { id: string; name: string; done: boolean }
>()
const columns = helper.columns([
  helper.accessor('name', { meta: { label: 'Name', editor: textEditor() } }),
  helper.accessor('done', { meta: { label: 'Done', editor: booleanEditor() } }),
])

/** UI SDK makes the content of a dialog a `[popover]`, like that of a menu in a cell. */
function Page() {
  'use no memo'
  const [data, setData] = useState([
    { id: 'a', name: 'One', done: false },
    { id: 'b', name: 'Two', done: false },
  ])
  const table = useDataTable({
    data,
    columns,
    features,
    getRowId: ({ id }) => id,
    onCellsChange: (changes) =>
      setData((rows) =>
        rows.map((row) =>
          changes
            .filter(({ rowId }) => rowId === row.id)
            .reduce((next, { columnId, value }) => ({ ...next, [columnId]: value }), row),
        ),
      ),
  })
  return (
    <Dialog defaultOpen>
      <DialogContent>
        <DialogTitle>Tasks</DialogTitle>
        <DataTableContextMenu
          table={table}
          renderItems={() => <ContextMenuItem>Edit</ContextMenuItem>}
        >
          <DataGrid table={table} grid={rangeEditingGrid} aria-label='Tasks' />
        </DataTableContextMenu>
      </DialogContent>
    </Dialog>
  )
}

const cells = () => screen.getAllByRole('gridcell')
const focusCell = (index: number) => act(() => cells()[index].focus())

function fire(type: 'copy' | 'paste', data: Record<string, string>) {
  const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
    clipboardData: {
      setData: (kind: string, text: string) => (data[kind] = text),
      getData: (kind: string) => data[kind] ?? '',
    },
  })
  return act(async () => {
    document.activeElement?.dispatchEvent(event)
  })
}

/** The dialog takes focus a moment after it opens. */
async function renderPage() {
  const { user } = render(<Page />)
  await waitFor(() => expect(screen.getByRole('dialog')).toHaveFocus())
  return user
}

describe('a grid in a dialog', () => {
  it('copies and pastes', async () => {
    await renderPage()
    focusCell(0)
    const data: Record<string, string> = {}
    await fire('copy', data)
    expect(data['text/plain']).toBe('One')
    focusCell(2)
    await fire('paste', data)
    expect(cells()[2]).toHaveTextContent('One')
  })

  it('edits with a double click, and saves with Enter and Tab', async () => {
    const user = await renderPage()
    await user.dblClick(cells()[0])
    await user.keyboard('{Control>}a{/Control}New{Enter}')
    expect(cells()[0]).toHaveTextContent('New')
    expect(cells()[2]).toHaveFocus()
    await user.keyboard('{F2}{Control>}a{/Control}Next{Tab}')
    expect(cells()[2]).toHaveTextContent('Next')
    expect(cells()[3]).toHaveFocus()
  })

  it('cancels with Escape and stays open', async () => {
    const user = await renderPage()
    focusCell(0)
    await user.keyboard('{F2}x{Escape}')
    expect(cells()[0]).toHaveTextContent('One')
    expect(cells()[0]).toHaveFocus()
  })

  it('presses the control of a cell, which is out of the Tab order', async () => {
    const user = await renderPage()
    const checkbox = screen.getAllByRole('checkbox')[0]
    expect(checkbox).toHaveAttribute('tabindex', '-1')
    focusCell(1)
    await user.keyboard(' ')
    expect(checkbox).toBeChecked()
  })

  it('selects cells with the pointer', async () => {
    const user = await renderPage()
    await user.click(cells()[0])
    await user.keyboard('{Shift>}')
    await user.click(cells()[2])
    await user.keyboard('{/Shift}')
    const selected = () => screen.queryAllByRole('gridcell', { selected: true }).length
    expect(selected()).toBe(2)
    await user.click(cells()[0])
    expect(selected()).toBe(0)
  })

  it('opens the context menu of a cell', async () => {
    await renderPage()
    fireEvent.contextMenu(cells()[0], { button: 2 })
    expect(await screen.findByRole('menuitem', { name: 'Edit' })).toBeInTheDocument()
  })
})
