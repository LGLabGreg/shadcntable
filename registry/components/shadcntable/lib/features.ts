import {
  type Column,
  type RowData,
  type TableFeatures,
  createColumnHelper,
  metaHelper,
} from '@tanstack/react-table'

/** Column metadata every data table understands. */
export interface DataTableColumnMeta {
  /** Readable column name, used wherever a component names the column. */
  label?: string
  /**
   * What the column copies to a spreadsheet, instead of its raw value. `row` is
   * the row of your data. Return a `Date` or a number to keep it one.
   */
  exportValue?(value: unknown, row: unknown): unknown
  /** The value of the column in a last line of an exported file, such as its total. */
  exportFooter?: () => unknown
}

const baseFeatures = { columnMeta: metaHelper<DataTableColumnMeta>() }

export type BaseFeatures = typeof baseFeatures

/** Features, row models and functions. Custom TanStack features can have any key. */
export type FeatureFragment = TableFeatures & Record<string, unknown>

type MergeFragments<TFragments extends readonly FeatureFragment[]> =
  TFragments extends readonly [
    infer TFirst,
    ...infer TRest extends readonly FeatureFragment[],
  ]
    ? TFirst & MergeFragments<TRest>
    : unknown

type Flatten<T> = { [K in keyof T]: T[K] }

export type DataTableFeatures<TFragments extends readonly FeatureFragment[] = []> =
  Flatten<BaseFeatures & MergeFragments<TFragments>>

// Several fragments can add entries to these, so they are merged, not replaced.
const REGISTRIES = ['filterFns', 'sortFns', 'aggregationFns'] as const

/**
 * Merges feature fragments into the `features` of one table. A fragment is a
 * plain object of TanStack Table features, row models and named functions.
 *
 * Call it once, outside your component.
 *
 * @example
 * const features = dataTableFeatures(sorting, pagination)
 */
export function dataTableFeatures<const TFragments extends readonly FeatureFragment[]>(
  ...fragments: TFragments
): DataTableFeatures<TFragments> {
  const merged: TableFeatures = Object.assign({}, baseFeatures, ...fragments)

  for (const registry of REGISTRIES) {
    const entries = fragments.flatMap((fragment) =>
      Object.entries(fragment[registry] ?? {}),
    )
    if (entries.length > 0) {
      Object.assign(merged, { [registry]: Object.fromEntries(entries) })
    }
  }

  return merged as DataTableFeatures<TFragments>
}

/**
 * Column helper typed from the features of your table.
 *
 * @example
 * const columnHelper = createDataTableColumnHelper<typeof features, Person>()
 * const columns = columnHelper.columns([
 *   columnHelper.accessor('name', { header: 'Name' }),
 * ])
 */
export function createDataTableColumnHelper<
  TFeatures extends TableFeatures,
  TData extends RowData,
>() {
  return createColumnHelper<TFeatures, TData>()
}

/**
 * Reads a table, column or row as one that has only the features a component
 * needs. TanStack's types don't allow this on their own, because they are
 * invariant in their features. The component's props must already require the
 * same features with `WithFeatures`.
 */
export function narrowFeatures<TNarrow extends object>(
  instance: object | TNarrow,
): TNarrow {
  return instance as TNarrow
}

/** The column's `meta.label`, or its id. */
export function getColumnTitle(column: object): string {
  const { columnDef, id } = narrowFeatures<Column<BaseFeatures, RowData>>(column)
  return columnDef.meta?.label ?? id
}
