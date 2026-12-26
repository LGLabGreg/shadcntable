import { act, screen, waitFor, within } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableLocaleProvider } from '@/registry/components/shadcntable/data-table-locale-provider'
import { DataTablePivotPanel } from '@/registry/components/shadcntable/data-table-pivot'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { DataTableViews } from '@/registry/components/shadcntable/data-table-views'
import { expanding } from '@/registry/components/shadcntable/features/expanding'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { pinning } from '@/registry/components/shadcntable/features/pinning'
import {
  type PivotState,
  pivot,
  pivotLocale,
} from '@/registry/components/shadcntable/features/pivot'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import { getExportSheet, toCsv } from '@/registry/components/shadcntable/lib/export'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import {
  type PivotSourceRow,
  type PivotValue,
  createPivotModel,
  parsePivot,
} from '@/registry/components/shadcntable/lib/pivot'
import { readTableState } from '@/registry/components/shadcntable/lib/table-state'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import {
  type PivotRow,
  usePivotTable,
} from '@/registry/components/shadcntable/use-pivot-table'
import { render } from '@/vitest.utils'

interface Order {
  region: string | null
  status: string
  quarter: string
  amount: number | null
  placed: Date
}

const order = (
  region: string | null,
  status: string,
  quarter: string,
  amount: number | null,
  day = 1,
): Order => ({ region, status, quarter, amount, placed: new Date(2026, 0, day) })

const orders = [
  order('Europe', 'Paid', 'Q1', 1000, 3),
  order('Europe', 'Paid', 'Q2', 200, 9),
  order('Europe', 'Open', 'Q1', 34.5),
  order('Asia', 'Paid', 'Q2', 500),
  order('Asia', 'Open', 'Q2', 70),
]

const toRows = (items: object[]): PivotSourceRow[] =>
  items.map((original) => ({
    original,
    getValue: (id) => Object.entries(original).find(([key]) => key === id)?.[1],
  }))

const sum: PivotValue = { field: 'amount', fn: 'sum' }
const byRegion: PivotState = {
  rows: ['region', 'status'],
  columns: ['quarter'],
  values: [sum],
}

const sourceFeatures = dataTableFeatures(filtering, pivot)
const resultFeatures = dataTableFeatures(expanding, sorting, pinning)
type SourceFeatures = typeof sourceFeatures
type ResultFeatures = typeof resultFeatures

const helper = createDataTableColumnHelper<SourceFeatures, Order>()
const columns = helper.columns([
  helper.accessor('region', { header: 'Region' }),
  helper.accessor('status', { header: 'Status' }),
  helper.accessor('quarter', { header: 'Quarter' }),
  helper.accessor('amount', { header: 'Amount' }),
  helper.accessor('placed', { header: 'Placed' }),
  helper.display({ id: 'actions', cell: () => null }),
])

let source: DataTableInstance<SourceFeatures, Order>
let result: DataTableInstance<ResultFeatures, PivotRow>

interface OrdersProps {
  grid?: boolean
  data?: Order[]
  initial?: PivotState
  max?: number
  views?: boolean
}

function Orders({ grid, data = orders, initial = byRegion, max, views }: OrdersProps) {
  'use no memo'
  const table = useDataTable({
    features: sourceFeatures,
    columns,
    data,
    initialState: { pivot: initial },
    maxPivotColumns: max,
  })
  const pivoted = usePivotTable(table, {
    features: resultFeatures,
    header: DataTableSortHeader,
  })
  useLayoutEffect(() => {
    source = table
    result = pivoted
  }, [table, pivoted])
  return (
    <>
      <DataTablePivotPanel table={table} />
      {views && <DataTableViews table={table} storage='pivot' />}
      {grid ? (
        <DataGrid table={pivoted} aria-label='Orders' />
      ) : (
        <DataTable table={pivoted} />
      )}
    </>
  )
}

const list = (name: string) => screen.getByRole('group', { name })
const getFields = (name: string) =>
  [...list(name).querySelectorAll('[data-pivot-field]')].map((field) => field.textContent)
const getField = (name: string) =>
  within(list('Fields').parentElement!).getByRole('button', { name })
const getSheet = () => getExportSheet(result)

