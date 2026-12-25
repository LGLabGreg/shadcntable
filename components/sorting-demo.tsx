'use client'

import { type Book, books, getBookId } from '@/lib/demo-books'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableSortHeader } from '@/registry/components/shadcntable/data-table-sort-header'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const sortFeatures = dataTableFeatures(sorting)
const sortHelper = createDataTableColumnHelper<typeof sortFeatures, Book>()

const sortColumns = sortHelper.columns([
  sortHelper.accessor('title', {
    header: ({ column }) => <DataTableSortHeader column={column} />,
    meta: { label: 'Title' },
  }),
  sortHelper.accessor('author', {
    header: ({ column }) => <DataTableSortHeader column={column} />,
    meta: { label: 'Author' },
  }),
  sortHelper.accessor('year', {
    header: ({ column }) => <DataTableSortHeader column={column} />,
    meta: { label: 'Year' },
  }),
])

export function SortingDemo() {
  const table = useDataTable({
    features: sortFeatures,
    columns: sortColumns,
    data: books,
    getRowId: getBookId,
    initialState: {
      sorting: [
        { id: 'author', desc: false },
        { id: 'year', desc: true },
      ],
    },
  })

  return <DataTable table={table} />
}
