import type { TableFeature } from '@tanstack/react-table'
import { describe, expectTypeOf, it } from 'vitest'

import type { Product } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import { DataTableFilterReset } from '@/registry/components/shadcntable/data-table-filter-reset'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { DataTablePinItems } from '@/registry/components/shadcntable/data-table-pinning'
import { DataTableSearch } from '@/registry/components/shadcntable/data-table-search'
import type { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableResizeHandle } from '@/registry/components/shadcntable/data-table-sizing'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { DataTableSortItems } from '@/registry/components/shadcntable/data-table-sort-items'
import {
  DataTableHideItem,
  DataTableViewOptions,
} from '@/registry/components/shadcntable/data-table-visibility'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import type { fullFeatures } from '@/registry/components/shadcntable/features/full'
import {
  pagination,
  paginationLocale,
} from '@/registry/components/shadcntable/features/pagination'
import { pinning } from '@/registry/components/shadcntable/features/pinning'
import { search } from '@/registry/components/shadcntable/features/search'
import { selection } from '@/registry/components/shadcntable/features/selection'
import { sizing } from '@/registry/components/shadcntable/features/sizing'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import { visibility } from '@/registry/components/shadcntable/features/visibility'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import {
  type FilterComponentProps,
  defineFilter,
} from '@/registry/components/shadcntable/lib/filter'
import type {
  DataTableColumn,
  DataTableInstance,
} from '@/registry/components/shadcntable/lib/types'

// `pnpm typecheck` checks this file. The functions are never called: each
// `@ts-expect-error` fails the check when the line under it has no type error.

const base = dataTableFeatures()
const sortable = dataTableFeatures(sorting)
const paged = dataTableFeatures(pagination)
const searchable = dataTableFeatures(search)
const filterable = dataTableFeatures(filtering)
const selectable = dataTableFeatures(selection)
const hideable = dataTableFeatures(visibility)
const resizable = dataTableFeatures(sizing)
const pinnable = dataTableFeatures(pinning)

type Table<TFeatures extends object> = DataTableInstance<TFeatures, Product>
type NameColumn<TFeatures extends object> = DataTableColumn<TFeatures, Product, string>

describe('components need their feature', () => {
  it('table components', () => {
    expectTypeOf((table: Table<typeof base>, full: Table<typeof fullFeatures>) => [
      // @ts-expect-error needs `pagination`
      <DataTablePagination key={0} table={table} />,
      // @ts-expect-error needs `search`
      <DataTableSearch key={1} table={table} />,
      // @ts-expect-error needs `filtering`
      <DataTableFilterReset key={2} table={table} />,
      // @ts-expect-error needs `visibility`
      <DataTableViewOptions key={3} table={table} />,
      // @ts-expect-error needs every feature
      <DataTableFullToolbar key={4} table={table} />,
      <DataTablePagination key={5} table={full} />,
      <DataTableSearch key={6} table={full} />,
      <DataTableFilterReset key={7} table={full} />,
      <DataTableViewOptions key={8} table={full} />,
      <DataTableFullToolbar key={9} table={full} />,
    ]).toBeFunction()
  })

  it('table components accept a table with only their feature', () => {
    expectTypeOf(
      (
        pagedTable: Table<typeof paged>,
        searchTable: Table<typeof searchable>,
        filterTable: Table<typeof filterable>,
        hideTable: Table<typeof hideable>,
      ) => [
        <DataTablePagination key={0} table={pagedTable} />,
        <DataTableSearch key={1} table={searchTable} />,
        <DataTableFilterReset key={2} table={filterTable} />,
        <DataTableViewOptions key={3} table={hideTable} />,
        // @ts-expect-error `visibility` is not `pagination`
        <DataTablePagination key={4} table={hideTable} />,
      ],
    ).toBeFunction()
  })

  it('column components', () => {
    expectTypeOf(
      (
        column: NameColumn<typeof base>,
        sortColumn: NameColumn<typeof sortable>,
        filterColumn: NameColumn<typeof filterable>,
        hideColumn: NameColumn<typeof hideable>,
        sizeColumn: NameColumn<typeof resizable>,
        pinColumn: NameColumn<typeof pinnable>,
      ) => [
        // @ts-expect-error needs `sorting`
        <DataTableSortHeader key={0} column={column} />,
        // @ts-expect-error needs `sorting`
        <DataTableSortItems key={1} column={column} />,
        // @ts-expect-error needs `visibility`
        <DataTableHideItem key={2} column={column} />,
        // @ts-expect-error needs `filtering`
        <DataTableColumnFilter key={3} column={column} />,
        // @ts-expect-error needs every feature
        <DataTableFullHeader key={4} column={sortColumn} />,
        <DataTableSortHeader key={5} column={sortColumn} />,
        <DataTableSortItems key={6} column={sortColumn} />,
        <DataTableHideItem key={7} column={hideColumn} />,
        <DataTableColumnFilter key={8} column={filterColumn} />,
        // @ts-expect-error needs `sizing`
        <DataTableResizeHandle key={9} column={column} />,
        // @ts-expect-error `pinning` has widths, but no resizing
        <DataTableResizeHandle key={10} column={pinColumn} />,
        // @ts-expect-error needs `pinning`
        <DataTablePinItems key={11} column={sizeColumn} />,
        <DataTableResizeHandle key={12} column={sizeColumn} />,
        <DataTablePinItems key={13} column={pinColumn} />,
      ],
    ).toBeFunction()
  })

  it('the selection column', () => {
    expectTypeOf<
      typeof createSelectionColumn<typeof selectable, Product>
    >().toBeFunction()
    // @ts-expect-error needs `selection`
    expectTypeOf<typeof createSelectionColumn<typeof base, Product>>().toBeFunction()
  })
})