describe('createPivotModel', () => {
  it.each([
    ['sum', 1234.5, 1804.5],
    ['count', 3, 5],
    ['mean', 411.5, 360.9],
    ['min', 34.5, 34.5],
    ['max', 1000, 1000],
  ] as const)('works out the %s of a group and of everything', (fn, europe, all) => {
    const value = { field: 'amount', fn }
    const model = createPivotModel(toRows(orders), { ...byRegion, values: [value] }, 100)
    expect(model.rows.map(({ id }) => id)).toEqual(['region:Asia', 'region:Europe'])
    expect(model.rows[1].getTotal(value)).toBe(europe)
    expect(model.total.getTotal(value)).toBe(all)
  })

  it('has a total for each cell, group and column, and nothing for an empty cell', () => {
    const { rows, columns, total } = createPivotModel(toRows(orders), byRegion, 100)
    const [asia, europe] = rows
    const [q1, q2] = columns.map(({ id }) => id)
    expect([q1, q2]).toEqual(['quarter:Q1', 'quarter:Q2'])
    expect([europe.getTotal(sum, q1), europe.getTotal(sum, q2)]).toEqual([1034.5, 200])
    expect([asia.getTotal(sum, q1), asia.getTotal(sum, q2)]).toEqual([undefined, 570])
    expect(europe.subRows.map((row) => row.getTotal(sum, q1))).toEqual([34.5, 1000])
    expect([total.getTotal(sum, q1), total.getTotal(sum, q2)]).toEqual([1034.5, 770])
  })

  it('averages the rows of a group, not the averages in it', () => {
    const mean: PivotValue = { field: 'amount', fn: 'mean' }
    const rows = toRows([
      order('Europe', 'Paid', 'Q1', 10),
      order('Europe', 'Paid', 'Q1', 20),
      order('Europe', 'Open', 'Q1', 60),
    ])
    const model = createPivotModel(rows, { ...byRegion, values: [mean] }, 100)
    expect(model.rows[0].getTotal(mean)).toBe(30)
  })

  it('puts every kind of missing value in one group, after the others', () => {
    const items = [null, undefined, '', Number.NaN, new Date(Number.NaN), 0, false, 'b']
    const model = createPivotModel(
      toRows(items.map((region) => ({ region }))),
      { rows: ['region'], columns: [], values: [] },
      100,
    )
    expect(model.rows.map(({ values }) => values[0])).toEqual([0, 'b', false, undefined])
    expect(model.rows.at(-1)?.sourceRows).toHaveLength(5)
  })

  it('leaves missing numbers out of an average, and gives none without numbers', () => {
    const rows = toRows([
      order('Europe', 'Paid', 'Q1', 10),
      order('Europe', 'Paid', 'Q1', null),
      order('Asia', 'Paid', 'Q1', null),
    ])
    const { rows: groups } = createPivotModel(rows, byRegion, 100)
    const get = (index: number, fn: PivotValue['fn']) =>
      groups[index].getTotal({ field: 'amount', fn })
    expect([get(1, 'mean'), get(1, 'min'), get(1, 'max'), get(1, 'sum')]).toEqual([
      10, 10, 10, 10,
    ])
    expect(get(0, 'mean')).toBeUndefined()
    expect(get(0, 'min')).toBeUndefined()
  })

  it('leaves empty text and invalid numbers out of an average', () => {
    const rows = toRows([{ amount: 10 }, { amount: '' }, { amount: Number.NaN }])
    const { total } = createPivotModel(rows, { rows: [], columns: [], values: [] }, 100)
    expect(total.getTotal({ field: 'amount', fn: 'mean' })).toBe(10)
    expect(total.getTotal(sum)).toBe(10)
  })

  it('sorts numbers and dates by value', () => {
    const get = (values: unknown[]) =>
      createPivotModel(
        toRows(values.map((key) => ({ key }))),
        { rows: ['key'], columns: [], values: [] },
        100,
      ).rows.map((row) => row.values[0])
    expect(get([10, 9, -1])).toEqual([-1, 9, 10])
    expect(get(['v10', 'v9'])).toEqual(['v9', 'v10'])
    const [late, early] = [new Date(2026, 5, 1), new Date(2025, 5, 1)]
    expect(get([late, early])).toEqual([early, late])
  })

  it('keeps groups apart when their text has the signs of an id', () => {
    const model = createPivotModel(
      toRows([
        { a: 'x>b:y', b: 'z' },
        { a: 'x', b: 'y>b:z' },
      ]),
      { rows: ['a', 'b'], columns: [], values: [] },
      100,
    )
    const ids = model.rows.flatMap((row) => [row.id, ...row.subRows.map(({ id }) => id)])
    expect(new Set(ids).size).toBe(4)
  })

  it('stops at the most columns, and says how many are left out', () => {
    const rows = toRows(
      Array.from({ length: 500 }, (_, index) => order('Asia', 'Paid', `C${index}`, 1)),
    )
    const model = createPivotModel(rows, byRegion, 100)
    expect(model.columns).toHaveLength(100)
    expect(model.hiddenColumns).toBe(400)
    // The totals still count every row.
    expect(model.total.getTotal(sum)).toBe(500)
    const two = { ...byRegion, values: [sum, { field: 'amount', fn: 'max' as const }] }
    expect(createPivotModel(rows, two, 100).columns).toHaveLength(50)
    expect(createPivotModel(rows, two, 100).hiddenColumns).toBe(900)
  })

  it('pivots 10,000 rows in less than 200 ms', () => {
    const rows = toRows(
      Array.from({ length: 10_000 }, (_, index) =>
        order(`Region ${index % 50}`, `Status ${index % 7}`, `C${index % 40}`, index),
      ),
    )
    const values: PivotValue[] = [sum, { field: 'amount', fn: 'mean' }]
    const run = () => {
      const start = performance.now()
      const model = createPivotModel(rows, { ...byRegion, values }, 100)
      const read = (row: (typeof model.rows)[number]) => {
        for (const value of values) {
          row.getTotal(value)
          for (const { id } of model.columns) row.getTotal(value, id)
        }
        row.subRows.forEach(read)
      }
      read(model.total)
      return performance.now() - start
    }
    // The best of three: other tests run at the same time.
    const best = Math.min(run(), run(), run())
    expect(best).toBeLessThan(200)
  })
})

