import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type Product, products } from './harness'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableLocaleProvider } from '@/registry/components/shadcntable/data-table-locale-provider'
import { DataTableViews } from '@/registry/components/shadcntable/data-table-views'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import { viewsLocale } from '@/registry/components/shadcntable/features/views'
import { visibility } from '@/registry/components/shadcntable/features/visibility'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import {
  type SavedView,
  type ViewStorage,
  getDeviceKey,
} from '@/registry/components/shadcntable/lib/view-storage'
import { useColumnMemory } from '@/registry/components/shadcntable/use-column-memory'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

const helper = createDataTableColumnHelper<FullFeatures, Product>()
const columns = helper.columns([
  helper.accessor('name', { header: 'Name', meta: { filter: textFilter() } }),
  helper.accessor('category', { header: 'Category' }),
  helper.accessor('price', { header: 'Price' }),
  helper.accessor('createdAt', {
    header: 'Created',
    cell: ({ getValue }) => getValue().getFullYear(),
    meta: { filter: dateRangeFilter() },
  }),
])

type Table = DataTableInstance<FullFeatures, Product>
let table: Table
const expose = (instance: typeof table) => {
  table = instance
}

interface MemoryTableProps {
  shownColumns?: typeof columns
  initialState?: Table['initialState'] | object
}

function MemoryTable({ shownColumns = columns, initialState }: MemoryTableProps) {
  const instance = useDataTable({
    features: fullFeatures,
    columns: shownColumns,
    data: products,
    initialState,
  })
  useColumnMemory(instance, 'products')
  expose(instance)
  return <DataTable table={instance} />
}

const getHeaders = () =>
  screen.getAllByRole('columnheader').map(({ textContent }) => textContent)
const KEY = 'shadcntable:columns:products'
const readMemory = () => JSON.parse(localStorage.getItem(KEY) ?? 'null')

describe('useColumnMemory', () => {
  beforeEach(() => localStorage.clear())

  it('remembers widths, order, pinning and visibility', () => {
    const { unmount } = render(<MemoryTable />)
    expect(readMemory()).toBeNull()
    act(() => {
      table.setColumnOrder(['price', 'name', 'category', 'createdAt'])
      table.setColumnPinning({ start: ['createdAt'], end: [] })
      table.setColumnVisibility({ category: false })
      table.setColumnSizing({ name: 240 })
    })
    expect(readMemory()).toEqual({
      columnOrder: ['price', 'name', 'category', 'createdAt'],
      columnPinning: { start: ['createdAt'], end: [] },
      columnVisibility: { category: false },
      columnSizing: { name: 240 },
    })
    unmount()

    render(<MemoryTable />)
    expect(getHeaders()).toEqual(['Created', 'Price', 'Name'])
    expect(table.getColumn('name')?.getSize()).toBe(240)
  })

  it('forgets columns that are gone, and puts new ones last', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        columnOrder: ['gone', 'price', 'name'],
        columnPinning: { start: ['gone'], end: ['price', 'price'] },
        columnVisibility: { gone: false },
        columnSizing: { gone: 100 },
      }),
    )
    render(<MemoryTable />)
    expect(getHeaders()).toEqual(['Name', 'Category', 'Created', 'Price'])
    expect(table.store.get()).toMatchObject({
      columnOrder: ['price', 'name', 'category', 'createdAt'],
      columnPinning: { start: [], end: ['price'] },
      columnVisibility: {},
      columnSizing: {},
    })
  })

  it('keeps columns that are hidden at first', () => {
    const initialState = { columnVisibility: { price: false, category: false } }
    const { unmount } = render(<MemoryTable initialState={initialState} />)
    act(() => table.getColumn('price')?.toggleVisibility(true))
    expect(readMemory().columnVisibility).toEqual({ price: true })
    unmount()
    render(<MemoryTable initialState={initialState} />)
    expect(getHeaders()).toEqual(['Name', 'Price', 'Created'])
  })

  it.each([
    '{',
    'null',
    '[]',
    '7',
    '{"columnOrder":5,"columnPinning":[],"columnSizing":{"name":"x"}}',
  ])('works with %s in the storage', (saved) => {
    localStorage.setItem(KEY, saved)
    render(<MemoryTable />)
    expect(getHeaders()).toEqual(['Name', 'Category', 'Price', 'Created'])
  })

  it('works without storage', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('off')
    })
    render(<MemoryTable />)
    act(() => table.getColumn('price')?.toggleVisibility(false))
    expect(getHeaders()).toEqual(['Name', 'Category', 'Created'])
    spy.mockRestore()
  })

  it('hydrates HTML from a server, and then shows the saved columns', () => {
    localStorage.setItem(KEY, JSON.stringify({ columnVisibility: { price: false } }))
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = renderToString(<MemoryTable />)
    expect(container.textContent).toContain('Price')
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<MemoryTable />, { container, hydrate: true })
    expect(getHeaders()).toEqual(['Name', 'Category', 'Created'])
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('doesn’t save the rest of the table’s state', () => {
    render(<MemoryTable />)
    act(() => table.setSorting([{ id: 'price', desc: true }]))
    expect(readMemory()).toBeNull()
  })
})

