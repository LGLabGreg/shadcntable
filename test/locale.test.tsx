/// <reference types="vite/client" />
import { act, fireEvent, screen } from '@testing-library/react'
import { createAgent } from '@ui-sdk/react/agent'
import { useLayoutEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ContextMenuItem } from '@/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableAgent } from '@/registry/components/shadcntable/data-table-agent'
import { DataTableBulkActions } from '@/registry/components/shadcntable/data-table-bulk-actions'
import { DataTableBulkEdit } from '@/registry/components/shadcntable/data-table-bulk-edit'
import { DataTableCards } from '@/registry/components/shadcntable/data-table-cards'
import { DataTableContextMenu } from '@/registry/components/shadcntable/data-table-context-menu'
import { DataTableDensity } from '@/registry/components/shadcntable/data-table-density'
import { createExpandColumn } from '@/registry/components/shadcntable/data-table-expanding'
import { DataTableExport } from '@/registry/components/shadcntable/data-table-export'
import { DataTableFilterBar } from '@/registry/components/shadcntable/data-table-filter-bar'
import { DataTableFilterDrawer } from '@/registry/components/shadcntable/data-table-filter-drawer'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import { DataTableLocaleProvider } from '@/registry/components/shadcntable/data-table-locale-provider'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import {
  DataTableRowMoveItems,
  createRowOrderColumn,
} from '@/registry/components/shadcntable/data-table-row-order'
import { DataTableRowPinItems } from '@/registry/components/shadcntable/data-table-row-pinning'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableStatusBar } from '@/registry/components/shadcntable/data-table-status-bar'
import { DataTableTotals } from '@/registry/components/shadcntable/data-table-totals'
import { DataTableViews } from '@/registry/components/shadcntable/data-table-views'
import { booleanEditor } from '@/registry/components/shadcntable/editors/boolean-editor'
import { dateEditor } from '@/registry/components/shadcntable/editors/date-editor'
import { numberEditor } from '@/registry/components/shadcntable/editors/number-editor'
import { selectEditor } from '@/registry/components/shadcntable/editors/select-editor'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { rangeEditing } from '@/registry/components/shadcntable/features/range-editing'
import { booleanFilter } from '@/registry/components/shadcntable/filters/boolean-filter'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { agentEditing } from '@/registry/components/shadcntable/grid/agent-editing'
import { rangeEditingGrid } from '@/registry/components/shadcntable/grid/range-editing'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { LocaleSection } from '@/registry/components/shadcntable/lib/locale'
import type { TableStateProps } from '@/registry/components/shadcntable/lib/table-states'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import type { ViewStorage } from '@/registry/components/shadcntable/lib/view-storage'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

const modules = import.meta.glob<Record<string, unknown>>(
  '../registry/components/shadcntable/**/*.{ts,tsx}',
  { eager: true },
)

const isSection = (value: unknown): value is LocaleSection<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && 'defaults' in value && 'with' in value

const inGreek = (text: string) => text.replaceAll(/[a-z]/gi, 'λ')

/** Every section of the registry, with each letter of its defaults changed. */
const sections = [
  ...new Set(
    Object.values(modules).flatMap((exports) => Object.values(exports).filter(isSection)),
  ),
].map((section) =>
  section.with(
    Object.fromEntries(
      Object.entries(section.defaults).map(([name, text]) => [
        name,
        typeof text === 'function'
          ? (...args: unknown[]) => inGreek(String(text(...args)))
          : inGreek(String(text)),
      ]),
    ),
  ),
)

interface City {
  id: string
  name: string
  region: string
  people: number
  founded: Date
  isCapital: boolean
}

const cities: City[] = [
  {
    id: '1',
    name: 'Αθήνα',
    region: 'Αττική',
    people: 643452.5,
    founded: new Date(1834, 8, 18),
    isCapital: true,
  },
  {
    id: '2',
    name: 'Πάτρα',
    region: 'Αχαΐα',
    people: 170896,
    founded: new Date(1829, 0, 7),
    isCapital: false,
  },
  {
    id: '3',
    name: 'Πειραιάς',
    region: 'Αττική',
    people: 163688,
    founded: new Date(1835, 11, 23),
    isCapital: false,
  },
]