describe('parsePivot', () => {
  it('reads its own JSON', () => {
    expect(parsePivot(JSON.parse(JSON.stringify(byRegion)))).toEqual(byRegion)
  })

  it.each([undefined, null, 'x', [], { rows: 'region', values: {} }])(
    'reads %j as no fields',
    (json) => {
      expect(parsePivot(json)).toEqual({ rows: [], columns: [], values: [] })
    },
  )

  it('leaves out what it does not know, and what is there twice', () => {
    const json = {
      rows: ['region', 'region', 'gone', 3],
      columns: null,
      values: [
        sum,
        sum,
        { field: 'amount', fn: 'toString' },
        { field: 'gone', fn: 'sum' },
      ],
    }
    expect(parsePivot(json, ['region', 'amount'])).toEqual({
      rows: ['region'],
      columns: [],
      values: [sum],
    })
  })
})

describe('usePivotTable', () => {
  it.each([
    ['DataTable', false],
    ['DataGrid', true],
  ])('shows the result in a %s', async (_name, grid) => {
    const { user } = render(<Orders grid={grid} />)
    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent)
    expect(headers).toEqual(['Region', 'Status', 'Q1', 'Q2', 'Total'])
    const role = grid ? 'gridcell' : 'cell'
    expect(screen.getByRole(role, { name: '1,234.5' })).toBeInTheDocument()
    // The totals of everything.
    expect(screen.getByText('1,804.5')).toBeInTheDocument()
    expect(screen.queryByText('Paid')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Expand row Europe' }))
    expect(screen.getByRole(role, { name: 'Paid' })).toBeInTheDocument()
    expect(screen.getByRole(role, { name: '1,200' })).toBeInTheDocument()
  })

  it('writes numbers in the language of the page', () => {
    document.documentElement.lang = 'de'
    render(<Orders />)
    expect(screen.getByText('1.804,5')).toBeInTheDocument()
    document.documentElement.lang = 'en'
  })

  it('has a header above the values of a column when there are several', () => {
    const values: PivotValue[] = [sum, { field: 'amount', fn: 'count' }]
    render(<Orders initial={{ ...byRegion, values }} />)
    expect(screen.getAllByRole('columnheader', { name: /^Q1$/ })).toHaveLength(1)
    expect(screen.getAllByRole('columnheader', { name: /Sum of Amount/ })).toHaveLength(3)
    expect(result.getColumn('quarter:Q1>amount:count')?.columnDef.meta?.label).toBe(
      'Q1 / Count of Amount',
    )
  })

  it('has a column of totals next to a field with the id total', () => {
    const totalHelper = createDataTableColumnHelper<SourceFeatures, { total: string }>()
    const totalColumns = totalHelper.columns([
      totalHelper.accessor('total', { header: 'Size' }),
      totalHelper.accessor((row) => row.total.length, { id: 'amount' }),
      totalHelper.accessor(() => 'Q1', { id: 'quarter' }),
    ])
    const data = [{ total: 'Small' }, { total: 'Big' }]
    const values: PivotValue[] = [sum, { field: 'amount', fn: 'count' }]
    const initial = { rows: ['total'], columns: ['quarter'], values }
    function Sizes() {
      'use no memo'
      const table = useDataTable({
        features: sourceFeatures,
        columns: totalColumns,
        data,
        initialState: { pivot: initial },
      })
      return <DataTable table={usePivotTable(table, { features: resultFeatures })} />
    }
    render(<Sizes />)
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Q1',
      'Total',
      'Size',
      'Sum of amount',
      'Count of amount',
      'Sum of amount',
      'Count of amount',
    ])
    expect(screen.getAllByText('Big')).toHaveLength(1)
  })

  it('has one row of totals without row fields', () => {
    render(<Orders initial={{ ...byRegion, rows: [] }} />)
    expect(result.getRowModel().rows).toHaveLength(1)
    expect(screen.getByRole('cell', { name: '1,804.5' })).toBeInTheDocument()
  })

  it('sorts by a row field and by a generated column', async () => {
    const { user } = render(<Orders />)
    const getRegions = () =>
      result.getSortedRowModel().rows.map(({ original }) => original.values[0])
    const header = screen.getByRole('columnheader', { name: 'Region' })
    await user.click(within(header).getByRole('button'))
    await user.click(within(header).getByRole('button'))
    expect(getRegions()).toEqual(['Europe', 'Asia'])
    act(() => result.setSorting([{ id: 'quarter:Q2>amount:sum', desc: true }]))
    expect(getRegions()).toEqual(['Asia', 'Europe'])
    // An empty cell is last in both directions, and the rows in a group are sorted too.
    for (const desc of [true, false]) {
      act(() => result.setSorting([{ id: 'quarter:Q1>amount:sum', desc }]))
      expect(getRegions()).toEqual(['Europe', 'Asia'])
      expect(
        result
          .getSortedRowModel()
          .rows[0].subRows.map(({ original }) => original.values[1]),
      ).toEqual(desc ? ['Paid', 'Open'] : ['Open', 'Paid'])
    }
  })

  it('pins a generated column', () => {
    render(<Orders />)
    act(() => result.getColumn('amount:sum')?.pin('start'))
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Total')
  })

  it('counts the rows that the filters keep, and keeps groups open', () => {
    render(<Orders />)
    act(() => result.getRow('region:Europe').toggleExpanded())
    act(() => source.setColumnFilters([{ id: 'status', value: 'Paid' }]))
    expect(source.getPivotModel().total.getTotal(sum)).toBe(1700)
    expect(result.getRow('region:Europe').getIsExpanded()).toBe(true)
    expect(screen.getByRole('cell', { name: 'Paid' })).toBeInTheDocument()
  })

  it('does no work again when nothing changed', () => {
    const { rerender } = render(<Orders />)
    const model = source.getPivotModel()
    const defs = result.options.columns
    rerender(<Orders />)
    act(() => result.setSorting([{ id: 'region', desc: true }]))
    expect(source.getPivotModel()).toBe(model)
    expect(result.options.columns).toBe(defs)
    act(() => source.setPivot({ ...byRegion, columns: [] }))
    expect(source.getPivotModel()).not.toBe(model)
  })

  it('exports the groups with their totals, open or not', async () => {
    render(<Orders data={[...orders, order(null, 'Paid', 'Q1', 5)]} />)
    expect(toCsv(await getSheet()).split('\r\n')).toEqual([
      'Region,Status,Q1 / Sum of Amount,Q2 / Sum of Amount,Total / Sum of Amount',
      'Asia,Total,,570,570',
      'Asia,Open,,70,70',
      'Asia,Paid,,500,500',
      'Europe,Total,1034.5,200,1234.5',
      'Europe,Open,34.5,,34.5',
      'Europe,Paid,1000,200,1200',
      'No value,Total,5,,5',
      'No value,Paid,5,,5',
      'Total,,1039.5,770,1809.5',
    ])
  })
})

