import { act, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import readExcelFile from 'read-excel-file/universal'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type Product, products } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableExport } from '@/registry/components/shadcntable/data-table-export'
import { editing } from '@/registry/components/shadcntable/features/editing'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { excelFormat } from '@/registry/components/shadcntable/lib/excel'
import {
  type ExportRows,
  type ExportSheet,
  csvFormat,
  exportTable,
  getExportSheet,
  toCsv,
} from '@/registry/components/shadcntable/lib/export'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import {
  type UseDataTableOptions,
  useDataTable,
} from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

const helper = createDataTableColumnHelper<FullFeatures, Product>()
const columns = helper.columns([
  helper.display({ id: 'select', cell: () => 'x' }),
  helper.accessor('name', { header: 'Name', meta: { filter: textFilter() } }),
  helper.accessor('category', { header: () => 'Type', meta: { label: 'Category' } }),
  helper.accessor('status', { cell: ({ getValue }) => getValue().toUpperCase() }),
  helper.accessor('price', { header: 'Price' }),
  helper.accessor('createdAt', { header: 'Created', cell: () => null }),
])

type Options = Partial<UseDataTableOptions<FullFeatures, Product>>
let table: DataTableInstance<FullFeatures, Product>
const expose = (instance: typeof table) => {
  table = instance
}

function ExportGrid({
  fetchRows,
  formats,
  ...options
}: Options & {
  fetchRows?: (rows: ExportRows) => Promise<Product[]>
  formats?: (typeof csvFormat)[]
}) {
  const instance = useDataTable({
    features: fullFeatures,
    columns,
    data: products,
    getRowId: ({ id }) => id,
    ...options,
  })
  expose(instance)
  return (
    <>
      <DataTableExport
        table={instance}
        fileName='products'
        fetchRows={fetchRows}
        formats={formats}
      />
      <DataGrid table={instance} aria-label='Products' />
    </>
  )
}

const getColumn = ({ rows }: ExportSheet, index = 0) => rows.map((row) => row[index])

