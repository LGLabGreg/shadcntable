'use client'

import { type Book, books, getBookId } from '@/lib/demo-books'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnHeader } from '@/registry/components/shadcntable/data-table-column-header'
import { DataTableToolbar } from '@/registry/components/shadcntable/data-table-toolbar'
import {
  DataTableHideItem,
  DataTableViewOptions,
} from '@/registry/components/shadcntable/data-table-visibility'
import { visibility } from '@/registry/components/shadcntable/features/visibility'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const fewBooks = books.slice(0, 5)

const hideFeatures = dataTableFeatures(visibility)
const hideHelper = createDataTableColumnHelper<typeof hideFeatures, Book>()

const hideColumns = hideHelper.columns(
  (['title', 'author', 'year'] as const).map((key) =>
    hideHelper.accessor(key, {
      header: ({ column }) => (
        <DataTableColumnHeader column={column}>
          {column.getCanHide() && <DataTableHideItem column={column} />}
        </DataTableColumnHeader>
      ),
      meta: { label: key[0].toUpperCase() + key.slice(1) },
      enableHiding: key !== 'title',
    }),
  ),
)

export function VisibilityDemo() {
  const table = useDataTable({
    features: hideFeatures,
    columns: hideColumns,
    data: fewBooks,
    getRowId: getBookId,
    initialState: { columnVisibility: { year: false } },
  })

  return (
    <div className='space-y-4'>
      <DataTableToolbar className='justify-end'>
        <DataTableViewOptions table={table} />
      </DataTableToolbar>
      <DataTable table={table} />
    </div>
  )
}