describe('DataTablePivotPanel', () => {
  beforeEach(() => localStorage.clear())

  it('lists the fields, and names the values', () => {
    render(<Orders />)
    expect(getFields('Fields')).toEqual(['Placed'])
    expect(getFields('Rows')).toEqual(['Region', 'Status'])
    expect(getFields('Columns')).toEqual(['Quarter'])
    expect(getFields('Values')).toEqual(['Sum of Amount'])
  })

  it('moves a field with the keyboard', async () => {
    const { user } = render(<Orders />)
    act(() => getField('Status').focus())
    await user.keyboard(' {ArrowUp} ')
    expect(source.state.pivot.rows).toEqual(['status', 'region'])
    await user.keyboard(' {ArrowRight} ')
    expect(source.state.pivot).toMatchObject({ rows: ['region'] })
    expect(source.state.pivot.columns).toContain('status')
    expect(getField('Status')).toHaveFocus()
  })

  it('leaves everything as it was after Escape', async () => {
    const { user } = render(<Orders />)
    act(() => getField('Status').focus())
    await user.keyboard(' {ArrowRight}{Escape}')
    expect(source.state.pivot).toEqual(byRegion)
  })

  it('moves and removes a field from its menu', async () => {
    const { user } = render(<Orders />)
    await user.click(screen.getByRole('button', { name: 'Options for Placed' }))
    await user.click(screen.getByRole('menuitem', { name: 'Move to Values' }))
    expect(source.state.pivot.values).toEqual([sum, { field: 'placed', fn: 'count' }])
    await user.click(screen.getByRole('button', { name: 'Options for Region' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    expect(source.state.pivot.rows).toEqual(['status'])
    expect(getFields('Fields')).toEqual(['Region'])
  })

  it('changes how a value is added up', async () => {
    const { user } = render(<Orders />)
    await user.click(screen.getByRole('button', { name: 'Options for Amount' }))
    expect(screen.getByRole('menuitemradio', { name: 'Sum' })).toBeChecked()
    await user.click(screen.getByRole('menuitemradio', { name: 'Average' }))
    expect(source.state.pivot.values).toEqual([{ field: 'amount', fn: 'mean' }])
    expect(getFields('Values')).toEqual(['Average of Amount'])
    expect(screen.getByText('360.9')).toBeInTheDocument()
  })

  it('says when columns are left out', () => {
    render(<Orders max={1} />)
    expect(screen.getByText(/^Columns that don’t fit: 1\./)).toHaveRole('status')
  })

  it('takes other words', () => {
    render(
      <DataTableLocaleProvider
        sections={[pivotLocale.with({ rows: 'Zeilen', total: 'Gesamt' })]}
      >
        <Orders />
      </DataTableLocaleProvider>,
    )
    expect(getFields('Zeilen')).toEqual(['Region', 'Status'])
    expect(screen.getByRole('columnheader', { name: 'Gesamt' })).toBeInTheDocument()
  })

  it('is part of a saved view', async () => {
    const { user } = render(<Orders views />)
    expect(readTableState(source)).toMatchObject({ pivot: byRegion })
    await user.click(screen.getByRole('button', { name: 'Views' }))
    await user.type(await screen.findByRole('textbox'), 'Regions{Enter}')
    act(() => source.setPivot({ rows: [], columns: [], values: [] }))
    await user.click(screen.getByRole('button', { name: 'Regions' }))
    await waitFor(() => expect(source.state.pivot).toEqual(byRegion))
  })
})

it('gives its state to the app', async () => {
  const onPivotChange = vi.fn()
  function Controlled() {
    'use no memo'
    const table = useDataTable({
      features: sourceFeatures,
      columns,
      data: orders,
      state: { pivot: byRegion },
      onPivotChange,
    })
    return <DataTablePivotPanel table={table} />
  }
  const { user } = render(<Controlled />)
  await user.click(screen.getByRole('button', { name: 'Options for Status' }))
  await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
  expect(onPivotChange).toHaveBeenCalledWith({ ...byRegion, rows: ['region'] })
  // The app didn't change it.
  expect(getFields('Rows')).toEqual(['Region', 'Status'])
})