describe('getExportSheet', () => {
  it('has a last line for the columns with a footer value, but not of a selection', async () => {
    const withTotals = helper.columns([
      helper.accessor('name', { header: 'Name' }),
      helper.accessor('price', { header: 'Price', meta: { exportFooter: () => 2695 } }),
    ])
    render(<ExportGrid columns={withTotals} />)
    const { rows } = await getExportSheet(table)
    expect(rows).toHaveLength(6)
    expect(rows.at(-1)).toEqual([undefined, 2695])
    URL.createObjectURL = () => 'blob:x'
    expect(await exportTable(table, { fileName: 'products' })).toBe(5)
    act(() => table.getRow('1').toggleSelected())
    expect((await getExportSheet(table, { rows: 'selected' })).rows).toEqual([
      ['Laptop Pro', 1299],
    ])
  })

  it('has the last line below the rows of the server too', async () => {
    const withTotals = helper.columns([
      helper.accessor('price', { header: 'Price', meta: { exportFooter: () => 2695 } }),
    ])
    render(
      <ExportGrid
        columns={withTotals}
        data={products.slice(0, 2)}
        manualPagination
        rowCount={5}
      />,
    )
    const fetchRows = async () => products
    const sheet = await getExportSheet(table, { fetchRows })
    expect(getColumn(sheet)).toEqual([1299, 49, 299, 599, 449, 2695])
    expect(sheet.rowCount).toBe(5)
    act(() => table.setRowSelection({ '1': true, '5': true }))
    const selected = await getExportSheet(table, { rows: 'selected', fetchRows })
    expect(selected.rows).toHaveLength(5)
  })

  it('has raw values, and the names of the columns', async () => {
    render(<ExportGrid />)
    const { titles, rows } = await getExportSheet(table)
    expect(titles).toEqual(['Name', 'Category', 'status', 'Price', 'Created'])
    expect(rows).toHaveLength(5)
    expect(rows[0]).toEqual([
      'Laptop Pro',
      'Electronics',
      'active',
      1299,
      products[0].createdAt,
    ])
  })

  it('follows the order, pinning, visibility and sorting of the table', async () => {
    render(
      <ExportGrid
        initialState={{
          sorting: [{ id: 'price', desc: true }],
          columnOrder: ['price', 'name'],
          columnPinning: { start: ['createdAt'], end: ['name'] },
          columnVisibility: { status: false },
          pagination: { pageIndex: 0, pageSize: 2 },
        }}
      />,
    )
    const sheet = await getExportSheet(table)
    expect(sheet.titles).toEqual(['Created', 'Price', 'Category', 'Name'])
    expect(getColumn(sheet, 1)).toEqual([1299, 599, 449, 299, 49])
  })

  it('has the selected, the filtered or all rows', async () => {
    render(<ExportGrid />)
    act(() => {
      table.setColumnFilters([{ id: 'name', value: 'o' }])
      table.setRowSelection({ '1': true, '3': true })
      table.setSorting([{ id: 'name', desc: false }])
    })
    const names = async (rows: ExportRows) =>
      getColumn(await getExportSheet(table, { rows }))
    expect(await names('filtered')).toEqual([
      'Laptop Pro',
      'Monitor',
      'Office Chair',
      'Wireless Mouse',
    ])
    expect(await names('selected')).toEqual(['Laptop Pro', 'Office Chair'])
    expect(await names('all')).toEqual(products.map(({ name }) => name))
  })

  it('has the rows of groups that are closed, without a row for the group', async () => {
    render(<ExportGrid initialState={{ grouping: ['category', 'status'] }} />)
    const sheet = await getExportSheet(table)
    // Grouped columns come first, as in the table.
    expect(sheet.titles).toEqual(['Category', 'status', 'Name', 'Price', 'Created'])
    expect(sheet.rows.map((row) => row.slice(0, 3).join())).toEqual([
      'Electronics,active,Laptop Pro',
      'Electronics,active,Wireless Mouse',
      'Electronics,active,Monitor',
      'Furniture,inactive,Office Chair',
      'Furniture,pending,Standing Desk',
    ])
  })

  it('has every row of a tree', async () => {
    render(
      <ExportGrid
        data={products.slice(0, 1)}
        getSubRows={({ id }) => (id === '1' ? products.slice(1, 3) : undefined)}
      />,
    )
    expect(getColumn(await getExportSheet(table))).toEqual([
      'Laptop Pro',
      'Wireless Mouse',
      'Office Chair',
    ])
  })

  it('has the new value of a cell that is still saving', async () => {
    const editingFeatures = dataTableFeatures(editing)
    const editable = createDataTableColumnHelper<typeof editingFeatures, Product>()
    const editableColumns = editable.columns([editable.accessor('name', {})])
    const { result } = renderHook(() =>
      useDataTable({
        features: editingFeatures,
        columns: editableColumns,
        data: products,
        getRowId: ({ id }) => id,
        onCellsChange: () => new Promise(() => {}),
      }),
    )
    void result.current.cellChanges.change([
      { rowId: '1', columnId: 'name', value: 'New' },
    ])
    expect(getColumn(await getExportSheet(result.current))[0]).toBe('New')
  })

  it('uses exportValue, also for a column without a value of its own', async () => {
    const own = helper.columns([
      helper.accessor('status', {
        meta: { exportValue: (status) => (status === 'active' ? 1 : 0) },
      }),
      helper.display({
        id: 'link',
        meta: { exportValue: (_, row) => `/${(row as Product).id}` },
      }),
    ])
    render(<ExportGrid columns={own} />)
    const { titles, rows } = await getExportSheet(table)
    expect(titles).toEqual(['status', 'link'])
    expect(rows.slice(1, 3)).toEqual([
      [1, '/2'],
      [0, '/3'],
    ])
  })

  it('gets rows from the server when it has only a page', async () => {
    const fetchRows = vi.fn<(rows: ExportRows) => Promise<Product[]>>(
      async () => products,
    )
    render(<ExportGrid data={products.slice(0, 2)} manualPagination rowCount={5} />)
    const names = async (rows: ExportRows) =>
      getColumn(await getExportSheet(table, { rows, fetchRows }))
    expect(await names('filtered')).toHaveLength(5)
    expect(await names('all')).toHaveLength(5)
    expect(fetchRows.mock.calls).toEqual([['filtered'], ['all']])

    // The selected rows are here, so there is nothing to ask for.
    act(() => table.setRowSelection({ '2': true }))
    expect(await names('selected')).toEqual(['Wireless Mouse'])
    expect(fetchRows).toHaveBeenCalledTimes(2)
    act(() => table.setRowSelection({ '2': true, '4': true }))
    await names('selected')
    expect(fetchRows).toHaveBeenLastCalledWith('selected')
  })
})

