'use client'

import { type Book, books, getBookId } from '@/lib/demo-books'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { pagination } from '@/registry/components/shadcntable/features/pagination'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const pageFeatures = dataTableFeatures(pagination)
const pageHelper = createDataTableColumnHelper<typeof pageFeatures, Book>()

const pageColumns = pageHelper.columns([
  pageHelper.accessor('title', { header: 'Title' }),
  pageHelper.accessor('author', { header: 'Author' }),
  pageHelper.accessor('year', { header: 'Year' }),
])
const pageSizeOptions = [5, 10, 20]

export function PaginationDemo() {
  const table = useDataTable({
    features: pageFeatures,
    columns: pageColumns,
    data: books,
    getRowId: getBookId,
    initialState: { pagination: { pageIndex: 0, pageSize: 5 } },
  })

  return (
    <div className='space-y-4'>
      <DataTable table={table} />
      <DataTablePagination table={table} pageSizeOptions={pageSizeOptions} />
    </div>
  )
}
