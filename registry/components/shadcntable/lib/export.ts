import type { RowData, TableFeatures } from '@tanstack/react-table'

import { getExportValue, isFormula, toText } from './cell-text'
import { type BaseFeatures, narrowFeatures } from './features'
import { isGroupRow, isRowSelected } from './rows'
import type { DataTableColumn, DataTableInstance, WithFeatures } from './types'

/** `filtered` is every row that the filters and the search keep, on all pages. */
export type ExportRows = 'selected' | 'filtered' | 'all'

export interface ExportSheet {
  titles: string[]
  /** One value for each title. Dates and numbers are still dates and numbers. */
  rows: unknown[][]
}

/** A kind of file. `csvFormat` is one, and `excelFormat` is in `lib/excel.ts`. */
export interface ExportFormat {
  name: string
  extension: string
  write: (sheet: ExportSheet) => Blob | Promise<Blob>
}

export interface ExportOptions<TData extends RowData> {
  /** The name of the file, without its extension. */
  fileName: string
  /** Defaults to CSV. */
  format?: ExportFormat
  /** Defaults to `filtered`. */
  rows?: ExportRows
  /**
   * Gets the rows from your server when the table has only one page of them. It is
   * asked for the selected rows only when some of them are on another page.
   */
  fetchRows?: (rows: ExportRows) => Promise<TData[]>
}

type OptionalState = Partial<
  DataTableInstance<
    WithFeatures<
      'rowSelectionFeature' | 'columnFilteringFeature' | 'globalFilteringFeature'
    >,
    RowData
  >['state']
>
type ExportColumn = DataTableColumn<BaseFeatures, RowData>

interface ExportRow {
  id: string
  original: unknown
  subRows: ExportRow[]
  getAllCellsByColumnId: () => Record<string, { getValue: () => unknown }>
}

const getState = (table: { store: { get: () => object } }) =>
  narrowFeatures<OptionalState>(table.store.get())

/** Whether a filter or the search is on. */
export function isTableFiltered(table: { store: { get: () => object } }) {
  const { columnFilters = [], globalFilter } = getState(table)
  return columnFilters.length > 0 || !!globalFilter
}

/** With `manualPagination`, the table has only a page of the server's `rowCount` rows. */
export const getServerOptions = (table: { options: object }) =>
  narrowFeatures<{ manualPagination?: boolean; rowCount?: number }>(table.options)

/** The columns that show, in the order of the table. Columns without a value are left out. */
function getExportColumns(headers: Array<{ column: object }>) {
  return headers
    .map(({ column }) => narrowFeatures<ExportColumn>(column))
    .filter((column) => !!column.accessorFn || !!column.columnDef.meta?.exportValue)
}

function getTitle({ id, columnDef: { header, meta } }: ExportColumn) {
  return meta?.label ?? (typeof header === 'string' ? header : id)
}

/** The rows of the data. A group gives its rows, and not a row for itself. */
const flatten = (rows: ExportRow[]): ExportRow[] =>
  rows.flatMap((row) =>
    isGroupRow(row) ? flatten(row.subRows) : [row, ...flatten(row.subRows)],
  )

/**
 * What to put in a file: the columns that show and the rows, sorted as in the table.
 * With a filter, `all` has the rows in the order of your data. `rowCount` leaves out
 * the last line of `exportFooter`.
 */
export async function getExportSheet<
  TFeatures extends TableFeatures,
  TData extends RowData,
>(
  table: DataTableInstance<TFeatures, TData>,
  { rows: wanted = 'filtered', fetchRows }: Omit<ExportOptions<TData>, 'fileName'> = {},
): Promise<ExportSheet & { rowCount: number }> {
  const columns = getExportColumns(table.getHeaderGroups().at(-1)?.headers ?? [])
  const toSheet = (rows: unknown[][]) => {
    // The totals of all rows would be wrong below a selection.
    const hasFooter =
      wanted !== 'selected' &&
      columns.some(({ columnDef }) => columnDef.meta?.exportFooter)
    return {
      titles: columns.map(getTitle),
      rows: hasFooter
        ? [...rows, columns.map(({ columnDef }) => columnDef.meta?.exportFooter?.())]
        : rows,
      rowCount: rows.length,
    }
  }

  const { rowsById } = table.getCoreRowModel()
  const selectedIds = Object.entries(getState(table).rowSelection ?? {})
    .filter(([, isSelected]) => isSelected)
    .map(([id]) => id)
  const isLoaded =
    !getServerOptions(table).manualPagination ||
    (wanted === 'selected' && selectedIds.every((id) => rowsById[id]))
  if (fetchRows && !isLoaded) {
    const data = await fetchRows(wanted)
    return toSheet(
      data.map((row, index) =>
        columns.map((column) =>
          getExportValue(column, column.accessorFn?.(row, index), row),
        ),
      ),
    )
  }

  const model =
    wanted === 'all' && isTableFiltered(table)
      ? table.getCoreRowModel()
      : table.getSortedRowModel()
  const rows = flatten(narrowFeatures<{ rows: ExportRow[] }>(model).rows)
    .filter((row) => wanted !== 'selected' || isRowSelected(row))
    .map((row) => {
      // A cell also has the new value of an edit that is still saving.
      const cells = row.getAllCellsByColumnId()
      return columns.map((column) =>
        getExportValue(column, cells[column.id].getValue(), row.original),
      )
    })
  return toSheet(rows)
}

// What starts a new cell in some spreadsheet. An Excel that expects `;` reads the
// quotes of a file with `,` as text, and splits at a `;` or a line break inside them.
const CELL_ENDS = /([,;\t\r\n])/

function toCsvField(value: unknown, separator: string) {
  const text = toText(value)
  // Spreadsheets show the quote in front, and don't run what is after it.
  let safe = isFormula(text) ? `'` : ''
  let start = ''
  for (const part of text.split(CELL_ENDS)) {
    // The file's own separator never splits a value, because its quotes work then.
    const isNewCell = start !== '' && start !== separator
    safe += isNewCell && isFormula(part.replaceAll('"', '')) ? `'${part}` : part
    start = CELL_ENDS.test(part) ? part : ''
  }
  return safe.includes(separator) || /[",;\t\r\n]/.test(safe)
    ? `"${safe.replaceAll('"', '""')}"`
    : safe
}

/**
 * The text of a CSV file. In countries that write `1,5`, Excel expects `;` between
 * the fields.
 */
export const toCsv = ({ titles, rows }: ExportSheet, separator = ',') =>
  [titles, ...rows]
    .map((row) => row.map((value) => toCsvField(value, separator)).join(separator))
    .join('\r\n')

export const csvFormat: ExportFormat = {
  name: 'CSV',
  extension: 'csv',
  // Excel needs the mark at the start to read letters such as `é`.
  write: (sheet) =>
    new Blob([`\uFEFF${toCsv(sheet)}`], { type: 'text/csv;charset=utf-8' }),
}

/**
 * Saves rows of the table as a file, and returns how many. The menu uses it, and you
 * can call it from a button of your own.
 *
 * @example
 * await exportTable(table, { fileName: 'people', rows: 'selected' })
 */
export async function exportTable<TFeatures extends TableFeatures, TData extends RowData>(
  table: DataTableInstance<TFeatures, TData>,
  { fileName, format = csvFormat, ...options }: ExportOptions<TData>,
): Promise<number> {
  const sheet = await getExportSheet(table, options)
  const url = URL.createObjectURL(await format.write(sheet))
  const link = document.createElement('a')
  link.href = url
  link.download = `${fileName}.${format.extension}`
  link.click()
  // Safari reads the file after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return sheet.rowCount
}