const features = dataTableFeatures(fullFeatures, rangeEditing)
type Features = typeof features
const helper = createDataTableColumnHelper<Features, City>()
const onOrderChange = () => {}
const regions = [
  { label: 'Αττική', value: 'Αττική' },
  { label: 'Αχαΐα', value: 'Αχαΐα' },
]

const columns = helper.columns([
  createRowOrderColumn<Features, City>({ onOrderChange }),
  createSelectionColumn<Features, City>(),
  createExpandColumn<Features, City>(),
  helper.accessor('name', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Πόλη', filter: textFilter(), editor: textEditor() },
  }),
  helper.accessor('region', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: {
      label: 'Περιοχή',
      filter: multiSelectFilter(),
      editor: selectEditor({ options: regions }),
    },
  }),
  helper.accessor((city) => city.region, {
    id: 'one',
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Μία', filter: selectFilter({ options: regions }) },
  }),
  helper.accessor('people', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => getValue().toLocaleString('el'),
    aggregationFn: 'sum',
    footer: ({ column }) => <DataTableTotals column={column} />,
    meta: { label: 'Κάτοικοι', filter: numberRangeFilter(), editor: numberEditor() },
  }),
  helper.accessor('founded', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => getValue().toLocaleDateString('el'),
    meta: { label: 'Ίδρυση', filter: dateRangeFilter(), editor: dateEditor() },
  }),
  helper.accessor('isCapital', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => (getValue() ? 'ναι' : 'όχι'),
    meta: { label: 'Πρωτεύουσα', filter: booleanFilter(), editor: booleanEditor() },
  }),
  helper.display({
    id: 'more',
    header: 'Άλλα',
    meta: { label: 'Άλλα' },
    cell: ({ row }) => (
      <DropdownMenu>
        <DropdownMenuTrigger>Μενού</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DataTableRowMoveItems row={row} onOrderChange={onOrderChange} />
          <DataTableRowPinItems row={row} />
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }),
])

const savedViews: ViewStorage = {
  load: () => Promise.resolve([{ name: 'Μεγάλες', state: { sorting: [] } }]),
  save: () => Promise.resolve(),
}
const brokenStorage: ViewStorage = {
  load: () => Promise.reject(new Error('broken')),
  save: () => Promise.reject(new Error('broken')),
}

let table: DataTableInstance<Features, City>

interface CitiesProps extends TableStateProps {
  view: 'table' | 'grid' | 'cards'
  isFetching?: boolean
}

function Cities({ view, ...states }: CitiesProps) {
  'use no memo'
  const instance = useDataTable({
    features,
    columns,
    data: cities,
    getRowId: ({ id }) => id,
    getRowCanExpand: () => true,
    onCellsChange: () => {},
    collectCellChanges: true,
    initialState: { rowSelection: { 1: true } },
  })
  useLayoutEffect(() => {
    table = instance
  }, [instance])
  const renderDetail = () => 'Πληροφορίες'
  return (
    <DataTableLocaleProvider sections={sections}>
      <DataTableBulkEdit table={instance} />
      <DataTableFullToolbar table={instance}>
        <DataTableDensity table={instance} />
        <DataTableExport table={instance} fileName='πόλεις' />
        <DataTableViews table={instance} storage={savedViews} />
        <DataTableViews table={instance} storage={brokenStorage} />
        <DataTableFilterDrawer table={instance} />
      </DataTableFullToolbar>
      <DataTableFilterBar table={instance} />
      <DataTableContextMenu
        table={instance}
        renderItems={({ row }) => <ContextMenuItem>{row.original.name}</ContextMenuItem>}
      >
        {view === 'grid' ? (
          <DataTableAgent table={instance} aria-label='Πράκτορας' editing={agentEditing}>
            <DataGrid
              table={instance}
              grid={rangeEditingGrid}
              aria-label='Πόλεις'
              renderDetail={renderDetail}
              {...states}
            />
          </DataTableAgent>
        ) : (
          <DataTableCards
            table={instance}
            breakpoint={view === 'cards' ? 'lg' : 'sm'}
            renderDetail={renderDetail}
            {...states}
          >
            <DataTable table={instance} renderDetail={renderDetail} {...states} />
          </DataTableCards>
        )}
      </DataTableContextMenu>
      <DataTableStatusBar table={instance} />
      <DataTableBulkActions table={instance} />
      <DataTablePagination table={instance} />
    </DataTableLocaleProvider>
  )
}

