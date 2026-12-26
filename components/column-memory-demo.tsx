'use client'

import { peopleOptions } from '@/components/demo-people-table'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableFullToolbar } from '@/registry/components/shadcntable/data-table-full'
import { useColumnMemory } from '@/registry/components/shadcntable/use-column-memory'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

export function ColumnMemoryDemo() {
  const table = useDataTable(peopleOptions)
  useColumnMemory(table, 'demo')

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} showSearch={false} />
      <DataTable table={table} />
    </div>
  )
}