describe('CSV', () => {
  it.each([
    ['plain', 'plain'],
    ['a "b"', '"a ""b"""'],
    ['a,b', '"a,b"'],
    ['a;b', '"a;b"'],
    ['a\nb\r\nc', '"a\nb\r\nc"'],
    ['naïve 日本 🎉', 'naïve 日本 🎉'],
    [null, ''],
    [undefined, ''],
    [Number.NaN, 'NaN'],
    [-5, '-5'],
    [1e21, '1e+21'],
    [-1e-7, '-1e-7'],
    [true, 'true'],
    [['a', 'b'], '"a, b"'],
    [new Date(2024, 0, 5), '2024-01-05'],
    [new Date(2024, 0, 5, 9, 30), '2024-01-05 09:30:00'],
    ['-5', '-5'],
    ['+44 20 7946', '+44 20 7946'],
    ['=1+1', "'=1+1"],
    ['+1+1', "'+1+1"],
    ['-1+1', "'-1+1"],
    ['@SUM(A1)', "'@SUM(A1)"],
    ['  =1+1', "'  =1+1"],
    ['\n=1', '"\'\n\'=1"'],
    ['\t=1', '"\'\t\'=1"'],
    // Excel with `;` splits these inside the quotes.
    ['x;=1+1', '"x;\'=1+1"'],
    ['x\t@SUM(A1)', '"x\t\'@SUM(A1)"'],
    ['x\r\n-1+1', '"x\r\n\'-1+1"'],
    ['x; "=1+1"', '"x;\' ""=1+1"""'],
    ['x;-5;y=1', '"x;-5;y=1"'],
    ['x,=1', '"x,=1"'],
    ['\tx', '"\'\tx"'],
    ['\rx', '"\'\rx"'],
    ['＝1+1', "'＝1+1"],
    ['=HYPERLINK("http://x","y")', '"\'=HYPERLINK(""http://x"",""y"")"'],
  ])('writes %j as %j', (value, field) => {
    expect(toCsv({ titles: ['a'], rows: [[value]] })).toBe(`a\r\n${field}`)
  })

  it('protects titles too, and takes another separator', () => {
    expect(toCsv({ titles: ['=a', 'b'], rows: [[1.5, 2]] }, ';')).toBe("'=a;b\r\n1.5;2")
  })

  it('quotes a value with its own separator, and protects from the others', () => {
    const rows = [['a|b', 'c'], ['x,=1']]
    expect(toCsv({ titles: ['=|'], rows }, '|')).toBe(`"'=|"\r\n"a|b"|c\r\n"x,'=1"`)
  })

  it('starts with a mark that tells Excel it is UTF-8', async () => {
    const blob = await csvFormat.write({ titles: ['é'], rows: [] })
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([
      0xef, 0xbb, 0xbf, 0xc3, 0xa9,
    ])
  })
})

describe('Excel', () => {
  it('keeps numbers, dates and booleans, and never runs text', async () => {
    const day = new Date(2024, 0, 5)
    const moment = new Date(2024, 6, 5, 23, 30, 15)
    const row = [-5.5, day, moment, true, '=1+1', '007', -0, 'é 🎉\n"x"', ['a', 'b']]
    const empty = [
      null,
      undefined,
      '',
      Number.NaN,
      new Date(Number.NaN),
      0,
      BigInt(1),
      {},
      'end',
    ]
    const blob = await excelFormat.write({
      titles: row.map((_, index) => `=C${index}`),
      rows: [row, empty],
    })
    const [{ data }] = await readExcelFile(await blob.arrayBuffer())
    // A date in the file has no time zone. The reader gives it as UTC.
    const inFile = (text: string) => new Date(`${text}Z`)
    expect(data[0][0]).toBe('=C0')
    expect(data[1]).toEqual([
      -5.5,
      inFile('2024-01-05T00:00'),
      inFile('2024-07-05T23:30:15'),
      true,
      '=1+1',
      '007',
      0,
      'é 🎉\n"x"',
      'a, b',
    ])
    expect(data[2].slice(0, 7)).toEqual([null, null, null, 'NaN', null, 0, '1'])
  })
})

