import type { TableFeature } from '@tanstack/react-table'
import { describe, expectTypeOf, it } from 'vitest'

import type { Product } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableAgent } from '@/registry/components/shadcntable/data-table-agent'
import { DataTableBulkActions } from '@/registry/components/shadcntable/data-table-bulk-actions'
import { DataTableBulkEdit } from '@/registry/components/shadcntable/data-table-bulk-edit'
import { DataTableCards } from '@/registry/components/shadcntable/data-table-cards'
import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import {
  DataTableColumnMoveHandle,
  DataTableMoveItems,
} from '@/registry/components/shadcntable/data-table-column-order'
import { DataTableContextMenu } from '@/registry/components/shadcntable/data-table-context-menu'
import {
  DataTableDensity,
  DataTableDensityItems,
} from '@/registry/components/shadcntable/data-table-density'
import {
  DataTableExpandAllButton,
  DataTableExpandAllItem,
  DataTableExpandCell,
  type createExpandColumn,
} from '@/registry/components/shadcntable/data-table-expanding'
import { DataTableExport } from '@/registry/components/shadcntable/data-table-export'
import { DataTableFilterBar } from '@/registry/components/shadcntable/data-table-filter-bar'
import { DataTableFilterDrawer } from '@/registry/components/shadcntable/data-table-filter-drawer'
import { DataTableFilterReset } from '@/registry/components/shadcntable/data-table-filter-reset'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import { DataTableGroupItems } from '@/registry/components/shadcntable/data-table-grouping'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { DataTablePinItems } from '@/registry/components/shadcntable/data-table-pinning'
import { DataTablePivotPanel } from '@/registry/components/shadcntable/data-table-pivot'
import {
  DataTableRowMoveItems,
  type createRowOrderColumn,
} from '@/registry/components/shadcntable/data-table-row-order'
import { DataTableRowPinItems } from '@/registry/components/shadcntable/data-table-row-pinning'
import { DataTableSearch } from '@/registry/components/shadcntable/data-table-search'
import type { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { DataTableResizeHandle } from '@/registry/components/shadcntable/data-table-sizing'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { DataTableSortItems } from '@/registry/components/shadcntable/data-table-sort-items'
import { DataTableStatusBar } from '@/registry/components/shadcntable/data-table-status-bar'
import { DataTableTotals } from '@/registry/components/shadcntable/data-table-totals'
import { DataTableViews } from '@/registry/components/shadcntable/data-table-views'
import {
  DataTableHideItem,
  DataTableViewOptions,
} from '@/registry/components/shadcntable/data-table-visibility'
import { selectEditor } from '@/registry/components/shadcntable/editors/select-editor'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { columnOrder } from '@/registry/components/shadcntable/features/column-order'
import { density } from '@/registry/components/shadcntable/features/density'
import { editing } from '@/registry/components/shadcntable/features/editing'
import { expanding } from '@/registry/components/shadcntable/features/expanding'
import { faceting } from '@/registry/components/shadcntable/features/faceting'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import type { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { fuzzySearch } from '@/registry/components/shadcntable/features/fuzzy-search'
import { grouping } from '@/registry/components/shadcntable/features/grouping'
import {
  pagination,
  paginationLocale,
} from '@/registry/components/shadcntable/features/pagination'
import { pinning } from '@/registry/components/shadcntable/features/pinning'
import { type PivotState, pivot } from '@/registry/components/shadcntable/features/pivot'
import { rangeEditing } from '@/registry/components/shadcntable/features/range-editing'
import { rowPinning } from '@/registry/components/shadcntable/features/row-pinning'
import { search } from '@/registry/components/shadcntable/features/search'
import { selection } from '@/registry/components/shadcntable/features/selection'
import { sizing } from '@/registry/components/shadcntable/features/sizing'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import { spanning } from '@/registry/components/shadcntable/features/spanning'
import { totals } from '@/registry/components/shadcntable/features/totals'
import { visibility } from '@/registry/components/shadcntable/features/visibility'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { agentEditing } from '@/registry/components/shadcntable/grid/agent-editing'
import { cellEditingGrid } from '@/registry/components/shadcntable/grid/cell-editing'
import { cellSelectionGrid } from '@/registry/components/shadcntable/grid/cell-selection'
import { createGridPrimitive } from '@/registry/components/shadcntable/grid/primitive'
import { rangeEditingGrid } from '@/registry/components/shadcntable/grid/range-editing'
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
  DataTableRow,
} from '@/registry/components/shadcntable/lib/types'
import { useCellHistory } from '@/registry/components/shadcntable/lib/use-cell-history'
import { useUnsavedChanges } from '@/registry/components/shadcntable/lib/use-unsaved-changes'
import { useCellClipboard } from '@/registry/components/shadcntable/use-cell-clipboard'
import {
  type PivotRow,
  usePivotTable,
} from '@/registry/components/shadcntable/use-pivot-table'

// `pnpm typecheck` checks this file. The functions are never called: each
// `@ts-expect-error` fails the check when the line under it has no type error.

const base = dataTableFeatures()
const sortable = dataTableFeatures(sorting)
const paged = dataTableFeatures(pagination)
const searchable = dataTableFeatures(search)
const fuzzySearchable = dataTableFeatures(fuzzySearch)
const filterable = dataTableFeatures(filtering)
const selectable = dataTableFeatures(selection)
const dense = dataTableFeatures(density)
const pivotable = dataTableFeatures(pivot)
const hideable = dataTableFeatures(visibility)
const resizable = dataTableFeatures(sizing)
const pinnable = dataTableFeatures(pinning)
const movable = dataTableFeatures(columnOrder)
const rowPinnable = dataTableFeatures(rowPinning)
const expandable = dataTableFeatures(expanding)
const totalled = dataTableFeatures(totals)
const groupable = dataTableFeatures(grouping)

type Table<TFeatures extends object> = DataTableInstance<TFeatures, Product>
type Row<TFeatures extends object> = DataTableRow<TFeatures, Product>
type NameColumn<TFeatures extends object> = DataTableColumn<TFeatures, Product, string>
import type {
  ServerCursorRequest,
  ServerPageRequest,
  ServerResponse,
} from '@/registry/components/shadcntable/lib/server-request'
import { useColumnMemory } from '@/registry/components/shadcntable/use-column-memory'
import type { UseDataTableOptions } from '@/registry/components/shadcntable/use-data-table'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { useServerTable } from '@/registry/components/shadcntable/use-server-table'
import { useTableUrlState } from '@/registry/components/shadcntable/use-table-url-state'

describe('components need their feature', () => {
  it('table components', () => {
    expectTypeOf((table: Table<typeof base>, full: Table<typeof fullFeatures>) => [
      // @ts-expect-error needs `pagination`
      <DataTablePagination key={0} table={table} />,
      // @ts-expect-error needs `search`
      <DataTableSearch key={1} table={table} />,
      // @ts-expect-error needs `filtering`
      <DataTableFilterReset key={2} table={table} />,
      // @ts-expect-error needs `filtering`
      <DataTableFilterBar key={10} table={table} />,
      // @ts-expect-error needs `filtering`
      <DataTableFilterDrawer key={11} table={table} />,
      // @ts-expect-error needs `density`
      <DataTableDensity key={12} table={table} />,
      // @ts-expect-error needs `density`
      <DataTableDensityItems key={13} table={table} />,
      // @ts-expect-error needs `selection`
      <DataTableBulkActions key={14} table={table} />,
      // @ts-expect-error needs `pivot`
      <DataTablePivotPanel key={17} table={table} />,
      // Cards and a context menu need no feature.
      <DataTableCards key={15} table={table}>
        <DataTable table={table} />
      </DataTableCards>,
      <DataTableContextMenu
        key={16}
        table={table}
        renderItems={({ row, column }) => [row.original.name, column?.id]}
      >
        <DataTable table={table} />
      </DataTableContextMenu>,
      // @ts-expect-error needs `visibility`
      <DataTableViewOptions key={3} table={table} />,
      // @ts-expect-error needs every feature
      <DataTableFullToolbar key={4} table={table} />,
      <DataTablePagination key={5} table={full} />,
      <DataTableSearch key={6} table={full} />,
      <DataTableFilterReset key={7} table={full} />,
      <DataTableFilterBar key={11} table={full} />,
      <DataTableViewOptions key={8} table={full} />,
      <DataTableFullToolbar key={9} table={full} />,
    ]).toBeFunction()
  })

  it('table components accept a table with only their feature', () => {
    expectTypeOf(
      (
        pagedTable: Table<typeof paged>,
        searchTable: Table<typeof searchable>,
        fuzzyTable: Table<typeof fuzzySearchable>,
        filterTable: Table<typeof filterable>,
        hideTable: Table<typeof hideable>,
        expandTable: Table<typeof expandable>,
        denseTable: Table<typeof dense>,
        selectTable: Table<typeof selectable>,
        pivotTable: Table<typeof pivotable>,
      ) => [
        <DataTablePagination key={0} table={pagedTable} />,
        <DataTableSearch key={1} table={searchTable} />,
        <DataTableSearch key={6} table={fuzzyTable} />,
        <DataTableFilterReset key={2} table={filterTable} />,
        <DataTableFilterBar key={5} table={filterTable} />,
        <DataTableFilterDrawer key={9} table={filterTable} />,
        <DataTableDensity key={10} table={denseTable} />,
        <DataTableBulkActions key={11} table={selectTable} />,
        <DataTablePivotPanel key={12} table={pivotTable} />,
        <DataTableViewOptions key={3} table={hideTable} />,
        // @ts-expect-error `visibility` is not `pagination`
        <DataTablePagination key={4} table={hideTable} />,
        // @ts-expect-error needs `expanding`
        <DataTableExpandAllButton key={5} table={hideTable} />,
        // @ts-expect-error needs `expanding`
        <DataTableExpandAllItem key={6} table={hideTable} />,
        <DataTableExpandAllButton key={7} table={expandTable} />,
        <DataTableExpandAllItem key={8} table={expandTable} />,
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
        moveColumn: NameColumn<typeof movable>,
        totalColumn: NameColumn<typeof totalled>,
        groupColumn: NameColumn<typeof groupable>,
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
        // @ts-expect-error needs `columnOrder`
        <DataTableColumnMoveHandle key={14} column={column} />,
        // @ts-expect-error needs `columnOrder`
        <DataTableMoveItems key={15} column={column} />,
        <DataTableColumnMoveHandle key={16} column={moveColumn} />,
        <DataTableMoveItems key={17} column={moveColumn} />,
        // @ts-expect-error needs `totals`
        <DataTableTotals key={18} column={column} />,
        // @ts-expect-error needs `grouping`
        <DataTableGroupItems key={19} column={totalColumn} />,
        <DataTableTotals key={20} column={totalColumn} />,
        // `grouping` includes `totals`.
        <DataTableTotals key={21} column={groupColumn} />,
        <DataTableGroupItems key={22} column={groupColumn} />,
      ],
    ).toBeFunction()
  })

  it('row components', () => {
    expectTypeOf(
      (
        row: Row<typeof base>,
        pinRow: Row<typeof rowPinnable>,
        expandRow: Row<typeof expandable>,
        save: (data: Product[]) => void,
        saveOther: (data: string[]) => void,
      ) => [
        // @ts-expect-error needs `rowPinning`
        <DataTableRowPinItems key={0} row={row} />,
        <DataTableRowPinItems key={1} row={pinRow} />,
        <DataTableRowMoveItems key={2} row={row} onOrderChange={save} />,
        // @ts-expect-error gets the data of the table
        <DataTableRowMoveItems key={3} row={row} onOrderChange={saveOther} />,
        // @ts-expect-error needs `expanding`
        <DataTableExpandCell key={4} row={row}>
          Name
        </DataTableExpandCell>,
        <DataTableExpandCell key={5} row={expandRow}>
          Name
        </DataTableExpandCell>,
      ],
    ).toBeFunction()
    // Moving rows needs no feature.
    expectTypeOf<typeof createRowOrderColumn<typeof base, Product>>().toBeFunction()
  })

  it('the expand column', () => {
    expectTypeOf<typeof createExpandColumn<typeof expandable, Product>>().toBeFunction()
    // @ts-expect-error needs `expanding`
    expectTypeOf<typeof createExpandColumn<typeof base, Product>>().toBeFunction()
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
    // @ts-expect-error needs `totals`
    plain.accessor('name', { aggregationFn: 'count' })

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

describe('totals', () => {
  it('are one or more of the names in the features', () => {
    const helper = createDataTableColumnHelper<typeof totalled, Product>()

    expectTypeOf(helper.accessor('name', { aggregationFn: 'count' })).toBeObject()
    helper.accessor('name', { aggregationFn: ['min', 'max'] })
    // @ts-expect-error not one of the table's `aggregationFns`
    helper.accessor('name', { aggregationFn: 'missing' })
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
        renderDetail={({ original }) => {
          expectTypeOf(original).toEqualTypeOf<Product>()
          return original.name
        }}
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
    const rule = () => true
    // @ts-expect-error a filter has `rules` or a `filterFn`, not both
    defineFilter({ variant: 'a', component: Toggle, filterFn: rule, rules: { is: rule } })
  })

  it('takes a select filter with or without options', () => {
    expectTypeOf(selectFilter()).toBeObject()
    // @ts-expect-error an option needs a label
    selectFilter({ options: [{ value: 'active' }] })
  })

  it('types the counts in `meta` with the faceting feature', () => {
    const facets = { status: { counts: [{ value: 'active', count: 3 }] } }
    const withFaceting = dataTableFeatures(filtering, faceting)

    expectTypeOf({ meta: { facets } }).toExtend<
      Pick<UseDataTableOptions<typeof withFaceting, Product>, 'meta'>
    >()
    const wrong: Pick<UseDataTableOptions<typeof withFaceting, Product>, 'meta'> = {
      // @ts-expect-error `count` must be a number
      meta: { facets: { status: { counts: [{ value: 'active', count: '3' }] } } },
    }
    expectTypeOf(wrong).toBeObject()
  })
})

describe('cells', () => {
  it('needs the cell selection feature for the grid that selects cells', () => {
    const withCells = dataTableFeatures(cellSelection)
    const base = dataTableFeatures()
    const show = (
      selecting: DataTableInstance<typeof withCells, Product>,
      plain: DataTableInstance<typeof base, Product>,
    ) => [
      <DataGrid key='a' table={selecting} grid={cellSelectionGrid} aria-label='A' />,
      <DataGrid key='b' table={plain} grid={createGridPrimitive()} aria-label='B' />,
      // @ts-expect-error the table has no `cellSelection`
      <DataGrid key='c' table={plain} grid={cellSelectionGrid} aria-label='C' />,
    ]
    expectTypeOf(show).toBeFunction()
  })

  it('needs the spanning feature for `spanRows` and `spanColumns`', () => {
    const withSpans = dataTableFeatures(spanning)
    const base = dataTableFeatures()
    createDataTableColumnHelper<typeof withSpans, Product>().accessor('category', {
      spanRows: true,
      spanColumns: ({ row }) => (row.original.price > 1 ? 2 : 1),
    })
    createDataTableColumnHelper<typeof base, Product>().accessor('category', {
      // @ts-expect-error the table has no `spanning`
      spanRows: true,
    })
    expectTypeOf(spanning).toHaveProperty('cellSpanningFeature')
  })

  it('takes `exportValue` in the metadata of any column', () => {
    const base = dataTableFeatures()
    const column = createDataTableColumnHelper<typeof base, Product>().accessor('price', {
      meta: { exportValue: (value: number, row: Product) => `${row.name} ${value}` },
    })
    expectTypeOf(column.meta).not.toBeNever()
  })
})

describe('editing', () => {
  const withEditing = dataTableFeatures(editing)
  const base = dataTableFeatures()

  it('needs the feature for the grid, the editors, the handler and the history', () => {
    const show = (
      editable: DataTableInstance<typeof withEditing, Product>,
      plain: DataTableInstance<typeof base, Product>,
    ) => [
      <DataGrid key='a' table={editable} grid={cellEditingGrid} aria-label='A' />,
      // @ts-expect-error the table has no `editing`
      <DataGrid key='b' table={plain} grid={cellEditingGrid} aria-label='B' />,
      editable.cellChanges.undo(),
      // @ts-expect-error the table has no `editing`
      plain.cellChanges,
      // @ts-expect-error the table has no `editing`
      () => useCellHistory(plain),
    ]
    expectTypeOf(show).toBeFunction()

    type Options<TFeatures extends typeof base> = UseDataTableOptions<TFeatures, Product>
    expectTypeOf<Options<typeof withEditing>>().toHaveProperty('onCellsChange')
    expectTypeOf<Options<typeof base>>().not.toHaveProperty('onCellsChange')

    createDataTableColumnHelper<typeof base, Product>().accessor('name', {
      // @ts-expect-error the table has no `editing`
      meta: { editor: textEditor() },
    })
  })

  it('types the options of an editor', () => {
    createDataTableColumnHelper<typeof withEditing, Product>().accessor('status', {
      meta: {
        editor: selectEditor<Product>({
          options: [{ label: 'Active', value: 'active' }],
          canEdit: ({ price }) => price > 1,
        }),
      },
    })
    // @ts-expect-error `options` is required
    expectTypeOf(() => selectEditor({})).toBeFunction()
  })
})

describe('range editing', () => {
  const withRanges = dataTableFeatures(rangeEditing)
  const withCells = dataTableFeatures(cellSelection)
  const withEditing = dataTableFeatures(editing)

  it('needs the feature for the grid, the hooks and the bulk edit button', () => {
    const show = (
      full: DataTableInstance<typeof withRanges, Product>,
      selecting: DataTableInstance<typeof withCells, Product>,
      editable: DataTableInstance<typeof withEditing, Product>,
    ) => [
      <DataGrid key='a' table={full} grid={rangeEditingGrid} aria-label='A' />,
      // @ts-expect-error the table has no `rangeEditing`
      <DataGrid key='b' table={selecting} grid={rangeEditingGrid} aria-label='B' />,
      // @ts-expect-error the table has no `rangeEditing`
      <DataGrid key='c' table={editable} grid={rangeEditingGrid} aria-label='C' />,
      <DataTableBulkEdit key='d' table={full} />,
      // @ts-expect-error the table has no `rangeEditing`
      <DataTableBulkEdit key='e' table={selecting} />,
      () => useCellClipboard(full),
      // @ts-expect-error the table has no `rangeEditing`
      () => useCellClipboard(editable),
    ]
    expectTypeOf(show).toBeFunction()

    type Options<TFeatures extends typeof withEditing> = UseDataTableOptions<
      TFeatures,
      Product
    >
    expectTypeOf<Options<typeof withRanges>>().toHaveProperty('onRowsPaste')
    expectTypeOf<Options<typeof withEditing>>().not.toHaveProperty('onRowsPaste')
  })

  it('needs only cell selection for the status bar, and editing for unsaved changes', () => {
    const show = (
      selecting: DataTableInstance<typeof withCells, Product>,
      editable: DataTableInstance<typeof withEditing, Product>,
    ) => [
      <DataTableStatusBar key='a' table={selecting} />,
      // @ts-expect-error the table has no `cellSelection`
      <DataTableStatusBar key='b' table={editable} />,
      () => useUnsavedChanges(editable),
      // @ts-expect-error the table has no `editing`
      () => useUnsavedChanges(selecting),
    ]
    expectTypeOf(show).toBeFunction()
    expectTypeOf<UseDataTableOptions<typeof withEditing, Product>>().toHaveProperty(
      'collectCellChanges',
    )
    expectTypeOf<UseDataTableOptions<typeof withCells, Product>>().not.toHaveProperty(
      'collectCellChanges',
    )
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

describe('a table with rows from a server', () => {
  const columns: UseDataTableOptions<typeof sortable, Product>['columns'] = []

  it('works with only the features the table has', () => {
    expectTypeOf(function useSorted(response: ServerResponse<Product> | undefined) {
      const { getTableOptions } = useServerTable({ columns })
      return useDataTable({ features: sortable, columns, ...getTableOptions(response) })
    }).returns.toEqualTypeOf<Table<typeof sortable>>()
  })

  it('needs rows of the type of the columns', () => {
    expectTypeOf(function useWrong(response: ServerResponse<{ other: string }>) {
      const { getTableOptions } = useServerTable({ columns })
      // @ts-expect-error the rows are not products
      return useDataTable({ features: sortable, columns, ...getTableOptions(response) })
    }).toBeFunction()
  })

  it('asks by page or by cursor', () => {
    expectTypeOf(
      () => useServerTable({ columns }).request,
    ).returns.toEqualTypeOf<ServerPageRequest>()
    expectTypeOf(
      () => useServerTable({ columns, paging: 'cursor' }).request,
    ).returns.toEqualTypeOf<ServerCursorRequest>()
    expectTypeOf(() => {
      const { getTableOptions } = useServerTable({ columns, paging: 'cursor' })
      // @ts-expect-error needs to know whether the response is of the last request
      return getTableOptions({ rows: [] })
    }).toBeFunction()
  })
})

describe('pivot tables', () => {
  it('have the state and the methods only with the feature', () => {
    expectTypeOf<Table<typeof pivotable>['state']['pivot']>().toEqualTypeOf<PivotState>()
    expectTypeOf<Table<typeof pivotable>>().toHaveProperty('setPivot')
    expectTypeOf<Table<typeof base>>().not.toHaveProperty('setPivot')
    expectTypeOf<Table<typeof base>['state']>().not.toHaveProperty('pivot')
  })

  it('have a result with a type of its own', () => {
    expectTypeOf(function useResult(
      source: Table<typeof pivotable>,
      table: Table<typeof base>,
    ) {
      // @ts-expect-error needs `pivot`
      usePivotTable(table, { features: expandable })
      // @ts-expect-error the result needs `expanding`
      usePivotTable(source, { features: base })
      // @ts-expect-error makes its own columns
      usePivotTable(source, { features: expandable, columns: [] })
      return usePivotTable(source, { features: expandable })
    }).returns.toEqualTypeOf<DataTableInstance<typeof expandable, PivotRow>>()
  })
})

describe('an agent', () => {
  const withEditing = dataTableFeatures(editing)
  const withRanges = dataTableFeatures(rangeEditing)

  it('works with any table, and edits only one with `editing`', () => {
    const show = (
      plain: Table<typeof base>,
      editable: DataTableInstance<typeof withEditing, Product>,
      ranges: DataTableInstance<typeof withRanges, Product>,
    ) => [
      <DataTableAgent key='a' table={plain} aria-label='A' can={{ sort: false }} />,
      <DataTableAgent key='b' table={editable} aria-label='B' editing={agentEditing} />,
      <DataTableAgent key='c' table={ranges} aria-label='C' editing={agentEditing} />,
      // @ts-expect-error the table has no `editing`
      <DataTableAgent key='d' table={plain} aria-label='D' editing={agentEditing} />,
      // @ts-expect-error an agent can't edit with a permission alone
      <DataTableAgent key='e' table={editable} aria-label='E' can={{ edit: true }} />,
      // @ts-expect-error an agent needs a name for the table
      <DataTableAgent key='f' table={plain} />,
    ]
    expectTypeOf(show).toBeFunction()
  })
})

describe('links, memory, views and export', () => {
  it('need a feature with something to keep', () => {
    expectTypeOf((table: Table<typeof base>, sorted: Table<typeof sortable>) => [
      // @ts-expect-error has nothing to save
      <DataTableViews key={0} table={table} storage='products' />,
      <DataTableViews key={1} table={sorted} storage='products' />,
    ]).toBeFunction()
    expectTypeOf(function useMemories(
      table: Table<typeof base>,
      sorted: Table<typeof sortable>,
      sized: Table<typeof resizable>,
      full: Table<typeof fullFeatures>,
    ) {
      // @ts-expect-error has no feature for columns
      useColumnMemory(table, 'a')
      // @ts-expect-error `sorting` isn't about the columns
      useColumnMemory(sorted, 'b')
      useColumnMemory(sized, 'c')
      useColumnMemory(full, 'd')
    }).toBeFunction()
  })

  it('exports any table, with rows of its type', () => {
    expectTypeOf((table: Table<typeof base>, product: Product) => [
      <DataTableExport key={0} table={table} fileName='a' />,
      <DataTableExport
        key={1}
        table={table}
        fileName='a'
        fetchRows={async () => [product]}
      />,
      <DataTableExport
        key={2}
        table={table}
        fileName='a'
        // @ts-expect-error the rows are not products
        fetchRows={async () => [{ other: 'x' }]}
      />,
    ]).toBeFunction()
  })

  it('keeps the state in the URL for any table, with or without a server', () => {
    const columns: UseDataTableOptions<typeof sortable, Product>['columns'] = []
    expectTypeOf(function useLinked(data: Product[]) {
      return useDataTable({
        features: sortable,
        columns,
        data,
        ...useTableUrlState({ columns }),
      })
    }).returns.toEqualTypeOf<Table<typeof sortable>>()
    expectTypeOf(function useLinkedServer() {
      return useServerTable({ columns, ...useTableUrlState({ columns }) }).request
    }).returns.toEqualTypeOf<ServerPageRequest>()
  })
})