function ViewsTable({ storage = 'products' }: { storage?: string | ViewStorage }) {
  const instance = useDataTable({
    features: fullFeatures,
    columns,
    data: products,
    initialState: { sorting: [{ id: 'name', desc: false }] },
  })
  expose(instance)
  return (
    <>
      <DataTableViews table={instance} storage={storage} />
      <DataTable table={instance} />
    </>
  )
}

const openViews = async () => {
  await userEvent.click(screen.getAllByRole('button', { expanded: false })[0])
  return within(await screen.findByRole('dialog', { name: 'Views' }))
}
const getTrigger = () => document.querySelector('[aria-haspopup=dialog]')
const createAsyncStorage = (saved: SavedView[] = []) => ({
  load: vi.fn<() => Promise<SavedView[]>>(async () => saved),
  save: vi.fn<(views: SavedView[]) => Promise<void>>(async (views) => {
    saved = views
  }),
})
const getViewNames = () =>
  [...document.querySelectorAll('[data-view]')].map(({ textContent }) => textContent)

const change = () =>
  act(() => {
    table.setColumnFilters([
      { id: 'createdAt', value: { from: new Date(2024, 2, 1) } },
      { id: 'name', value: { rule: 'notContains', value: 'x' } },
    ])
    table.setSorting([{ id: 'price', desc: true }])
    table.setGlobalFilter('e')
    table.setGrouping(['category'])
    table.setColumnVisibility({ price: false })
    table.setColumnOrder(['price', 'name', 'category', 'createdAt'])
  })

describe.each([
  ['the device', () => 'products'],
  ['async storage of the app', () => createAsyncStorage()],
])('DataTableViews with %s', (_, createStorage) => {
  beforeEach(() => localStorage.clear())

  it('saves, switches and deletes views', async () => {
    const storage = createStorage()
    const { unmount } = render(<ViewsTable storage={storage} />)
    const before = table.store.get()
    change()
    const { columnFilters, columnOrder } = table.store.get()

    let views = await openViews()
    await userEvent.type(await views.findByRole('textbox', { name: 'View name' }), 'Mine')
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(getTrigger()).toHaveTextContent('Mine'))
    expect(views.getByRole('button', { name: 'Mine' })).toHaveAttribute(
      'aria-current',
      'true',
    )

    await userEvent.click(views.getByRole('button', { name: 'Default view' }))
    expect(table.store.get()).toMatchObject({
      sorting: before.sorting,
      columnFilters: [],
      grouping: [],
      columnVisibility: {},
      columnOrder: [],
    })
    expect(getTrigger()).toHaveTextContent('Views')
    unmount()

    // Another visit.
    render(<ViewsTable storage={storage} />)
    views = await openViews()
    await userEvent.click(await views.findByRole('button', { name: 'Mine' }))
    expect(table.store.get()).toMatchObject({
      columnFilters: expect.arrayContaining(
        columnFilters.map(({ id, value }) => ({
          id,
          value: id === 'createdAt' ? { ...Object(value), to: undefined } : value,
        })),
      ),
      sorting: [{ id: 'price', desc: true }],
      globalFilter: 'e',
      grouping: ['category'],
      columnVisibility: { price: false },
      columnOrder,
    })
    expect(getTrigger()).toHaveTextContent('Mine')

    views = await openViews()
    await userEvent.click(views.getByRole('button', { name: 'Delete Mine' }))
    await waitFor(() => expect(getViewNames()).toEqual(['Default view']))
    expect(views.getByRole('button', { name: 'Default view' })).toHaveFocus()
    expect(getTrigger()).toHaveTextContent('Views')
  })
})

