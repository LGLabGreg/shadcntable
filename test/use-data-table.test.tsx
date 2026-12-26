import {
  type TableFeature,
  createFilteredRowModel,
  filterFn_equals,
  rowPaginationFeature,
  sortFn_basic,
} from '@tanstack/react-table'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { type Product, products } from './harness'

import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { pagination } from '@/registry/components/shadcntable/features/pagination'
import { search } from '@/registry/components/shadcntable/features/search'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const features = dataTableFeatures(filtering, search)
const columnHelper = createDataTableColumnHelper<typeof features, Product>()
const customFilterFn = () => true
const nameFilter = textFilter()
const statusFilter = multiSelectFilter({ options: [] })

const columns = columnHelper.columns([
  columnHelper.group({
    id: 'details',
    header: 'Details',
    columns: columnHelper.columns([
      columnHelper.accessor('name', { meta: { filter: nameFilter } }),
      columnHelper.accessor('status', { meta: { filter: statusFilter } }),
    ]),
  }),
  columnHelper.accessor('price', {
    filterFn: customFilterFn,
    meta: { filter: numberRangeFilter() },
  }),
  columnHelper.accessor('category', {}),
])

function renderTable() {
  return renderHook(() => useDataTable({ features, columns, data: products }))
}

describe('dataTableFeatures', () => {
  it('works without fragments', () => {
    expect(Object.keys(dataTableFeatures())).toEqual(['columnMeta'])
  })

  it('merges the functions of several fragments', () => {
    const merged = dataTableFeatures(
      sorting,
      { sortFns: { custom: sortFn_basic } },
      filtering,
      { filterFns: { custom: filterFn_equals } },
    )

    expect(Object.keys(merged.sortFns)).toEqual([
      'alphanumeric',
      'basic',
      'datetime',
      'text',
      'custom',
    ])
    expect(merged.filterFns.custom).toBe(filterFn_equals)
    expect(merged.filterFns.includesString).toBe(filtering.filterFns.includesString)
  })

  it('lets a later fragment replace a named function', () => {
    const merged = dataTableFeatures(sorting, { sortFns: { text: sortFn_basic } })
    expect(merged.sortFns.text).toBe(sortFn_basic)
  })

  it('does not change the fragments', () => {
    dataTableFeatures(sorting, { sortFns: { extra: sortFn_basic } })
    expect(sorting.sortFns).not.toHaveProperty('extra')
  })

  it('leaves out features that were not passed', () => {
    const merged = dataTableFeatures(pagination)
    expect(merged).toHaveProperty('rowPaginationFeature', rowPaginationFeature)
    expect(merged).not.toHaveProperty('rowSortingFeature')
    expect(merged).not.toHaveProperty('filterFns')
  })

  it('accepts a custom TanStack feature', () => {
    const initTableInstanceData = vi.fn()
    const auditFeature: TableFeature = { initTableInstanceData }
    const custom = dataTableFeatures({ auditFeature })

    renderHook(() =>
      useDataTable({ features: custom, columns: [{ id: 'a' }], data: products }),
    )

    expect(initTableInstanceData).toHaveBeenCalled()
  })
})

describe('useDataTable', () => {
  it('uses the filterFn of meta.filter, including in nested columns', () => {
    const table = renderTable().result.current

    expect(table.getColumn('name')?.getFilterFn()).toBe(nameFilter.filterFn)
    expect(table.getColumn('status')?.getFilterFn()).toBe(statusFilter.filterFn)
  })

  it('keeps a filterFn defined on the column', () => {
    const table = renderTable().result.current
    expect(table.getColumn('price')?.getFilterFn()).toBe(customFilterFn)
  })

  it('does not change your column definitions', () => {
    const column = columnHelper.accessor('name', { meta: { filter: nameFilter } })
    renderHook(() =>
      useDataTable({ features, columns: columnHelper.columns([column]), data: products }),
    )
    expect(column).not.toHaveProperty('filterFn')
  })

  it('searches every column for text by default', () => {
    const { result } = renderTable()

    act(() => result.current.setGlobalFilter('FURN'))

    expect(result.current.getRowModel().rows.map((row) => row.original.name)).toEqual([
      'Office Chair',
      'Standing Desk',
    ])
  })

  it('lets options override the defaults', () => {
    const { result } = renderHook(() =>
      useDataTable({ features, columns, data: products, globalFilterFn: 'equals' }),
    )

    act(() => result.current.setGlobalFilter('furn'))
    expect(result.current.getRowModel().rows).toHaveLength(0)

    act(() => result.current.setGlobalFilter('Furniture'))
    expect(result.current.getRowModel().rows).toHaveLength(2)
  })

  it('works with a raw row model and no filter functions', () => {
    const raw = dataTableFeatures(search, { filteredRowModel: createFilteredRowModel() })
    const { result } = renderHook(() =>
      useDataTable({
        features: raw,
        columns: [{ accessorKey: 'name' }],
        data: products,
      }),
    )

    act(() => result.current.setGlobalFilter('desk'))
    expect(result.current.getRowModel().rows).toHaveLength(1)
  })
})
