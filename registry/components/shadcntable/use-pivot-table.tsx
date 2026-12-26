'use client'

import type { RowData } from '@tanstack/react-table'
import { type ReactNode, useContext, useMemo } from 'react'

import { DataTableExpandCell } from './data-table-expanding'
import { formatTotal, totalsLocale } from './data-table-totals'
import { type PivotFeatures, type PivotField, pivotLocale } from './features/pivot'
import { toText } from './lib/cell-text'
import { narrowFeatures } from './lib/features'
import { LocaleContext, usePageLocale } from './lib/locale'
import {
  type PivotColumn,
  type PivotModel,
  type PivotRow,
  type PivotValue,
  comparePivotValues,
  getValueId,
} from './lib/pivot'
import type {
  DataTableColumn,
  DataTableColumnDef,
  DataTableInstance,
  DataTableRow,
  WithFeatures,
} from './lib/types'
import { type UseDataTableOptions, useDataTable } from './use-data-table'

export type { PivotRow } from './lib/pivot'

type ResultFeatures = WithFeatures<'rowExpandingFeature'>

// TanStack ignores the options of features that are off.
type ColumnFeatures = ResultFeatures & WithFeatures<'rowSortingFeature'>

interface PivotDisplay<TFeatures extends ResultFeatures> {
  /**
   * The header of each column, for example `DataTableSortHeader`. Like `columns`, it
   * must stay the same function between renders.
   */
  header?: (props: {
    column: DataTableColumn<TFeatures, PivotRow>
    title: string
  }) => ReactNode
  /** Shows a total, for example as money. Keep it the same function too. */
  formatValue?: (total: unknown, value: PivotValue) => ReactNode
  /** The text of a group, such as the name of a month. Keep it the same function too. */
  formatGroup?: (value: unknown, field: string) => string
}

export type UsePivotTableOptions<TFeatures extends ResultFeatures> = Omit<
  UseDataTableOptions<TFeatures, PivotRow>,
  'columns' | 'data' | 'getRowId' | 'getSubRows'
> &
  PivotDisplay<TFeatures>

/**
 * A table with the result of the pivot state of `source`, for `DataTable` or
 * `DataGrid`. The filters and the search of `source` choose the rows that count.
 *
 * @example
 * const source = useDataTable({ features: dataTableFeatures(pivot), columns, data })
 * const table = usePivotTable(source, { features: dataTableFeatures(expanding) })
 */
export function usePivotTable<
  TSourceFeatures extends PivotFeatures,
  TData extends RowData,
  TFeatures extends ResultFeatures,
>(
  source: DataTableInstance<TSourceFeatures, TData>,
  { header, formatValue, formatGroup, ...options }: UsePivotTableOptions<TFeatures>,
): DataTableInstance<TFeatures, PivotRow> {
  'use no memo'
  const table = narrowFeatures<DataTableInstance<PivotFeatures, RowData>>(source)
  const model = table.getPivotModel()
  const fields = table.getPivotFields()
  const pageLocale = usePageLocale()
  const strings = useContext(LocaleContext)

  const columns = useMemo(
    () =>
      createPivotColumns<TFeatures>(
        model,
        fields,
        { header, formatValue, formatGroup },
        strings,
        pageLocale,
      ),
    [model, fields, header, formatValue, formatGroup, strings, pageLocale],
  )

  return useDataTable(
    narrowFeatures<UseDataTableOptions<TFeatures, PivotRow>>({
      // An open group stays open when the data or the filters change.
      autoResetExpanded: false,
      ...options,
      columns,
      data: model.rows,
      getRowId,
      getSubRows,
    }),
  )
}

// No column of the table and no group has an id like this.
const TOTAL_ID = '>total'

// A result without row fields has one row.
const getRowId = ({ id }: PivotRow) => id || 'total'
const getSubRows = ({ subRows }: PivotRow) => subRows