describe('DataTableViews', () => {
  beforeEach(() => localStorage.clear())

  it('replaces a view with the same name', async () => {
    const storage = createAsyncStorage([{ name: 'Mine', state: { sorting: [] } }])
    render(<ViewsTable storage={storage} />)
    const views = await openViews()
    await userEvent.type(await views.findByRole('textbox'), ' Mine ')
    await userEvent.click(views.getByRole('button', { name: 'Replace view' }))
    expect(storage.save).toHaveBeenCalledWith([
      {
        name: 'Mine',
        state: expect.objectContaining({ sorting: [{ id: 'name', desc: false }] }),
      },
    ])
    expect(getViewNames()).toEqual(['Default view', 'Mine'])
  })

  it('keeps the views that another tab or person saved in the meantime', async () => {
    const storage = createAsyncStorage([
      { name: 'Mine', state: {} },
      { name: 'Old', state: {} },
    ])
    render(<ViewsTable storage={storage} />)
    const views = await openViews()
    await views.findByRole('button', { name: 'Mine' })
    await storage.save([
      { name: 'Mine', state: {} },
      { name: 'Theirs', state: {} },
    ])
    await userEvent.type(views.getByRole('textbox'), 'New{Enter}')
    await waitFor(() =>
      expect(getViewNames()).toEqual(['Default view', 'Mine', 'Theirs', 'New']),
    )
    await storage.save([{ name: 'Later', state: {} }, ...(await storage.load())])
    await userEvent.click(views.getByRole('button', { name: 'Delete Mine' }))
    await waitFor(() => expect(views.queryByText('Mine')).toBeNull())
    const names = (await storage.load()).map(({ name }) => name)
    expect(names).toEqual(['Later', 'Theirs', 'New'])
  })

  it('shows what another tab saves, and starts over when it can’t be read', async () => {
    localStorage.setItem(getDeviceKey('products'), '{')
    render(<ViewsTable />)
    const views = await openViews()
    expect(await views.findByRole('textbox')).toBeVisible()
    expect(getViewNames()).toEqual(['Default view'])
    localStorage.setItem(getDeviceKey('products'), '[{"name":"Theirs","state":{}}]')
    fireEvent(window, new StorageEvent('storage', { key: getDeviceKey('products') }))
    expect(await views.findByRole('button', { name: 'Theirs' })).toBeVisible()
  })

  it('doesn’t save a view without a name', async () => {
    const storage = createAsyncStorage()
    render(<ViewsTable storage={storage} />)
    const views = await openViews()
    fireEvent.submit((await views.findByRole('textbox')).closest('form')!)
    expect(storage.save).not.toHaveBeenCalled()
  })

  it('says when loading fails, and tries again when it opens', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = createAsyncStorage([{ name: 'Mine', state: {} }])
    // Once when the page opens, and once when the list does.
    storage.load.mockRejectedValueOnce(new Error()).mockRejectedValueOnce(new Error())
    render(<ViewsTable storage={storage} />)
    await waitFor(() => expect(error).toHaveBeenCalled())
    let views = await openViews()
    expect(await views.findByRole('alert')).toHaveTextContent('didn’t load')
    // Saving now would replace the views that didn't load.
    expect(views.queryByRole('textbox')).toBeNull()
    await userEvent.keyboard('{Escape}')
    views = await openViews()
    expect(await views.findByRole('button', { name: 'Mine' })).toBeVisible()
    expect(views.queryByRole('alert')).toBeNull()
    error.mockRestore()
  })

  it('takes a change back when it can’t be saved', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = createAsyncStorage([{ name: 'Mine', state: {} }])
    storage.save.mockRejectedValue(new Error('offline'))
    render(<ViewsTable storage={storage} />)
    const views = await openViews()
    await userEvent.type(await views.findByRole('textbox'), 'Other{Enter}')
    expect(await views.findByRole('alert')).toHaveTextContent('wasn’t saved')
    expect(getViewNames()).toEqual(['Default view', 'Mine'])
    expect(views.getByRole('textbox')).toHaveValue('Other')
    await userEvent.click(views.getByRole('button', { name: 'Delete Mine' }))
    await waitFor(() => expect(getViewNames()).toEqual(['Default view', 'Mine']))
    error.mockRestore()
  })

  it('opens an old view without the columns that are gone', async () => {
    const state = {
      sorting: [{ id: 'gone', desc: true }],
      columnFilters: [{ id: 'gone', value: 1 }, { id: 'name', value: 5 }, null],
      grouping: ['gone', 'category'],
      columnOrder: ['gone', 'price'],
    }
    localStorage.setItem(
      'shadcntable:views:products',
      JSON.stringify([{ name: 'Old', state }, { name: 5 }, null]),
    )
    render(<ViewsTable />)
    const views = await openViews()
    await userEvent.click(await views.findByRole('button', { name: 'Old' }))
    expect(table.store.get()).toMatchObject({
      sorting: [],
      columnFilters: [],
      grouping: ['category'],
      columnOrder: ['price', 'name', 'category', 'createdAt'],
    })
    expect(getTrigger()).toHaveTextContent('Old')
  })

  it('saves only what the table has a feature for', async () => {
    const features = dataTableFeatures(sorting, visibility)
    const storage = createAsyncStorage()
    function Small() {
      const small = useDataTable({
        features,
        columns: smallColumns,
        data: products,
      })
      return <DataTableViews table={small} storage={storage} />
    }
    const smallHelper = createDataTableColumnHelper<typeof features, Product>()
    const smallColumns = smallHelper.columns([smallHelper.accessor('name', {})])
    render(<Small />)
    const views = await openViews()
    await userEvent.type(await views.findByRole('textbox'), 'A{Enter}')
    expect(storage.save).toHaveBeenCalledWith([
      { name: 'A', state: { sorting: [], columnVisibility: {} } },
    ])
  })

  it('takes other words', async () => {
    render(
      <DataTableLocaleProvider sections={[viewsLocale.with({ views: 'Ansichten' })]}>
        <ViewsTable />
      </DataTableLocaleProvider>,
    )
    expect(await screen.findByRole('button', { name: 'Ansichten' })).toBeVisible()
  })
})
