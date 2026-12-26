'use client'

import type { CellData } from '@tanstack/react-table'

import { type ShopOrder } from '@/lib/demo-shop-orders'

import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import { faceting } from '@/registry/components/shadcntable/features/faceting'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { booleanFilter } from '@/registry/components/shadcntable/filters/boolean-filter'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { DataTableColumn } from '@/registry/components/shadcntable/lib/types'

export const filterFeatures = dataTableFeatures(filtering, faceting)
const helper = createDataTableColumnHelper<typeof filterFeatures, ShopOrder>()

export function FilterHeader<TValue extends CellData>({
  column,
}: {
  column: DataTableColumn<typeof filterFeatures, ShopOrder, TValue>
}) {
  return (
    <DataTableColumnHeader
      column={column}
      actions={<DataTableColumnFilter column={column} />}
    />
  )
}

export const createFilterColumns = (header?: typeof FilterHeader) =>
  helper.columns([
    helper.accessor('customer', {
      header: header ?? 'Customer',
      meta: { label: 'Customer', filter: textFilter() },
    }),
    helper.accessor('city', {
      header: header ?? 'City',
      meta: { label: 'City', filter: multiSelectFilter() },
    }),
    helper.accessor('status', {
      header: header ?? 'Status',
      meta: { label: 'Status', filter: selectFilter({ placeholder: 'Any status' }) },
    }),
    helper.accessor('total', {
      header: header ?? 'Total',
      meta: { label: 'Total', filter: numberRangeFilter() },
    }),
    helper.accessor('date', {
      header: header ?? 'Date',
      cell: ({ getValue }) =>
        getValue().toLocaleDateString('en', { dateStyle: 'medium' }),
      meta: { label: 'Date', filter: dateRangeFilter() },
    }),
    helper.accessor('isPaid', {
      header: header ?? 'Paid',
      cell: ({ getValue }) => (getValue() ? 'Yes' : 'No'),
      meta: { label: 'Paid', filter: booleanFilter() },
    }),
  ])
