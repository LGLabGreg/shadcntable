'use client'

import { type Book, books, getBookId } from '@/lib/demo-books'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { selection } from '@/registry/components/shadcntable/features/selection'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const fewBooks = books.slice(0, 5)

const selectFeatures = dataTableFeatures(selection)
const selectHelper = createDataTableColumnHelper<typeof selectFeatures, Book>()

const selectColumns = selectHelper.columns([
  createSelectionColumn<typeof selectFeatures, Book>(),
  selectHelper.accessor('title', { header: 'Title' }),
  selectHelper.accessor('author', { header: 'Author' }),
  selectHelper.accessor('year', { header: 'Year' }),
])

export function RowSelectionDemo() {
  const table = useDataTable({
    features: selectFeatures,
    columns: selectColumns,
    data: fewBooks,
    getRowId: getBookId,
    initialState: { rowSelection: { 2: true } },
  })
  const titles = table.getSelectedRowModel().rows.map((row) => row.original.title)

  return (
    <div className='space-y-4'>
      <DataTable table={table} />
      <p className='text-sm text-muted-foreground'>
        Selected: {titles.join(', ') || 'none'}
      </p>
    </div>
  )
}