it('writes dates that Excel does not have as text', async () => {
  const dates = [new Date(1850, 5, 1), new Date(1900, 1, 28), new Date(1900, 2, 1)]
  const blob = await excelFormat.write({ titles: ['a', 'b', 'c'], rows: [dates] })
  const [{ data }] = await readExcelFile(await blob.arrayBuffer())
  expect(data[1]).toEqual(['1850-06-01', '1900-02-28', new Date('1900-03-01T00:00Z')])
})

describe('DataTableExport', () => {
  const files: Array<{ name: string; blob: Blob }> = []
  let blob: Blob
  beforeEach(() => {
    files.length = 0
    URL.createObjectURL = (object) => {
      blob = object as Blob
      return 'blob:x'
    }
    URL.revokeObjectURL = () => {}
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      files.push({ name: this.download, blob })
    })
  })

  const choose = async (name: string | RegExp) => {
    await userEvent.click(screen.getByRole('button', { name: 'Export' }))
    await userEvent.click(await screen.findByRole('menuitem', { name }))
  }
  const getChoices = async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Export' }))
    const items = await screen.findAllByRole('menuitem')
    const texts = items.map(({ textContent }) => textContent)
    await userEvent.keyboard('{Escape}')
    return texts
  }

  it('names what there is to save', async () => {
    render(<ExportGrid />)
    expect(await getChoices()).toEqual(['All rows (5)'])
    act(() => {
      table.setGlobalFilter('chair')
      table.setRowSelection({ '3': true })
    })
    expect(await getChoices()).toEqual([
      'Selected rows (1)',
      'Filtered rows (1)',
      'All rows (5)',
    ])
  })

  it('saves a file, and says so', async () => {
    render(<ExportGrid initialState={{ sorting: [{ id: 'price', desc: false }] }} />)
    await choose('All rows (5)')
    await waitFor(() => expect(files).toHaveLength(1))
    expect(files[0].name).toBe('products.csv')
    const text = await files[0].blob.text()
    expect(text.split('\r\n')[1]).toBe(
      'Wireless Mouse,Electronics,active,49,2024-02-20 18:30:00',
    )
    await waitFor(() =>
      expect(document.querySelector('[data-ui-sdk-announcer]')).toHaveTextContent(
        '5 row(s) exported',
      ),
    )
  })

  it('has a group for each kind of file', async () => {
    render(<ExportGrid formats={[csvFormat, excelFormat]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Export' }))
    const group = await screen.findByRole('group', { name: 'Excel' })
    await userEvent.click(group.querySelector('[role=menuitem]')!)
    await waitFor(() => expect(files[0]?.name).toBe('products.xlsx'))
    const [{ data }] = await readExcelFile(await files[0].blob.arrayBuffer())
    expect(data).toHaveLength(6)
  })

  it('offers the rows on the page when it can’t get the others', async () => {
    render(<ExportGrid manualPagination rowCount={100} />)
    expect(await getChoices()).toEqual(['Rows on this page (5)'])
  })

  it('offers the rows of the server, and says when they don’t come', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchRows = vi
      .fn<(rows: ExportRows) => Promise<Product[]>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(products)
    render(
      <ExportGrid
        manualPagination
        rowCount={100}
        fetchRows={fetchRows}
        initialState={{ globalFilter: 'a' }}
      />,
    )
    expect(await getChoices()).toEqual(['Filtered rows (100)', 'All rows'])
    await choose('All rows')
    expect(await screen.findByText(/^The export failed/)).toHaveRole('alert')
    expect(files).toHaveLength(0)
    await choose('All rows')
    await waitFor(() => expect(files).toHaveLength(1))
    expect(screen.queryByText(/^The export failed/)).toBeNull()
    error.mockRestore()
  })

  it('works from code', async () => {
    render(<ExportGrid />)
    act(() => table.setRowSelection({ '1': true }))
    expect(await exportTable(table, { fileName: 'mine', rows: 'selected' })).toBe(1)
    expect(files[0].name).toBe('mine.csv')
  })
})
