'use client'

import { type Book, books, getBookId } from '@/lib/demo-books'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableSearch } from '@/registry/components/shadcntable/data-table-search'
import { search } from '@/registry/components/shadcntable/features/search'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const searchFeatures = dataTableFeatures(search)
const searchHelper = createDataTableColumnHelper<typeof searchFeatures, Book>()

const searchColumns = searchHelper.columns([
  searchHelper.accessor('title', { header: 'Title' }),
  searchHelper.accessor('author', { header: 'Author' }),
  searchHelper.accessor('year', { header: 'Year' }),
])

export function SearchDemo() {
  const table = useDataTable({
    features: searchFeatures,
    columns: searchColumns,
    data: books,
    getRowId: getBookId,
    initialState: { globalFilter: 'jane' },
  })

  return (
    <div className='space-y-4'>
      <DataTableSearch table={table} />
      <DataTable table={table} />
    </div>
  )
}
