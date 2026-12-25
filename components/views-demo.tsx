'use client'

import { peopleOptions } from '@/components/demo-people-table'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFullToolbar } from '@/registry/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { DataTableViews } from '@/registry/components/shadcntable/data-table-views'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

export function ViewsDemo() {
  const table = useDataTable(peopleOptions)

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table}>
        <DataTableViews table={table} storage='demo' />
      </DataTableFullToolbar>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </div>
  )
}