const SPOKEN = [
  'aria-label',
  'aria-description',
  'aria-roledescription',
  'aria-placeholder',
  'aria-valuetext',
  'placeholder',
  'title',
  'alt',
]

/** Each text and spoken attribute on the page that still has a Latin letter. */
function findEnglish() {
  const texts: string[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const { parentElement, textContent } = walker.currentNode
    // UI SDK keeps the value of a select in a form here. Nobody sees or hears it.
    if (parentElement?.dataset.slot === 'select-form-input') continue
    texts.push(textContent ?? '')
  }
  for (const name of SPOKEN) {
    for (const element of document.querySelectorAll(`[${name}]`)) {
      texts.push(element.getAttribute(name) ?? '')
    }
  }
  // The name of a file format is the same everywhere.
  return texts.filter((text) => /[a-z]/i.test(text.replace('CSV', '')))
}

describe('another language', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    document.documentElement.lang = 'el'
  })
  afterEach(() => document.documentElement.removeAttribute('lang'))

  it('has the text of each component in a section', () => {
    expect(sections.length).toBeGreaterThan(25)
    expect(new Set(sections.map(({ name }) => name)).size).toBe(sections.length)
  })

  it.each(['table', 'grid', 'cards'] as const)(
    'leaves no English in the %s, its menus and its messages',
    { timeout: 60_000 },
    async (view) => {
      const isWide = view !== 'cards'
      window.matchMedia = ((query: string) => ({
        matches: isWide,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })) as unknown as typeof window.matchMedia
      const { user, rerender } = render(<Cities view={view} />)
      expect(findEnglish()).toEqual([])

      // Everything that opens: headers, filters, menus, lists and the drawer.
      const count = document.querySelectorAll('[aria-haspopup]:not(:disabled)').length
      expect(count).toBeGreaterThan(view === 'cards' ? 8 : 20)
      for (let index = 0; index < count; index++) {
        const trigger = document.querySelectorAll('[aria-haspopup]:not(:disabled)')[index]
        await user.click(trigger)
        expect(trigger).toHaveAttribute('data-open')
        expect({ trigger: trigger.outerHTML, found: findEnglish() }).toMatchObject({
          found: [],
        })
        await user.keyboard('{Escape}{Escape}')
      }

      fireEvent.contextMenu(screen.getAllByText('Πάτρα')[0], { button: 2 })
      expect(await screen.findByRole('menuitem', { name: 'Πάτρα' })).toBeInTheDocument()
      expect(findEnglish()).toEqual([])
      await user.keyboard('{Escape}')

      act(() => {
        table.setColumnFilters([
          { id: 'region', value: ['Αττική'] },
          { id: 'people', value: [1000, 700000] },
          {
            id: 'founded',
            value: { from: new Date(1830, 0, 1), to: new Date(1840, 0, 1) },
          },
          { id: 'isCapital', value: true },
        ])
        table.setExpanded(true)
      })
      expect(findEnglish()).toEqual([])
      act(() => {
        table.resetColumnFilters(true)
        table.setGrouping(['region'])
      })
      expect(findEnglish()).toEqual([])
      act(() => table.setGrouping([]))

      const onLoadMore = () => {}
      for (const states of [
        { error: true, onRetry: onLoadMore },
        { isFetching: true },
        { infiniteScroll: { hasMore: true, isLoading: true, onLoadMore } },
        { infiniteScroll: { hasMore: true, isLoading: false, error: true, onLoadMore } },
        { infiniteScroll: { hasMore: false, isLoading: false, onLoadMore } },
      ]) {
        rerender(<Cities view={view} {...states} />)
        expect(findEnglish()).toEqual([])
      }
      act(() => table.setGlobalFilter('ξ'))
      expect(findEnglish()).toEqual([])
      rerender(<Cities view={view} error onRetry={onLoadMore} />)
      expect(findEnglish()).toEqual([])
    },
  )

  it('leaves no English in the editors and their errors', async () => {
    const { user } = render(<Cities view='grid' />)
    for (const [text, wrong] of [
      ['Αθήνα', undefined],
      ['643.452,5', 'x'],
      ['18/9/1834', undefined],
    ]) {
      await user.dblClick(screen.getAllByText(String(text))[0])
      if (wrong) await user.keyboard('{Control>}a{/Control}ξ{Enter}')
      expect(findEnglish()).toEqual([])
      await user.keyboard('{Escape}{Escape}')
    }
  })

  it('leaves no English after a paste, in the status bar and in the bulk edit', async () => {
    const { user } = render(<Cities view='grid' />)
    act(() => {
      screen
        .getAllByText('Αθήνα')
        .at(-1)
        ?.closest<HTMLElement>('[role=gridcell]')
        ?.focus()
      table.setCellSelection([
        {
          anchorRowId: '1',
          anchorColumnId: 'region',
          focusRowId: '2',
          focusColumnId: 'isCapital',
        },
      ])
    })
    const paste = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), {
      clipboardData: { getData: () => 'ξ' },
    })
    await act(async () => {
      document.activeElement?.dispatchEvent(paste)
    })
    expect(document.querySelectorAll('[data-slot=data-grid-message]')).toHaveLength(8)
    act(() => {
      void table.cellChanges.change([{ rowId: '2', columnId: 'people', value: 1000.5 }])
    })
    expect(document.querySelectorAll('[data-slot=data-grid-unsaved]')).toHaveLength(1)
    expect(screen.getByText(/644\.453/)).toBeInTheDocument()
    expect(findEnglish()).toEqual([])

    await user.click(screen.getByRole('button', { name: inGreek('Edit cells') }))
    expect(screen.getByRole('textbox', { name: inGreek('Value') })).toBeVisible()
    expect(findEnglish()).toEqual([])
  })

  it('leaves no English after a turn of an agent', async () => {
    render(<Cities view='grid' />)
    const agent = createAgent()
    const run = async (steps: unknown[][]) => {
      const { error } = await act(() =>
        agent.act({
          steps: steps.map(([action, ...args]) => ({
            ref: 'Πράκτορας',
            action: String(action),
            args,
          })),
        }),
      )
      expect(error).toBeUndefined()
      expect(findEnglish()).toEqual([])
    }
    await run([
      ['filter', 'region', ['Αττική', 'Αχαΐα']],
      ['search', 'α'],
      ['sort', [{ column: 'name' }]],
      ['columns', { hide: ['one'] }],
      ['select', 'matching'],
      ['read'],
      ['edit', [{ row: 'r1', column: 'people', value: 1 }]],
    ])
    const marks = document.querySelectorAll('[data-slot=data-grid-agent-change]')
    expect(marks).toHaveLength(1)
    // The cells are in closed groups after this.
    await run([['group', ['region']]])
    const bar = document.querySelector('[data-slot=data-table-agent-bar]')
    expect(bar?.querySelectorAll('[data-slot=badge]')).toHaveLength(7)
  })

  it('writes numbers and dates as the page does', () => {
    render(<Cities view='table' />)
    act(() => {
      table.setColumnFilters([
        { id: 'people', value: [1000, 700000] },
        {
          id: 'founded',
          value: { from: new Date(1830, 0, 1), to: new Date(1840, 0, 1) },
        },
      ])
      table.setGrouping(['region'])
    })
    expect(screen.getAllByText('807.140,5').length).toBeGreaterThan(0)
    expect(screen.getByText(/1\.000.*700\.000/)).toBeInTheDocument()
    expect(screen.getByText(/1 Ιαν 1830.*1 Ιαν 1840/)).toBeInTheDocument()
  })
})
