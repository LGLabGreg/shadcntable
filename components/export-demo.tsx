'use client'

import { peopleOptions } from '@/components/demo-people-table'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableExport } from '@/registry/components/shadcntable/data-table-export'
import { DataTableFullToolbar } from '@/registry/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { excelFormat } from '@/registry/components/shadcntable/lib/excel'
import { csvFormat } from '@/registry/components/shadcntable/lib/export'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const formats = [csvFormat, excelFormat]

export function ExportDemo() {
  const table = useDataTable(peopleOptions)

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table}>
        <DataTableExport table={table} fileName='people' formats={formats} />
      </DataTableFullToolbar>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </div>
  )
}