describe('column, row and table APIs', () => {
  it('exist only with their feature', () => {
    expectTypeOf<Table<typeof paged>>().toHaveProperty('setPageSize')
    expectTypeOf<Table<typeof base>>().not.toHaveProperty('setPageSize')
    expectTypeOf<NameColumn<typeof sortable>>().toHaveProperty('getCanSort')
    expectTypeOf<NameColumn<typeof base>>().not.toHaveProperty('getCanSort')
    expectTypeOf<Table<typeof base>['state']>().not.toHaveProperty('sorting')
    expectTypeOf<Table<typeof sortable>['state']>().toHaveProperty('sorting')
  })

  it('column options come from the features', () => {
    const plain = createDataTableColumnHelper<typeof base, Product>()
    const sorted = createDataTableColumnHelper<typeof sortable, Product>()
    const filtered = createDataTableColumnHelper<typeof filterable, Product>()

    plain.accessor('name', { meta: { label: 'Name' } })
    // @ts-expect-error needs `sorting`
    plain.accessor('name', { enableSorting: false })
    // @ts-expect-error needs `filtering`
    plain.accessor('name', { meta: { filter: textFilter() } })

    sorted.accessor('name', { enableSorting: false, sortFn: 'text' })
    // @ts-expect-error not one of the table's `sortFns`
    sorted.accessor('name', { sortFn: 'missing' })

    expectTypeOf(
      filtered.accessor('name', { meta: { label: 'Name', filter: textFilter() } }),
    ).toBeObject()
    // @ts-expect-error `filter` takes the result of a filter function
    filtered.accessor('name', { meta: { filter: 'text' } })
  })
})

describe('dataTableFeatures', () => {
  it('has the features and functions of every fragment', () => {
    const merged = dataTableFeatures(sorting, filtering, {
      sortFns: { byLength: () => 0 },
    })
    const helper = createDataTableColumnHelper<typeof merged, Product>()

    helper.accessor('name', { sortFn: 'byLength' })
    helper.accessor('name', { sortFn: 'text', filterFn: 'includesString' })
    expectTypeOf(merged).toHaveProperty('columnFilteringFeature')
    expectTypeOf(merged).not.toHaveProperty('rowPaginationFeature')
  })

  it('accepts custom features, but not a wrong stock feature', () => {
    const auditFeature: TableFeature = {}
    expectTypeOf(dataTableFeatures({ auditFeature })).toHaveProperty('auditFeature')
    // @ts-expect-error not a TanStack feature
    expectTypeOf(() => dataTableFeatures({ rowSortingFeature: 1 })).toBeFunction()
  })
})

describe('DataGrid', () => {
  it('needs an accessible name', () => {
    const table = {} as Table<typeof base>

    expectTypeOf(<DataGrid table={table} aria-label='Products' />).toBeObject()
    expectTypeOf(<DataGrid table={table} aria-labelledby='title' />).toBeObject()
    // @ts-expect-error needs `aria-label` or `aria-labelledby`
    expectTypeOf(() => <DataGrid table={table} />).toBeFunction()
  })

  it('takes a table with any features, and types its rows', () => {
    const table = {} as Table<typeof sortable>
    expectTypeOf(
      <DataGrid
        table={table}
        aria-label='Products'
        onRowClick={({ original }) => expectTypeOf(original).toEqualTypeOf<Product>()}
      />,
    ).toBeObject()
  })
})

describe('filters', () => {
  it('types the options from the component', () => {
    const Toggle = (_props: FilterComponentProps<boolean> & { text: string }) => null

    expectTypeOf(
      defineFilter({ variant: 'toggle', component: Toggle }, { text: 'On' }).variant,
    ).toEqualTypeOf<'toggle'>()
    // @ts-expect-error `text` must be a string
    defineFilter({ variant: 'toggle', component: Toggle }, { text: 1 })
    // @ts-expect-error a select filter needs `options`
    expectTypeOf(() => selectFilter({})).toBeFunction()
  })
})

describe('locale sections', () => {
  it('types the overrides', () => {
    expectTypeOf(paginationLocale.with({ rowsPerPage: 'Lignes' })).toBeObject()
    // @ts-expect-error unknown string
    paginationLocale.with({ next: 'Suivant' })
    // @ts-expect-error `pageOf` is a function
    paginationLocale.with({ pageOf: 'Page' })
  })
})
