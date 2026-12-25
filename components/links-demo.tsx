'use client'

import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { Suspense } from 'react'

import { peopleColumns, peopleOptions } from '@/components/demo-people-table'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFullToolbar } from '@/registry/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { useTableUrlState } from '@/registry/components/shadcntable/use-table-url-state'

function Links() {
  const url = useTableUrlState({ columns: peopleColumns, initialState: { pageSize: 5 } })
  const table = useDataTable({ ...peopleOptions, ...url })

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} />
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </div>
  )
}

export function LinksDemo() {
  return (
    <Suspense fallback={<div className='h-88' />}>
      <NuqsAdapter>
        <Links />
      </NuqsAdapter>
    </Suspense>
  )
}