function createPivotColumns<TFeatures extends ResultFeatures>(
  { pivot, columns, total }: PivotModel,
  fields: PivotField[],
  { header, formatValue, formatGroup }: PivotDisplay<TFeatures>,
  strings: Readonly<Record<string, object>>,
  pageLocale: string | undefined,
): Array<DataTableColumnDef<TFeatures, PivotRow>> {
  type PivotColumnDef = DataTableColumnDef<ColumnFeatures, PivotRow>
  const locale = { ...pivotLocale.defaults, ...strings[pivotLocale.name] }
  const functions = { ...totalsLocale.defaults, ...strings[totalsLocale.name] }

  const titles = new Map(fields.map(({ id, title }) => [id, title]))
  const getTitle = (field: string) => titles.get(field) ?? field
  const getValueTitle = ({ field, fn }: PivotValue) =>
    locale.valueTitle(functions[fn], getTitle(field))
  const getGroupTitle = (value: unknown, field: string) => {
    if (value === undefined) return locale.noValue
    if (formatGroup) return formatGroup(value, field)
    // Most numbers that make groups are years and codes, without separators.
    return value instanceof Date ? formatTotal(value, pageLocale) : toText(value)
  }
  const showTotal = (row: PivotRow, value: PivotValue, columnId?: string) => {
    const result = row.getTotal(value, columnId)
    if (result == null) return null
    return formatValue ? formatValue(result, value) : formatTotal(result, pageLocale)
  }

  const createColumn = (
    title: string,
    column: Partial<PivotColumnDef> & { id: string },
  ): PivotColumnDef => ({
    header: ({ column }) =>
      header
        ? header({
            column: narrowFeatures<DataTableColumn<TFeatures, PivotRow>>(column),
            title,
          })
        : title,
    sortFn: (a, b, id) => comparePivotValues(a.getValue(id), b.getValue(id)),
    sortUndefined: 'last',
    ...column,
  })

  const hasRows = pivot.rows.length > 0
  const rowColumns = pivot.rows.map((field, level) =>
    createColumn(getTitle(field), {
      id: field,
      accessorFn: ({ values }) => values[level],
      cell: ({ row, getValue }) => {
        if (row.depth !== level) return null
        const text = getGroupTitle(getValue(), field)
        return level === pivot.rows.length - 1 ? (
          text
        ) : (
          <DataTableExpandCell
            row={narrowFeatures<DataTableRow<ResultFeatures, PivotRow>>(row)}
            indent={0}
          >
            {text}
          </DataTableExpandCell>
        )
      },
      footer: level === 0 ? locale.total : undefined,
      meta: {
        label: getTitle(field),
        // In a file, nothing else tells the total of a group from the rows in it.
        exportValue: (value: unknown, { values }: PivotRow) => {
          if (level === values.length) return locale.total
          return level < values.length && value === undefined ? locale.noValue : value
        },
        exportFooter: () => (level === 0 ? locale.total : undefined),
      },
    }),
  )

  /** The total of a value field, for one generated column or for all of them. */
  const createValueColumn = (
    value: PivotValue,
    title: string,
    path: string[],
    columnId?: string,
  ) => {
    const show = (row: PivotRow) => (
      <span className='tabular-nums'>{showTotal(row, value, columnId)}</span>
    )
    return createColumn(title, {
      id: columnId ? `${columnId}>${getValueId(value)}` : getValueId(value),
      accessorFn: (row) => row.getTotal(value, columnId),
      cell: ({ row }) => show(row.original),
      footer: hasRows ? () => show(total) : undefined,
      meta: {
        label: [...path, getValueTitle(value)].join(' / '),
        exportFooter: hasRows ? () => total.getTotal(value, columnId) : undefined,
      },
    })
  }

  /** The columns of the values below a title. One value needs no title of its own. */
  const createValueGroup = (
    title: string,
    path: string[],
    id: string,
    columnId?: string,
  ) =>
    pivot.values.length === 1
      ? createValueColumn(pivot.values[0], title, path, columnId)
      : {
          id,
          header: title,
          columns: pivot.values.map((value) =>
            createValueColumn(value, getValueTitle(value), path, columnId),
          ),
        }

  const toColumn = (
    { id, value, columns }: PivotColumn,
    level: number,
    parents: string[],
  ): PivotColumnDef => {
    const title = getGroupTitle(value, pivot.columns[level])
    const path = [...parents, title]
    return columns.length > 0
      ? {
          id,
          header: title,
          columns: columns.map((column) => toColumn(column, level + 1, path)),
        }
      : createValueGroup(title, path, id, id)
  }

  const generated =
    pivot.columns.length === 0
      ? pivot.values.map((value) => createValueColumn(value, getValueTitle(value), []))
      : pivot.values.length === 0
        ? []
        : [
            ...columns.map((column) => toColumn(column, 0, [])),
            createValueGroup(locale.total, [locale.total], TOTAL_ID),
          ]

  return narrowFeatures<Array<DataTableColumnDef<TFeatures, PivotRow>>>([
    ...rowColumns,
    ...generated,
  ])
}
